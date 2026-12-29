"""Local, read-only foundation; not an internet-facing production server."""
import argparse, json, sqlite3, re
import scalable_api as scale
from contextlib import closing
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit,parse_qs
ROOT=Path(__file__).resolve().parent
DB=ROOT/'event_catalog.sqlite'
PREVIEW=ROOT/'RING_ARCHIVE_v4.9.90_Public.html'
KINDS={'promotion','wrestler','team','series','edition','match','recording','championship'}
TABLES={'promotion':('promotions','id'),'wrestler':('wrestlers','id'),'team':('teams','id'),'series':('event_series','id'),'edition':('editions','id'),'match':('matches','route'),'recording':('recordings','id'),'championship':('championships','id')}
def connect():
 c=sqlite3.connect(DB.resolve().as_uri()+'?mode=ro',uri=True);c.row_factory=sqlite3.Row;c.execute('PRAGMA query_only=ON');return c
def query(q):
 def val(k,d=''):return q.get(k,[d])[0]
 kind=val('kind');promo=val('promotion');search=val('q').strip()[:150];limit=min(100,max(1,int(val('limit','30'))));offset=min(10000000,max(0,int(val('offset','0'))));where=[];args=[]
 if kind:
  if kind not in KINDS:raise ValueError('Unknown category')
  where.append('c.kind=?');args.append(kind)
 if promo:where.append('c.promotion=?');args.append(promo)
 tokens=re.findall(r'[^\W_]+',search,flags=re.UNICODE)[:12]
 if search and not tokens:return {'total':0,'offset':offset,'limit':limit,'items':[]}
 if tokens:
  sql=' FROM catalog_fts f JOIN catalog c ON c.kind=f.kind AND c.id=f.id';where.append('catalog_fts MATCH ?');args.append(' AND '.join('"'+t+'"*' for t in tokens));order='bm25(catalog_fts),c.title COLLATE NOCASE,c.kind,c.id'
 else:sql=' FROM catalog c';order='c.title COLLATE NOCASE,c.kind,c.id'
 sql+=(' WHERE '+' AND '.join(where)) if where else ''
 with closing(connect()) as c:
  total=c.execute('SELECT count(*)'+sql,args).fetchone()[0];rows=c.execute('SELECT c.*'+sql+' ORDER BY '+order+' LIMIT ? OFFSET ?',args+[limit,offset]).fetchall();return {'total':total,'offset':offset,'limit':limit,'items':[dict(r) for r in rows]}
def detail(kind,id):
 if kind not in TABLES:raise ValueError('Unknown category')
 table,col=TABLES[kind]
 with closing(connect()) as c:
  a=c.execute(f'SELECT payload FROM {table} WHERE {col}=?',(id,)).fetchone()
  if not a:return None
  data=json.loads(a[0]);out={'kind':kind,'id':id,'record':data}
  if kind=='match':
   # Do not expose results by default; preserve exact route, index and participants.
   out['linked_media']=[p for (raw,) in c.execute('SELECT payload FROM media_links WHERE route=?',(id,)) if scale.media_active(p:=json.loads(raw))]
   out['result_available']=bool(c.execute('SELECT 1 FROM results WHERE route=?',(id,)).fetchone())
  return out
def edition(id):
 with closing(connect()) as c:
  r=c.execute('SELECT payload FROM editions WHERE id=?',(id,)).fetchone()
  if not r:return None
  matches=[json.loads(m[0]) for m in c.execute('SELECT payload FROM matches WHERE edition_id=? ORDER BY legacy_index LIMIT 251',(id,))]
  if len(matches)>250:raise ValueError('Large card: use /api/edition-page')
  return {'id':id,'edition':json.loads(r[0]),'matches':matches}
def wrestler_matches(q):
 id=q.get('id',[''])[0];limit=min(100,max(1,int(q.get('limit',['25'])[0])));offset=min(10000000,max(0,int(q.get('offset',['0'])[0])))
 with closing(connect()) as c:
  if not c.execute('SELECT 1 FROM wrestlers WHERE id=?',(id,)).fetchone():return None
  total=c.execute('SELECT count(*) FROM match_wrestlers WHERE wrestler_id=?',(id,)).fetchone()[0]
  rows=c.execute('''SELECT c.* FROM match_wrestlers w JOIN matches m ON m.route=w.route JOIN editions e ON e.id=m.edition_id JOIN catalog c ON c.kind='match' AND c.id=m.route WHERE w.wrestler_id=? ORDER BY e.year DESC, e.date DESC, e.id, m.legacy_index LIMIT ? OFFSET ?''',(id,limit,offset)).fetchall()
  return {'total':total,'offset':offset,'limit':limit,'items':[dict(r) for r in rows]}
def stats():
 with closing(connect()) as c:
  tables=['promotions','wrestlers','aliases','teams','event_series','editions','matches','match_wrestlers','match_teams','results','recordings','media_links','championships','reigns','partial_reigns','catalog'];return {'metadata':{'schema_version':'1','release':'4.9.111','mode':'read-only catalog'},'counts':{t:c.execute('SELECT count(*) FROM '+t).fetchone()[0] for t in tables},'promotions':[dict(r) for r in c.execute('SELECT id,name FROM promotions ORDER BY id')]}
class Handler(BaseHTTPRequestHandler):
 preview=PREVIEW
 studio=False
 def send(self,status,body,typ):
  self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(body)));self.send_header('X-Content-Type-Options','nosniff');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(body)
 def json(self,status,data):self.send(status,json.dumps(data,ensure_ascii=False).encode(),'application/json; charset=utf-8')
 def do_GET(self):
  u=urlsplit(self.path);q=parse_qs(u.query)
  try:
   if u.path in ['/','/preview']:return self.send(200,self.preview.read_bytes(),'text/html; charset=utf-8')
   if u.path in ['/api/page','/api/edition-page','/api/wrestler-page','/api/record']:
    fn={'/api/page':scale.page,'/api/edition-page':scale.edition_page,'/api/wrestler-page':scale.wrestler_page,'/api/record':scale.record}[u.path];d=fn(connect,q);return self.json(200 if d is not None else 404,d if d is not None else {'error':'Not found'})
   if u.path in ['/api/publication-result','/api/reign-page']:
    fn=scale.publication_result if u.path=='/api/publication-result' else scale.reign_page;d=fn(connect,q);return self.json(200 if d is not None else 404,d if d is not None else {'error':'Not found'})
   if u.path=='/api/edition':
    d=edition(q.get('id',[''])[0]);return self.json(200 if d is not None else 404,d if d is not None else {'error':'Not found'})
   if u.path=='/api/wrestler-matches':
    d=wrestler_matches(q);return self.json(200 if d is not None else 404,d if d is not None else {'error':'Not found'})
   if u.path=='/api/stats':return self.json(200,stats())
   if u.path=='/api/catalog':return self.json(200,query(q))
   if u.path=='/api/detail':
    d=detail(q.get('kind',[''])[0],q.get('id',[''])[0]);return self.json(200 if d is not None else 404,d if d is not None else {'error':'Not found'})
   return self.json(404,{'error':'Not found'})
  except ValueError as e:return self.json(400,{'error':str(e)})
  except (sqlite3.Error,OSError):return self.json(500,{'error':'Catalog unavailable; inspect server log'})
 def do_POST(self):return self.json(405,{'error':'Read-only service'})
 def do_PUT(self):return self.do_POST()
 def do_DELETE(self):return self.do_POST()
 def do_PATCH(self):return self.do_POST()
 def do_OPTIONS(self):return self.do_POST()
class StudioHandler(Handler):
 preview=ROOT/'RING_ARCHIVE_v4.9.90_Studio.html'
 studio=True

def main():
 a=argparse.ArgumentParser();a.add_argument('--port',type=int);a.add_argument('--studio',action='store_true');args=a.parse_args();handler=StudioHandler if args.studio else Handler;port=args.port if args.port is not None else (8766 if args.studio else 8765)
 if not handler.preview.is_file():a.error('Selected edition is not installed in this package')
 print(f'Local {"Studio" if args.studio else "Public"}: http://127.0.0.1:{port}',flush=True);ThreadingHTTPServer(('127.0.0.1',port),handler).serve_forever()
if __name__=='__main__':main()
