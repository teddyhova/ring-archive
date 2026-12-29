"""Build the historical expansion from dated source extracts. No network at startup."""
from collections import defaultdict
from datetime import date
from pathlib import Path
import gzip
import json
import re
import unicodedata


def load():
    return json.loads(gzip.decompress(Path(__file__).with_name('records.json.gz').read_bytes()))


def key(s):
    return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower()))


def subjects(c):
    names=defaultdict(set)
    for wid,name in c.execute('SELECT id,name FROM wrestlers UNION ALL SELECT wrestler_id,alias FROM aliases'):
        names[key(name)].add(wid)
    def find(side):
        # Only link explicit, exact individual ring names. Never infer members from a stable.
        unique={}
        for n in re.split(r'[,()]| & | and ', side):
            candidates=names[key(n)]
            if len(candidates)==1 and len(key(n))>=2:
                unique[next(iter(candidates))]=None
        return list(unique)
    return find


def lineage(c,packet,catalog,encode,check):
    for item in packet['titles']:
        tid,source=item['id'],item['source']
        start=c.execute('SELECT COUNT(*) FROM reigns WHERE title_id=?',(tid,)).fetchone()[0]
        if not start:
            title=dict(id=tid,name=item['name'],category=item['category'],p='WWE',since=item['rows'][0][0][:4],
                       summary='WWE recognition dates. Vacancies are excluded from the reign count.',
                       source=source,videoIds=[],moments=[],curated=False)
            c.execute('INSERT INTO championships VALUES(?,?,?,?)',(tid,'WWE',item['name'],encode(title)))
            catalog(c,'championship',tid,title['name'],title['category'],'WWE','#/championship/'+tid)
        for i,(day,holder,end) in enumerate(item['rows'],start):
            check(not end or date.fromisoformat(day)<=date.fromisoformat(end),tid)
            r=dict(row=[day,holder,'WWE title history'],source=source,
                   end=dict(date=end,source=source,kind='documented source date') if end else None)
            c.execute('INSERT INTO reigns VALUES(?,?,?,?,?)',(tid,i,day,holder,encode(r)))
    for tid,start,end,slug in packet['ends']:
        old=c.execute('SELECT payload FROM reigns WHERE title_id=? AND won_date=?',(tid,start)).fetchall()
        check(len(old)==1,tid)
        r=json.loads(old[0][0])
        r['end']=dict(date=end,source=slug,kind='documented source date')
        if len(r['row'])>3 and 'end date and event pending' in r['row'][3]:
            r['row'][3]='WWE lists the end of this reign on '+end+'.'
        c.execute('UPDATE reigns SET payload=? WHERE title_id=? AND won_date=?',(encode(r),tid,start))


def recent_people(c,packet,catalog,encode,check):
    for p in packet.get('recentProfiles',[]):
        wid=p['id']
        check(not c.execute('SELECT 1 FROM wrestlers WHERE id=? OR lower(name)=lower(?)',(wid,p['name'])).fetchone(),wid)
        check(p['sourceUrl'].startswith('https://') and all(c.execute('SELECT 1 FROM promotions WHERE id=?',(promo,)).fetchone() for promo in p['promos']),wid)
        c.execute('INSERT INTO wrestlers VALUES(?,?,?)',(wid,p['name'],encode(p)))
        catalog(c,'wrestler',wid,p['name'],' · '.join(p['promos']),p['promos'][0],'#/wrestler/'+wid,p['bio'])


def recent_lineage(c,packet,catalog,encode,check):
    for item in packet.get('recentTitles',[]):
        tid,src,promo=item['id'],item['source'],item['p']
        check(src.startswith('https://'),tid)
        start=c.execute('SELECT COUNT(*) FROM reigns WHERE title_id=?',(tid,)).fetchone()[0]
        if not c.execute('SELECT 1 FROM championships WHERE id=?',(tid,)).fetchone():
            obj=dict(id=tid,p=promo,name=item['name'],category=item['category'],source=src,since=item['rows'][0][0][:4],
                     summary='Publisher-recognized reigns. Vacancies are not counted as reigns.',videoIds=[],moments=[],curated=False)
            c.execute('INSERT INTO championships VALUES(?,?,?,?)',(tid,promo,item['name'],encode(obj)))
            catalog(c,'championship',tid,obj['name'],obj['category'],promo,'#/championship/'+tid)
        for i,(day,holder,end,event) in enumerate(item['rows'],start):
            check(date.fromisoformat(day) and (not end or date.fromisoformat(day)<=date.fromisoformat(end)),tid)
            check(not c.execute('SELECT 1 FROM reigns WHERE title_id=? AND won_date=? AND holder=?',(tid,day,holder)).fetchone(),[tid,day,holder])
            r=dict(row=[day,holder,event],source=src,end=dict(date=end,source=src,kind='documented source date') if end else None)
            c.execute('INSERT INTO reigns VALUES(?,?,?,?,?)',(tid,i,day,holder,encode(r)))
    for tid,start,end,src in packet.get('recentEnds',[]):
        row=c.execute('SELECT payload FROM reigns WHERE title_id=? AND won_date=?',(tid,start)).fetchall()
        check(len(row)==1 and date.fromisoformat(end)>=date.fromisoformat(start),[tid,start,end])
        obj=json.loads(row[0][0])
        check(not obj.get('end') or obj['end']['date']==end,[tid,start,obj.get('end'),end])
        obj['end']=dict(date=end,source=src,kind='documented source date')
        c.execute('UPDATE reigns SET payload=? WHERE title_id=? AND won_date=?',(encode(obj),tid,start))


def recent_cards(c,packet,href,catalog,encode,check):
    for s in packet.get('recentSeries',[]):
        sid=s['id']
        check(not c.execute('SELECT 1 FROM event_series WHERE id=?',(sid,)).fetchone(),sid)
        c.execute('INSERT INTO event_series VALUES(?,?,?,?)',(sid,s['p'],s['name'],encode(s)))
        catalog(c,'series',sid,s['name'],s['sub'],s['p'],'#/event/'+sid)
    for sid,note in packet.get('seriesNotes',{}).items():
        row=c.execute('SELECT payload FROM event_series WHERE id=?',(sid,)).fetchone()
        check(row,sid)
        obj=json.loads(row[0]);obj['note']=note
        c.execute('UPDATE event_series SET payload=? WHERE id=?',(encode(obj),sid))
    additions=0
    for d in packet.get('recentEvents',[]):
        eid,series=d['id'],d['series']
        meta=c.execute('SELECT name,promotion_id FROM event_series WHERE id=?',(series,)).fetchone()
        check(meta and d['rows'] and date.fromisoformat(d['date']).year==d['year'],eid)
        check(d['sources'] and all(s['url'].startswith('https://') for s in d['sources']),eid)
        old=c.execute('SELECT payload FROM editions WHERE id=?',(eid,)).fetchone()
        if old:
            e=json.loads(old[0]);check(not e.get('cards') and e['series']==series and not c.execute('SELECT 1 FROM matches WHERE edition_id=?',(eid,)).fetchone(),eid)
        else:
            e=dict(id=eid,series=series,year=d['year'])
            c.execute('INSERT INTO editions VALUES(?,?,?,?,?,?)',(eid,series,d['year'],d['date'],meta[0],encode(e)))
        e.update(date=d['date'],venue=d['venue'],city=d['city'],source=d['sources'][0]['url'],sources=d['sources'],
                 complete=d['complete'],pending=False,coverage='source-backed' if d['complete'] else 'partial',
                 editionTitle=d['editionTitle'],eventNote=d['note'],scope='All documented completed bouts' if d['complete'] else 'Selected broadcast',
                 summary=f"{len(d['rows'])} sourced match results." +(' Selected aired card; other shows may be missing.' if not d['complete'] else ''),
                 displayOrder=list(range(len(d['rows']))),cards=[])
        if d.get('tapeDate'):
            e['aired']=d['date'];e['tapeDate']=d['tapeDate']
            e['eventNote']='Taped '+d['tapeDate']+'; aired '+d['date']+'. '+e['eventNote']
        seen=set()
        for i,r in enumerate(d['rows']):
            check(r['winner'] in r['sides'] or (not r['winner'] and r['finish']=='Time-limit draw'),r['id'])
            check(r['id'] not in seen,r['id']);seen.add(r['id'])
            people=r['people'];check(len(set(people))==len(people),r['id'])
            check(all(c.execute('SELECT 1 FROM wrestlers WHERE id=?',(wid,)).fetchone() for wid in people),r['id'])
            titleId=r['titleId']
            check(not titleId or c.execute('SELECT 1 FROM championships WHERE id=?',(titleId,)).fetchone(),[eid,titleId])
            card=dict(title=r['title'],type=r['type'],night='',preshow=r['preshow'],duration=r['duration'],
                      matchDate=d['date'],championship=r['belt'],titleId=titleId,entrants=r['sides'],people=people,
                      groups=[],sourceImportId=r['id'],session='Pre-show' if r['preshow'] else 'Main card')
            route=href(eid,card)
            check(route==r['route'] and not c.execute('SELECT 1 FROM matches WHERE route=? OR source_import_id=?',(route,r['id'])).fetchone(),[eid,route])
            e['cards'].append(card)
            m=dict(edition=eid,index=i,href=route,card=card,participants=dict(w=people,g=[],explicit=[]))
            c.execute('INSERT INTO matches VALUES(?,?,?,?,?,?,?)',(route,eid,i,r['title'],'',r['id'],encode(m)))
            c.executemany('INSERT INTO match_wrestlers VALUES(?,?)',[(route,w) for w in people])
            catalog(c,'match',route,r['title'],d['editionTitle'],meta[1],route,' '.join([r['type'],r['belt'],d['date'],d['city']]+r['sides']+people),fresh=True)
            result=dict(eventId=eid,title=r['title'],night='',date=d['date'],winner=r['winner'],outcome='' if r['winner'] else r['finish'],
                        method=r['finish'] if r['winner'] else '',venue=' · '.join(filter(None,[d['venue'],d['city']])),duration=r['duration'],
                        stipulation=r['type'],championship=r['belt'],titleOutcome=r['titleOutcome'],enteringChampion=r['enteringChampion'],
                        context=r['note'],sources=d['sources'],sourceImportId=r['id'])
            c.execute('INSERT INTO results(edition_id,route,title,night,payload) VALUES(?,?,?,?,?)',(eid,route,r['title'],'',encode(result)))
            additions+=1
        c.execute('UPDATE editions SET date=?,name=?,payload=? WHERE id=?',(d['date'],d['editionTitle'],encode(e),eid))
        catalog(c,'edition',eid,d['editionTitle'],d['date']+' '+d['city'],meta[1],f'#/event/{series}/{eid}',d['venue'])
        check(c.execute('SELECT count(*) FROM results WHERE edition_id=?',(eid,)).fetchone()[0]==len(e['cards']),eid)
    return additions


def apply(c,href,catalog,encode,check):
    packet=load()
    lineage(c,packet,catalog,encode,check)
    recent_lineage(c,packet,catalog,encode,check)
    recent_people(c,packet,catalog,encode,check)
    find=subjects(c)
    titles=defaultdict(list)
    for tid,p,name in c.execute('SELECT id,promotion_id,name FROM championships ORDER BY id'):
        titles[key(name)].append(tid)
    for k,photo in packet['photos'].items():
        old=c.execute('SELECT payload FROM wrestlers WHERE id=?',(k,)).fetchone()
        check(old and photo[0].startswith('https://') and photo[1].startswith('https://'),k)
        obj=json.loads(old[0])
        obj['portrait']=photo
        c.execute('UPDATE wrestlers SET payload=? WHERE id=?',(encode(obj),k))
    for k,bio in packet['bios'].items():
        row=c.execute('SELECT payload FROM wrestlers WHERE id=?',(k,)).fetchone()
        check(row,k)
        obj=json.loads(row[0])
        obj['bio']=bio
        sources=packet.get('bioSources',{}).get(k,[])
        check(all(len(source)==2 and source[0].startswith('https://') and source[1] for source in sources),k)
        if sources:obj['bioSources']=sources
        c.execute('UPDATE wrestlers SET payload=? WHERE id=?',(encode(obj),k))
    outcomes=0
    for eid,d in packet['events'].items():
        meta=c.execute('''SELECT e.payload,s.name,s.promotion_id FROM editions e
                JOIN event_series s ON e.series_id=s.id WHERE e.id=?''',(eid,)).fetchone()
        e=json.loads(meta[0])
        check(not e['cards'] and d['r'] and ' ' not in d['s'] and d['s'].startswith('https://') and date.fromisoformat(d['d']).year==int(e['year']),eid)
        label=('Wikipedia' if 'wikipedia.org' in d['s'] else 'The SmackDown Hotel' if 'thesmackdownhotel.com' in d['s'] else 'Ringside Analytics')
        sources=[dict(label=d.get('label') or label,url=d['s'])]
        e.update(date=d['d'],venue=d['v'],city=d['c'],source=d['s'],sources=sources,
                 coverage='partial',complete=False,pending=False,scope=d['scope'],
                 eventNote=d['scope']+'. Other matches or nights may be missing.',summary=d['scope'],
                 displayOrder=list(range(len(d['r']))))
        if d['t']:e['editionTitle']=d['t']
        name=e.get('editionTitle') or meta[1]+' '+str(e['year'])
        for i,(title,typ,tm,winner,method,session,belt,mid) in enumerate(d['r']):
            matches=titles[key(belt)] if belt else []
            tid=matches[0] if len(matches)==1 else ''
            if tid=='wwe-world-heavyweight-championship' and e['year']<2023:
                tid='wwe-world-heavyweight-2002' if meta[2]=='WWE' and 2002<=e['year']<=2013 else ''
            if tid=='wwe-tag-2016' and e['year']<2016:tid=''
            if tid=='wwe-world-tag-team-championship' and e['year']<2024:tid=''
            if tid and tid.split('-')[0].upper() in ('WWE','AEW','ROH','TNA') and not tid.startswith(meta[2].lower()+'-'):tid=''
            sides=title.split(' vs. ')
            wid=list(dict.fromkeys(w for side in sides for w in find(side)))
            src=mid or f'history-{eid}-{i+1}'
            card=dict(title=title,type=typ,night='',preshow=session=='P',duration=tm,matchDate=d['d'],
                      championship=belt,titleId=tid,entrants=sides,people=wid,groups=[],sourceImportId=src,
                      session={'P':'Pre-show','D':'Dark matches'}.get(session,'Selected bouts'))
            route=href(eid,card)
            e['cards'].append(card)
            m=dict(edition=eid,index=i,href=route,card=card,participants=dict(w=wid,g=[],explicit=[]))
            c.execute('INSERT INTO matches VALUES(?,?,?,?,?,?,?)',(route,eid,i,title,'',src,encode(m)))
            c.executemany('INSERT INTO match_wrestlers VALUES(?,?)',[(route,w) for w in wid])
            catalog(c,'match',route,title,name,meta[2],route,' '.join([typ,belt,d['d'],d['v'],d['c']]+wid),fresh=True)
            if winner:
                check(winner in title,eid)
                change=tid and c.execute('SELECT 1 FROM reigns WHERE title_id=? AND won_date=? AND holder=?',(tid,d['d'],winner)).fetchone()
                result=dict(eventId=eid,title=title,night='',date=d['d'],winner=winner,method=method,
                            venue=' · '.join(filter(None,[d['v'],d['c']])),duration=tm,stipulation=typ,
                            championship=belt,titleOutcome='Won' if change else '',sources=sources,sourceImportId=src)
                c.execute('INSERT INTO results(edition_id,route,title,night,payload) VALUES(?,?,?,?,?)',(eid,route,title,'',encode(result)))
                outcomes+=1
        c.execute('UPDATE editions SET date=?,payload=? WHERE id=?',(d['d'],encode(e),eid))
        catalog(c,'edition',eid,name,d['d']+' '+d['c'],meta[2],f"#/event/{e['series']}/{eid}",d['v'])
    for eid,target in packet['shared'].items():
        obj=json.loads(c.execute('SELECT payload FROM editions WHERE id=?',(eid,)).fetchone()[0])
        check(not obj['cards'] and c.execute('SELECT 1 FROM matches WHERE edition_id=?',(target,)).fetchone(),eid)
        obj['sharedCard']=target
        c.execute('UPDATE editions SET payload=? WHERE id=?',(encode(obj),eid))
    for eid,results in packet['results'].items():
        e=json.loads(c.execute('SELECT payload FROM editions WHERE id=?',(eid,)).fetchone()[0])
        check('ringside-analytics' in e['source'],eid)
        for i,winner,method,mid,tm in results:
            h,payload=c.execute('SELECT route,payload FROM matches WHERE edition_id=? AND legacy_index=?',(eid,i)).fetchone()
            card=json.loads(payload)['card']
            check(not tm or not card.get('duration') or tm==card['duration'],mid)
            r=dict(eventId=eid,title=card['title'],night=card.get('night',''),date=e['date'],winner=winner,method=method,
                   venue=' · '.join(filter(None,[e.get('venue'),e.get('city')])),duration=tm or card.get('duration',''),
                   stipulation=card.get('type',''),championship=card.get('championship',''),sourceImportId='rs-'+mid,
                   sources=[dict(label='Ringside Analytics',url=e['source'])])
            c.execute('INSERT INTO results(edition_id,route,title,night,payload) VALUES(?,?,?,?,?)',(eid,h,r['title'],r['night'],encode(r)))
            outcomes+=1
    additions=recent_cards(c,packet,href,catalog,encode,check)
    check(c.execute('SELECT count(*) FROM results').fetchone()[0]==1160+outcomes+additions,'results')
    check(c.execute('SELECT count(*) FROM matches').fetchone()[0]==7306+sum(len(d['r']) for d in packet['events'].values())+additions,'matches')


def client(c):
    data=load()
    # Send shared values only once. Reuse original indices for the older matches.
    for eid,d in data['events'].items():
        e=json.loads(c.execute('SELECT payload FROM editions WHERE id=?',(eid,)).fetchone()[0])
        for i,card in enumerate(e['cards']):
            d['r'][i].extend([card['people'],card['titleId']])
        d['label']=e['sources'][0]['label']
    data['recentRecords']=[]
    for d in data.pop('recentEvents',[]):
        rec=json.loads(c.execute('SELECT payload FROM editions WHERE id=?',(d['id'],)).fetchone()[0])
        rec['results']={}
        for i,payload in c.execute('SELECT m.legacy_index,r.payload FROM matches m JOIN results r ON r.route=m.route WHERE m.edition_id=? ORDER BY m.legacy_index',(d['id'],)):
            rec['results'][str(i)]=json.loads(payload)
        data['recentRecords'].append(rec)
    return data
