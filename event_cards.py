"""Compile the dated, reviewed event supplement against the immutable staging catalog."""
from pathlib import Path
from datetime import date
from contextlib import closing
import archive_update
import gzip, hashlib, json, os, sqlite3, tempfile

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT/'ring_archive_foundation.sqlite.gz'
CATALOG = ROOT/'event_catalog.sqlite'
VERSION = '4.9.111'
BASE = '53eaacd1e9f2e68c2b901607e5af329d715de527c70e3260f2b5a73227c69feb'


def encode(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def check(ok, context):
    if not ok:
        raise ValueError('Event supplement validation failed: '+str(context))


def base36(value):
    out = ''
    while value:
        value, digit = divmod(value,36)
        out = '0123456789abcdefghijklmnopqrstuvwxyz'[digit]+out
    return out or '0'


def href(edition, card):
    # Use the same UTF-16 code units and overflow as ra22Hash, preserving saved URLs.
    seed = encode([card['title'], card['night'], card['preshow']]).encode('utf-16le')
    a,b = 2166136261,0x9e3779b9
    for i in range(0,len(seed),2):
        unit = seed[i]+256*seed[i+1]
        a = ((a ^ unit)*16777619) & 0xffffffff
        b = ((b ^ unit)*2246822519) & 0xffffffff
    return f"#/match/{edition}/m-{base36(a)}-{base36(b)}-0"


def catalog(c,kind,key,title,subtitle,promo,path,terms='',*,fresh=False):
    c.execute('INSERT OR REPLACE INTO catalog VALUES(?,?,?,?,?,?)',(kind,key,title,subtitle,promo,path))
    if not fresh:
        c.execute('DELETE FROM catalog_fts WHERE kind=? AND id=?',(kind,key))
    c.execute('INSERT INTO catalog_fts VALUES(?,?,?,?)',(kind,key,title,' '.join([subtitle,promo,terms])))


def people(c,packet):
    identity = packet['identity']
    profiles = {}
    for name in packet['profiles']:
        key = identity[name]
        appearances = [e for e in packet['events'] if any(name in side.split(' & ') for row in e['rows'] for side in row['sides'])]
        check(appearances and not c.execute('SELECT 1 FROM wrestlers WHERE lower(name)=lower(?) OR id=?',(name,key)).fetchone(),name)
        years = ', '.join(e['date'][:4] for e in appearances)
        profile = dict(id=key,name=name,promos=['ROH'],bio=f'Competed at ROH Final Battle in {years}.',
                       tone=0,initials=''.join(token[0] for token in name.split()[:2]),source='event-record')
        c.execute('INSERT INTO wrestlers VALUES(?,?,?)',(key,name,encode(profile)))
        catalog(c,'wrestler',key,name,'ROH','ROH','#/wrestler/'+key,'Final Battle '+years)
        profiles[key] = profile
    for name in packet['aliasSources']:
        key=identity[name]
        check(not c.execute('SELECT 1 FROM aliases WHERE lower(alias)=lower(?) AND wrestler_id!=?',(name,key)).fetchone(),name)
        c.execute('INSERT OR IGNORE INTO aliases VALUES(?,?)',(key,name))
        c.execute("UPDATE catalog_fts SET terms=terms||' '||? WHERE kind='wrestler' AND id=?",(name,key))
    return profiles


def session(row):
    return {'1':'Night 1','2':'Night 2','dark':'Dark matches','pre':'Pre-show','main':'Main card'}[row.get('session','main')]


def apply_event(c,packet,d):
    eid=d['id']
    series,year=eid.rsplit('-',1)
    promo='ROH' if series=='final-battle' else 'WWE'
    check(date.fromisoformat(d['date']).year==int(year) and len(d['sources'])>=2,eid)
    for url in d['sources'].values():
        check(url.startswith('https://'),url)
    e=c.execute('SELECT payload FROM editions WHERE id=?',(eid,)).fetchone()
    check(bool(e)==(eid!='final-battle-2026'),eid)
    record=json.loads(e[0]) if e else dict(id=eid,series=series,year=int(year))
    c.execute('INSERT OR IGNORE INTO editions VALUES(?,?,?,?,?,?)',(eid,series,int(year),d['date'],'Final Battle','{}'))
    existing=[json.loads(r[0]) for r in c.execute('SELECT payload FROM matches WHERE edition_id=? ORDER BY legacy_index',(eid,))]
    prior={m['href']:m for m in existing}
    keep={r['existing'] for r in d['rows'] if 'existing' in r}
    extra_dark=eid in ('final-battle-2005','final-battle-2007')
    check(not d['rows'] or extra_dark or keep==set(prior),[eid,'unreconciled records'])
    check(not extra_dark or all(r.get('session')=='dark' for r in d['rows']),eid)
    check(all(m['index']==i for i,m in enumerate(existing)),eid)
    cards=[m['card'] for m in existing]
    sources=[dict(label=label,url=url) for label,url in d['sources'].items()]
    record.update(date=d['date'],venue=d['venue'],city=d['city'],source=sources[0]['url'],sources=sources,
                  editionTitle=d['title'],endDate=d.get('end',''),aired=d.get('aired',''),eventNote=d.get('note',''),
                  pending=False,coverage='source-backed',complete=promo=='WWE')
    order=[]
    seen=set()
    for pos,r in enumerate(d['rows'],1):
        sides=r['sides']
        names=[name for side in sides for name in side.split(' & ')]
        ids=[packet['identity'][n] for n in names if packet['identity'][n]]
        check(len(ids)==len(set(ids)),[eid,names])
        signature=tuple(sorted(tuple(sorted(packet['identity'][n] or n for n in side.split(' & '))) for side in sides))
        check(signature not in seen,[eid,'duplicate contest',pos])
        seen.add(signature)
        winner=r['winner']
        decided=isinstance(winner,int)
        check((decided and 0<winner<=len(sides)) or winner in ['Time-limit draw','No contest'],[eid,pos])
        belt=packet['titles'].get(r.get('belt'),[''])
        champ=r.get('champion',0)
        title_id=belt[1] if len(belt)>1 else ''
        if title_id and title_id not in ('wwe-womens-world','wwe-womens-tag'):
            check(c.execute('SELECT 1 FROM championships WHERE id=?',(title_id,)).fetchone(),title_id)
        night=session(r) if promo=='WWE' else ''
        old=prior.get(r.get('existing'))
        index=old['index'] if old else len(cards)
        title=r.get('title',' vs. '.join(sides))
        typ=r.get('type','Tag team' if len(names)>2 else 'Singles')
        day=d['end'] if night=='Night 2' else d['date']
        key=f'card-{eid}-{pos:02}'
        card=dict(title=title,type=typ,night=night,preshow=r.get('session')=='pre',sourceImportId=key,
                  sourceSegment=r.get('session','main'),championship=belt[0],duration=r.get('time',''),
                  people=ids,groups=r.get('teams',[]),titleId=title_id,entrants=sides,eventSlot=pos,
                  session=session(r),matchDate=day)
        if old:
            prior_card=old['card']
            check('videoId' in prior_card and not c.execute('SELECT 1 FROM results WHERE route=?',(old['href'],)).fetchone(),key)
            card.update(videoId=prior_card['videoId'],fromCatalog=True,stableRoute=old['href'])
            if 'title' not in r:
                card['title']=prior_card['title']
            cards[index]=card
        else:
            cards.append(card)
        route=old['href'] if old else href(eid,card)
        order.append(index)
        if 'clip' in r:
            check(r['clip'].startswith('https://www.wwe.com/videos/'),key)
            card['clip']=r['clip']
            link=dict(href=route,edition=eid,title=card['title'],night=night,index=index,promotion=promo,
                      kind='Highlights',url=r['clip'],publisher='WWE',source_ref=sources[0]['url'])
        if 'videoId' in r:
            recording=json.loads(c.execute('SELECT payload FROM recordings WHERE id=?',(r['videoId'],)).fetchone()[0])
            check(recording['event']==d['title'] and set(recording['w'])==set(names) and recording['kind']=='Full match',key)
            card['videoId']=recording['id']
        if 'photo' in r:card['photo']=r['photo']
        payload=dict(edition=eid,index=index,href=route,card=card,participants=dict(w=ids,g=card['groups'],explicit=[]))
        if old:
            check(href(eid,card)==route or eid=='final-battle-2023' and 'title' in r,route)
            check(set(old['participants']['w'])<=set(ids) and set(old['participants']['g'])<=set(card['groups']),key)
            c.execute('UPDATE matches SET title=?,source_import_id=?,payload=? WHERE route=?',(card['title'],key,encode(payload),route))
        else:
            c.execute('INSERT INTO matches VALUES(?,?,?,?,?,?,?)',(route,eid,index,card['title'],night,key,encode(payload)))
        for wid in ids:
            c.execute('INSERT OR IGNORE INTO match_wrestlers VALUES(?,?)',(route,wid))
        for gid in card['groups']:
            c.execute('INSERT OR IGNORE INTO match_teams VALUES(?,?)',(route,gid))
        if 'clip' in r:
            c.execute('INSERT INTO media_links(route,edition_id,kind,url,origin,payload) VALUES(?,?,?,?,?,?)',
                      (route,eid,'Highlights',r['clip'],'WWE event results',encode(link)))
            if 'videoId' in r:
                full=dict(link,kind='Full match',url=recording['sourceUrl'],source_ref=recording['sourceUrl'])
                c.execute('INSERT INTO media_links(route,edition_id,kind,url,origin,payload) VALUES(?,?,?,?,?,?)',
                          (route,eid,full['kind'],full['url'],'WWE on YouTube',encode(full)))
        result=dict(eventId=eid,title=card['title'],night=night,date=day,venue=d['venue']+' · '+d['city'],
                    winner=sides[winner-1] if decided else '',outcome='' if decided else winner,method=r.get('finish',''),
                    stipulation=typ,duration=card['duration'],championship=belt[0],
                    enteringChampion=sides[champ-1] if champ else '',
                    titleOutcome=('Retained' if champ==winner or winner=='Time-limit draw' else 'Won') if belt[0] else '',
                    context=r.get('note',''),sources=sources,sourceImportId=key)
        c.execute('INSERT INTO results(edition_id,route,title,night,payload) VALUES(?,?,?,?,?)',(eid,route,card['title'],night,encode(result)))
        terms=[' '.join(names),night,typ,belt[0],day,d['city'],year]+[
            x[0] for wid in ids for x in c.execute('SELECT name FROM wrestlers WHERE id=? UNION SELECT alias FROM aliases WHERE wrestler_id=?',(wid,wid))]
        catalog(c,'match',route,card['title'],d['title'],promo,route,' '.join(terms))
    if not d['rows'] or extra_dark:
        order.extend(range(len(existing)))
    check(sorted(order)==list(range(len(cards))) and len(cards)>0,[eid,order])
    record.update(cards=cards,displayOrder=order,summary=f"{len(cards)} matches with sourced results.")
    c.execute('UPDATE editions SET date=?,payload=? WHERE id=?',(d['date'],encode(record),eid))
    catalog(c,'edition',eid,d['title'],d['date']+' · '+d['city'],promo,f'#/event/{series}/{eid}',d['venue']+' '+year)
    check(c.execute('SELECT count(*) FROM results WHERE edition_id=?',(eid,)).fetchone()[0]==len(cards),eid)


def watch_library(c):
    """Index reviewed exact-match publisher links in the API as well as the UI."""
    from urllib.parse import urlsplit
    for route,link in archive_update.load().get('watchRecords',[]):
        row=c.execute('SELECT edition_id FROM matches WHERE route=?',(route,)).fetchone()
        check(row,route)
        url=link['url']; parsed=urlsplit(url); kind=link['kind']
        check(parsed.scheme=='https' and parsed.hostname and not parsed.username and not parsed.password,route)
        check(kind in ('Full match','Highlights') and link.get('publisher') and link.get('label'),route)
        check(type(link.get('playbackVerified')) is bool,route)
        seconds=link.get('runtimeSeconds')
        check(seconds is None or type(seconds) is int and seconds>0,route)
        if link.get('expiresAt'):
            from datetime import datetime
            expiry=datetime.fromisoformat(link['expiresAt'].replace('Z','+00:00'))
            check(expiry.tzinfo is not None,route)
        if c.execute('SELECT 1 FROM media_links WHERE route=? AND url=?',(route,url)).fetchone():continue
        c.execute('INSERT INTO media_links(route,edition_id,kind,url,origin,payload) VALUES(?,?,?,?,?,?)',
                  (route,row[0],kind,url,link['publisher'],encode(dict(link,source_ref=url))))


def build():
    packet=json.loads((ROOT/'event-cards.json').read_text())
    packet['titles']['ww'].append('wwe-womens-world')
    packet['titles']['wt'].append('wwe-womens-tag')
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        foundation = Path(temp)/'foundation.sqlite'
        checksum = hashlib.sha256()
        with gzip.open(SOURCE, 'rb') as stream, foundation.open('wb') as output:
            while block := stream.read(1024 * 1024):
                checksum.update(block)
                output.write(block)
        check(checksum.hexdigest()==BASE,'wrong foundation')
        next_db=Path(temp)/'snapshot'
        with closing(sqlite3.connect(foundation.as_uri()+'?mode=ro',uri=True)) as base, closing(sqlite3.connect(next_db)) as c:
            base.backup(c)
            c.execute('PRAGMA foreign_keys=ON')
            with c:
                people(c,packet)
                for d in packet['events']:
                    apply_event(c,packet,d)
                c.execute("UPDATE metadata SET value=? WHERE key='release'",(VERSION,))
                c.execute("UPDATE metadata SET key='foundation_snapshot_sha256' WHERE key='snapshot_sha256'")
                check(not c.execute('PRAGMA foreign_key_check').fetchone(),'foreign keys')
                check(c.execute("SELECT count(*) FROM catalog").fetchone()==c.execute("SELECT count(*) FROM catalog_fts").fetchone(),'FTS count')
            old=list(base.execute('SELECT route,edition_id,legacy_index FROM matches ORDER BY route'))
            new=set(c.execute('SELECT route,edition_id,legacy_index FROM matches'))
            check(len(old)==7117 and set(old)<=new and len(new)==7306,'legacy route or match count')
            check(c.execute('SELECT count(*) FROM results').fetchone()[0]==1160,'outcomes')
            with c:
                archive_update.apply(c,href,catalog,encode,check)
                watch_library(c)
                check(not c.execute('PRAGMA foreign_key_check').fetchone(),'expansion references')
                check(c.execute('SELECT COUNT(*) FROM catalog').fetchone()==c.execute('SELECT COUNT(*) FROM catalog_fts').fetchone(),'index size')
        os.replace(next_db,CATALOG)


def client_data():
    packet=json.loads((ROOT/'event-cards.json').read_text())
    with closing(sqlite3.connect(CATALOG.as_uri()+'?mode=ro',uri=True)) as c:
        profiles=[json.loads(c.execute('SELECT payload FROM wrestlers WHERE id=?',(packet['identity'][name],)).fetchone()[0]) for name in packet['profiles']]
        events=[]
        for d in packet['events']:
            e=json.loads(c.execute('SELECT payload FROM editions WHERE id=?',(d['id'],)).fetchone()[0])
            e['results']={}
            for i,data in c.execute('SELECT m.legacy_index,r.payload FROM matches m JOIN results r ON r.route=m.route WHERE m.edition_id=? ORDER BY m.legacy_index',(d['id'],)):
                r=json.loads(data)
                if not r.get('sourceImportId','').startswith('card-'):continue
                del r['sources']
                e['results'][str(i)]=r
            events.append(e)
        # Preserve the independent library identifiers for older database-only cards.
        archive={}
        for eid,route,index,data,outcome in c.execute(
            """SELECT m.edition_id,m.route,m.legacy_index,m.payload,r.payload FROM matches m
               JOIN results r ON r.route=m.route WHERE m.route LIKE 'db-match:%'
               ORDER BY m.edition_id,m.legacy_index"""):
            obj=json.loads(data)
            result=json.loads(outcome)
            venue,city=result['venue'].split(' · ',1)
            record=archive.setdefault(eid,dict(date=result['date'],venue=venue,city=city,
                sources=result['sources'],eventNote=result['scope'].replace('; ','. '),records=[]))
            check(len(record['records'])==index and obj['href']==route,route)
            record['records'].append(dict(key=route,card=obj['card'],p=obj['participants'],winner=result['winner']))
        check(sum(len(e['records']) for e in archive.values())==21,'database card count')
        update=archive_update.client(c)
        update.pop('watchRecords',None) # Already supplied by watch-sources.js.
        populated=c.execute('SELECT COUNT(DISTINCT edition_id) FROM matches').fetchone()[0]
    return dict(profiles=profiles,aliases={n:packet['identity'][n] for n in packet['aliasSources']},
                update=update,events=events,archive=archive,populated=populated)


if __name__=='__main__':
    build()
