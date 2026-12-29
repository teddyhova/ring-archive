"""Staging acceptance checks. No redirects, no secrets in arguments or reports."""
import argparse,base64,getpass,gzip,json,os,ssl,sys,time,urllib.request,urllib.error
from urllib.parse import urlsplit,urlencode
from pathlib import Path
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def run(base,secret,cafile=None):
    u=urlsplit(base)
    if u.scheme not in ('http','https') or not u.hostname or u.username is not None or u.password is not None or u.query or u.fragment or u.path not in ('','/'):
        raise ValueError('Enter only the staging origin, without credentials, path, query or fragment')
    if u.scheme!='https' and u.hostname not in ('127.0.0.1','localhost','::1'):raise ValueError('HTTPS required for remote staging')
    if cafile and u.hostname not in ('127.0.0.1','localhost','::1'):raise ValueError('Custom test CA restricted to loopback')
    if not secret.strip():raise ValueError('Staging password is required')
    base=base.rstrip('/');auth='Basic '+base64.b64encode(('reviewer:'+secret).encode()).decode()
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect(),urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=cafile)))
    checks=[]
    def check(n,v):
        checks.append({'name':n,'pass':bool(v)});print(('PASS ' if v else 'FAIL ')+n,flush=True)
        if not v:raise AssertionError(n)
    def get(path,expected=200,authorized=True,method='GET',encoding='identity',bad=False):
        headers={'Accept-Encoding':encoding}
        if authorized:headers['Authorization']='Basic invalid' if bad else auth
        req=urllib.request.Request(base+path,headers=headers,method=method);t=time.monotonic()
        try:r=opener.open(req,timeout=90)
        except urllib.error.HTTPError as e:r=e
        with r:
            check(f'{method} {path} status {expected}',r.status==expected)
            body=r.read();h=dict(r.headers.items());elapsed=round((time.monotonic()-t)*1000,2)
            return body,h,elapsed
    try:
        check('health response',json.loads(get('/healthz',authorized=False)[0])['status']=='ok')
        check('robots no indexing',b'Disallow: /' in get('/robots.txt',authorized=False)[0])
        _,h,_=get('/',401,False);check('Basic challenge present',h.get('WWW-Authenticate','').startswith('Basic '))
        get('/api/stats',401,False);get('/',401,bad=True)
        body,h,t=get('/');check('HTML release marker',b'RING ARCHIVE v4.9.111' in body);check('seven rivalry timelines',all(ident in body for ident in (b'undertaker-shawn-michaels',b'austin-rock',b'punk-cena',b'trish-lita',b'gail-kong',b'omega-okada',b'joe-punk')) and b'ra95Timeline' in body);check('official photo galleries',b'raPhotoSets' in body and all(st in body for st in (b'WrestleMania XL',b'AEW through the lens',b'Slammiversary 2025')));check('official rivalry images',b'raRivalryPhotoSets' in body and body.count(b'Official match cover')>=6);check('editorial layouts',b'ra-ed-lead' in body and b'ra-ed-story-row' in body);check('daily Eastern rotation',b'raFeaturedForDay' in body and b'America/New_York' in body);check('featured event cards',b'raFeaturedEvents' in body and b'ra-featured-events' in body and all(ident in body for ident in (b'royal-rumble-2025',b'full-gear-2025',b'bound-for-glory-2025')));check('verified title belt art',b'journalTitleBelts' in body and b'data-journal-belt' in body);check('tight title belt crops',b'data-journal-crop-frame' in body and b'ra-journal-belt-window' in body);check('official NJPW belt art',all(x in body for x in (b'2026/01/IWGP-Heavyweight.jpg',b'2021/04/IWGP_WHW_20210329_1.png',b'2017/05/iwgpus.jpg',b'2016/10/championbelt_07.jpg')));check('last AJW belt art and provenance', all(x in body for x in (b'img_9ea23f114b86bca75e893a5f8db3c6b44326239', b'Tokyo Sports via Number Web', b'859573?pn=16')));check('archival belt source labels',b'ra-belt-source-kind' in body and b'Belt image (archive)' in body);check('publication theme', b'ra-journal-nav' in body and b'archiveView' in body);check('no-store',h.get('Cache-Control')=='no-store');check('noindex header','noindex' in h.get('X-Robots-Tag',''));check('frame denial',h.get('X-Frame-Options')=='DENY')
        check('recommended match overlay',all(x in body for x in (b'ra-rec-title',b'Fan reviews',b'www.foxsports.com/watch/1769204803822')));get('/recommendations.js',401,False);get('/recommendations.js',404)
        check('Watch Hub chapter overlay',all(x in body for x in (b'Match chapter in the full broadcast',b'E6I3qX1QPA0',b'ep-lB_GJxNo',b'm-kr3c01-m7yget-0')));get('/match-chapters.js',401,False);get('/match-chapters.js',404)
        check('exact-route official Watch Hub sources',all(v in body for v in (b'Official match clip on X',b'Full match listed by publisher',b'Search for a source (not verified recordings)',b'Dailymotion',b'Bilibili',b'ooYS5qHmZSA')));get('/watch-sources.js',401,False);get('/watch-sources.js',404)
        check('chronological rivalry timeline',b'Story order, with official video links where available' in body)
        compressed,hz,tz=get('/',encoding='gzip');check('gzip equivalent',hz.get('Content-Encoding')=='gzip' and gzip.decompress(compressed)==body)
        head,hh,_=get('/',method='HEAD');check('HEAD no body and correct length',not head and int(hh['Content-Length'])==len(body))
        rel=json.loads(get('/api/release')[0]); manifest=json.loads(Path(__file__).with_name('release_manifest.json').read_text()); check('release and counts',rel['release']=='4.9.111' and rel['catalog_release']=='4.9.111' and rel['counts']==manifest['counts'] and rel['mode']=='staging')
        check('event reader styles and controls',all(s in body for s in (b'.er-feature',b'data-er-pick',b'data-er-group',b'data-er-results',b'Find on this card')))
        check('profile and edition totals',rel['counts']['wrestlers']>=4152 and rel['counts']['editions']>=1863)
        check('title histories',rel['counts']['reigns']>=7185 and rel['counts']['championships']>=115)
        check('discovery tools',all(t in body for t in (b'data-rs="tonight"', b'data-rs="random"', b'data-rs="compare"', b'Full matches only', b'Hide empty events')))
        check('photos and career links',all(t in body for t in (b'Ringside photos',b'Career milestones',b'Watch title changes',b'rs-bio',b'rs-updated')))
        check('replaced lime theme colors',not any(t in body.lower() for t in (b'#d5fa61', b'#dcff63', b'rgba(220,255,99')))
        shared=json.loads(get('/api/edition?id=bad-blood-1997')[0])
        check('shared card avoids duplicate routes',shared['edition']['sharedCard']=='in-your-house-1997-10-05' and not shared['matches'])
        g1=json.loads(get('/api/edition?id=g1-climax-2026')[0])
        check('tournament final identified as partial',g1['edition']['scope']=='Tournament final' and not g1['edition']['complete'] and len(g1['matches'])==1)
        tna=json.loads(get('/api/edition?id=slammiversary-2026')[0])
        check('new bouts include match time and event source',len(tna['matches'])==9 and tna['matches'][0]['card']['duration']=='5:02' and tna['edition']['sources'][0]['url'].startswith('https://'))
        for edition,expected in [('wrestlemania-2026',13),('summerslam-2026',12),('final-battle-2026',14),('final-battle-2023',14),
                                 ('wrestle-kingdom-2023',12),('death-before-dishonor-2021',9)]:
            matches=json.loads(get('/api/edition?id='+edition)[0])['matches']
            check(edition+' size and index',len(matches)==expected and all(x['index']==i for i,x in enumerate(matches)))
            if edition in ('wrestle-kingdom-2023','death-before-dishonor-2021'):
                check(edition+' preserved database links',all(m['href'].startswith('db-match:') and m['href'].encode() in body for m in matches))
            if edition in ('wrestlemania-2026','summerslam-2026'):
                clips={m['card']['clip'] for m in matches}
                check(edition+' distinct highlights across two nights',len(clips)==expected and
                      all(u.startswith('https://www.wwe.com/videos/') for u in clips) and
                      {m['card']['night'] for m in matches}=={'Night 1','Night 2'})
            if edition=='final-battle-2023':
                check('existing Final Battle video routes',matches[0]['href'].endswith('m-11fg8bc-1n2ves4-0') and matches[1]['href'].endswith('m-rnhe16-1fw28vu-0'))
            if edition=='wrestlemania-2026':
                d=json.loads(get('/api/record?'+urlencode({'kind':'match','id':matches[-1]['href']}))[0])
                check('WWE clip, two participants and spoiler protection',d['media'][0]['kind']=='Highlights' and len(d['participants'])==2 and 'winner' not in str(d))
                both=json.loads(get('/api/record?'+urlencode({'kind':'match','id':matches[7]['href']}))[0])
                check('Lesnar and Femi recordings',{'Full match','Highlights'}=={m['kind'] for m in both['media']})
        check('Final Battle catalog',json.loads(get('/api/catalog?kind=edition&q=Final+Battle&promotion=ROH')[0])['total']>=25)
        for path in ['/ringside.js','/ringside.css','/records.json.gz','/archive_update.py','/event-cards.json','/event-reader.js','/event_catalog.sqlite']:get(path,404)
        page=json.loads(get('/api/page?kind=match&limit=2')[0]);check('page limit',page['limit']==2)
        for p in ['/studio','/admin','/ring_archive_foundation.sqlite','/ring_archive_foundation.sqlite.gz','/api/event-research','/api/status','/release_manifest.json','/Research_Queue.json','/.git/config','/Dockerfile']:get(p,404)
        for verb in ['POST','PUT','DELETE','PATCH','OPTIONS']:get('/api/page',405,method=verb)
        get('/api/page?limit=2&limit=3',400)
        return {'origin':base,'mode':'loopback TLS' if cafile else ('remote HTTPS' if u.scheme=='https' else 'loopback HTTP'),'release':rel['release'],'checks':checks,'passed':sum(c['pass'] for c in checks),'total':len(checks),'html_bytes':len(body),'gzip_bytes':len(compressed),'html_ms':t,'gzip_ms':tz,'complete':True}
    except Exception as e:
        return {'origin':base,'checks':checks,'passed':sum(c['pass'] for c in checks),'total':len(checks),'complete':False,'error':type(e).__name__+': '+str(e)}

def main():
    p=argparse.ArgumentParser();p.add_argument('origin');p.add_argument('--report',type=Path);p.add_argument('--test-ca',help='Local TLS fixture only');args=p.parse_args()
    secret=os.environ.get('RA_STAGING_PASSWORD') or getpass.getpass('Staging password: ')
    result=run(args.origin,secret,args.test_ca)
    if args.report:args.report.write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps({k:v for k,v in result.items() if k!='checks'},indent=2));return 0 if result['complete'] else 1
if __name__=='__main__':sys.exit(main())
