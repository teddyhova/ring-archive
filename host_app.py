"""Password-gated, read-only staging WSGI application. No private Studio routes."""
import base64, gzip, hmac, json, os, sqlite3, time
from pathlib import Path
from urllib.parse import parse_qs
from contextlib import closing
import server as core
import scalable_api as scale
from event_cards import client_data, encode
from verify_release import verify
ROOT=Path(__file__).resolve().parent
MANIFEST=verify(ROOT)
PASSWORD=os.environ.get('RA_STAGING_PASSWORD','')
if not PASSWORD.strip():
    raise RuntimeError('Set RA_STAGING_PASSWORD to a non-empty password')
EXPECTED=('reviewer:'+PASSWORD).encode()
# Serve the unchanged baseline HTML with verified release overlays.
HTML=(ROOT/'RING_ARCHIVE_v4.9.90_Public.html').read_bytes().replace(b'4.9.90',b'4.9.111')
HTML=HTML.replace('v4.9.111 — Public</title>'.encode(),'v4.9.111 — Staging</title>'.encode())
# Install before discovery and API parity checks build their indexes.
supplement=encode(client_data()).replace('<',r'\u003c').encode()
adapter=(ROOT/'event-data.js').read_bytes()
reader=(ROOT/'event-reader.js').read_bytes()
style=(ROOT/'event-reader.css').read_bytes()
if any(b'</script' in b.lower() for b in (supplement,adapter,reader)) or b'</style' in style.lower():
    raise RuntimeError('Invalid event reader module')
anchor=b'/* Discovery & Navigation:'
if HTML.count(anchor)!=1:raise RuntimeError('Missing archive discovery hook')
HTML=HTML.replace(anchor,b'const editionSupplement='+supplement+b';\n'+adapter+b'\n'+anchor)
# Use reviewed sides in the encyclopedia, including cases where a ring name is ambiguous.
HTML=HTML.replace(b'const subj=ra875Subjects(ra875CardNames(c.title));',
                  b'const subj=c.people?{w:c.people,g:c.groups}:ra875Subjects(ra875CardNames(c.title));')
HTML=HTML.replace(b"newCount:packet.records.filter(",b"newCount:(m.c.clip?1:0)+packet.records.filter(")
HTML=HTML.replace(b"if(connection!=='online')return;const e=relevantEdition();if(!e)return;",
                  b"if(connection!=='online')return;const e=relevantEdition();if(!e||editionSupplement.archive[e.id])return;")
media=(ROOT/'mass_media.js').read_bytes()
if b'</script' in media.lower():raise RuntimeError('Invalid media module')
head,sep,tail=HTML.rpartition(b'</body>')
if not sep:raise RuntimeError('Missing HTML body terminator')
theme_css=(ROOT/'archive_theme.css').read_bytes()
theme_js=(ROOT/'archive_theme.js').read_bytes()
if b'</style' in theme_css.lower() or b'</script' in theme_js.lower():
    raise RuntimeError('Invalid archive theme')
recommendations_css=(ROOT/'recommendations.css').read_bytes()
recommendations_js=(ROOT/'recommendations.js').read_bytes()
if b'</style' in recommendations_css.lower() or b'</script' in recommendations_js.lower():
    raise RuntimeError('Invalid recommendations overlay')
chapters_js=(ROOT/'match-chapters.js').read_bytes()
if b'</script' in chapters_js.lower():
    raise RuntimeError('Invalid match chapters overlay')
watch_sources=(ROOT/'watch-sources.js').read_bytes()
if b'</script' in watch_sources.lower():
    raise RuntimeError('Invalid watch sources overlay')
HTML=head+b'<script>\n'+media+b'</script>\n'+b'<style>\n'+theme_css+b'</style>\n'+b'<script>\n'+theme_js+b'</script>\n'+b'<style>\n'+recommendations_css+b'</style>\n'+b'<script>\n'+recommendations_js+b'</script>\n'+b'<script>\n'+chapters_js+b'</script>\n'+b'<script>\n'+watch_sources+b'</script>\n<style>'+style+b'</style>\n<script>'+reader+b'</script>\n'+sep+tail
# The baseline contains inline templates, SVG strings and old route-specific styles.
# Resolve legacy chartreuse colors before the first paint, including focus and loading.
import re
def ink(match):
    v=match[1]
    r,g,b=bytes.fromhex(v.decode())
    if g>r and g-b>11 and r>b and g<105:return b'#242224' if g>53 else b'#18181a'
    if g>r and g>=b+22 and r>b:
        return b'#ff7464' if g>180 else b'#bf564b'
    return match[0]
def decimal(match):
    r,g,b=map(int,match.groups()[1:])
    if g>r>b and g-b>20:
        return match[1]+(b'242,78,64' if b',' in match[0] else b'242 78 64')
    return match[0]
# Preserve the original data ledger. Only the two template palettes use these tokens.
before,mark,after=HTML.partition(b'window.RA102_PAYLOAD = ')
model,close,rest=after.partition(b'</script>')
if not mark or not close:raise RuntimeError('Missing base catalog')
HTML=before+mark+b'__RING_ORIGINAL_CATALOG__'+close+rest
HTML=re.sub(rb'#([0-9a-fA-F]{6})(?=(?:[0-9a-fA-F]{2})?(?:[^0-9A-Za-z]|$))',ink,HTML)
HTML=re.sub(rb'(rgba?\()\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)',decimal,HTML)
HTML=HTML.replace(b'__RING_ORIGINAL_CATALOG__',model)
HTML=HTML.replace(b'read:key=>clone(source.blocks[key])',b"""read:key=>{
 const items=clone(source.blocks[key]);
 for(const row of Object.values(items)){
   if(row?.color==='#c8ef69')row.color='#ff7464';
   if(row?.color==='#9cc58b')row.color='#b8bdca';
 }
 return items;
}""")
HTML=HTML.replace(b'const valid=EVENT_SERIES.filter(s=>(!m||s.p===m.p.id)',b'const valid=EVENT_SERIES.filter(s=>(!window.ringVisible||eventYears(s.id).some(window.ringVisible))&&(!m||s.p===m.p.id)')
HTML=HTML.replace(b'const selected=EVENT_EDITIONS.filter(e=>(!m||eventSeries',b'const selected=EVENT_EDITIONS.filter(e=>(!window.ringVisible||window.ringVisible(e))&&(!m||eventSeries')
HTML=HTML.replace(b'const perfQueryCache=new Map();', b'const perfQueryCache=new Map();window.refreshRingFilters=()=>{perfQueryCache.clear();currentQuery="";currentRows=[];};')
HTML=HTML.replace(b'const sorted=hits.sort((a,b)=>a.score',b'const sorted=hits.filter(({r})=>!window.ringSearch||window.ringSearch(r)).sort((a,b)=>a.score')
HTML=HTML.replace(b'const matches=rows.filter(v=>v.kind===\'Full match\');',b"const matches=rows.filter(v=>v.kind==='Full match');window.ringPublisherMatches=matches;")
HTML=HTML.replace(b'const editionIds=new Set([...rows.keys()]',b'window.ringPublisherLinks=rows;const editionIds=new Set([...rows.keys()]')
css=(ROOT/'ringside.css').read_bytes()
js=(ROOT/'ringside.js').read_bytes()
if b'</style' in css.lower() or b'</script' in js.lower():raise RuntimeError('Invalid reader assets')
head,sep,tail=HTML.rpartition(b'</body>')
HTML=head+b'<style>'+css+b'</style>\n<script>'+js+b'</script>\n'+sep+tail

HTML_GZIP=gzip.compress(HTML,compresslevel=6,mtime=0)
# Apply a bounded query runtime, including to legacy API functions.
_original_connect=core.connect
def connect():
    c=_original_connect(); deadline=time.monotonic()+3
    c.set_progress_handler(lambda: int(time.monotonic()>deadline), 1000)
    return c
core.connect=connect
SCALABLE={'/api/page':scale.page,'/api/edition-page':scale.edition_page,'/api/wrestler-page':scale.wrestler_page,'/api/record':scale.record,'/api/publication-result':scale.publication_result,'/api/reign-page':scale.reign_page}
LEGACY={'/api/catalog':core.query,'/api/wrestler-matches':core.wrestler_matches}
def auth(environ):
    try:
        scheme, token=environ.get('HTTP_AUTHORIZATION','').split(' ',1)
        return scheme.lower()=='basic' and len(token)<4096 and hmac.compare_digest(base64.b64decode(token,validate=True),EXPECTED)
    except (ValueError,TypeError):return False

def accepts_gzip(header):
    weights={}
    for entry in header.lower().split(','):
        parts=[x.strip() for x in entry.split(';')];coding=parts[0]
        if not coding:continue
        q=1.0
        for part in parts[1:]:
            key,sep,value=part.partition('=')
            if key.strip()=='q':
                try:
                    q=float(value.strip());q=q if 0<=q<=1 else 0
                except ValueError:q=0
        weights[coding]=min(weights.get(coding,1),q)
    return weights.get('gzip',weights.get('*',0))>0

def application(environ,start_response):
    method=environ.get('REQUEST_METHOD','GET');path=environ.get('PATH_INFO','');raw=environ.get('QUERY_STRING','')
    def reply(status,data,typ='application/json; charset=utf-8',extra=()):
        body=data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
        headers=[('Content-Type',typ),('Content-Length',str(len(body))),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('X-Frame-Options','DENY'),('Referrer-Policy','strict-origin-when-cross-origin'),('X-Robots-Tag','noindex, nofollow, noarchive'),('Permissions-Policy','camera=(), microphone=(), geolocation=()'),('Vary','Authorization, Accept-Encoding')]+list(extra)
        start_response(status,headers);return [b'' if method=='HEAD' else body]
    if method not in ('GET','HEAD'):return reply('405 Method Not Allowed',{'error':'Read-only service'},extra=[('Allow','GET, HEAD')])
    if path=='/healthz':
        try:
            with closing(connect()) as c:c.execute('SELECT 1 FROM catalog LIMIT 1').fetchone()
            return reply('200 OK',{'status':'ok'})
        except sqlite3.Error:return reply('503 Service Unavailable',{'status':'unavailable'})
    if path=='/robots.txt':return reply('200 OK',b'User-agent: *\nDisallow: /\n','text/plain; charset=utf-8')
    if not auth(environ):return reply('401 Unauthorized',{'error':'Staging access required'},extra=[('WWW-Authenticate','Basic realm="Ring Archive staging", charset="UTF-8"')])
    if len(raw)>8192 or len(path)>1024:return reply('414 URI Too Long',{'error':'Request too long'})
    try:
        q=parse_qs(raw,max_num_fields=20,keep_blank_values=True)
        if any(len(v)!=1 for v in q.values()):raise ValueError('Duplicate parameters')
        if path in ('/','/preview'):
            zipped=accepts_gzip(environ.get('HTTP_ACCEPT_ENCODING',''))
            return reply('200 OK',HTML_GZIP if zipped else HTML,'text/html; charset=utf-8', [('Content-Encoding','gzip')] if zipped else [])
        if path=='/api/release':return reply('200 OK',{'release':MANIFEST['release'],'catalog_release':MANIFEST['catalog_release'],'counts':MANIFEST['counts'],'mode':'staging'})
        if path in SCALABLE:d=SCALABLE[path](connect,q)
        elif path in LEGACY:
            if 'offset' in q and not 0<=int(q['offset'][0])<=100000:raise ValueError('Offset exceeds staging limit; use cursor browsing')
            d=LEGACY[path](q)
        elif path=='/api/stats':d=core.stats()
        elif path=='/api/edition':d=core.edition(q.get('id',[''])[0])
        elif path=='/api/detail':d=core.detail(q.get('kind',[''])[0],q.get('id',[''])[0])
        else:return reply('404 Not Found',{'error':'Not found'})
        return reply('200 OK' if d is not None else '404 Not Found',d if d is not None else {'error':'Not found'})
    except (ValueError,OverflowError):return reply('400 Bad Request',{'error':'Invalid request'})
    except (sqlite3.Error,OSError):return reply('503 Service Unavailable',{'error':'Catalog unavailable or query exceeded budget'})
