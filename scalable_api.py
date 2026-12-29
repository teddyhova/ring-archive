"""Bounded read-only catalog views. Cursor order is deterministic for a fixed snapshot."""
import base64, hashlib, json, re
from contextlib import closing
from datetime import datetime, timezone
KINDS={'promotion','wrestler','team','series','edition','match','recording','championship'}
TABLES={'promotion':('promotions','id'),'wrestler':('wrestlers','id'),'team':('teams','id'),'series':('event_series','id'),'edition':('editions','id'),'match':('matches','route'),'recording':('recordings','id'),'championship':('championships','id')}
INDEX_SQL='''CREATE INDEX IF NOT EXISTS scale_catalog_title ON catalog(title COLLATE NOCASE,kind,id);
CREATE INDEX IF NOT EXISTS scale_catalog_kind_title ON catalog(kind,title COLLATE NOCASE,id);
CREATE INDEX IF NOT EXISTS scale_catalog_promotion_title ON catalog(promotion,title COLLATE NOCASE,kind,id);
CREATE INDEX IF NOT EXISTS scale_catalog_kind_promo_title ON catalog(kind,promotion,title COLLATE NOCASE,id);'''
def media_active(payload,now=None):
 expiry=payload.get('expiresAt')
 if not expiry:return True
 try:return (now or datetime.now(timezone.utc)) < datetime.fromisoformat(expiry.replace('Z','+00:00'))
 except (ValueError,TypeError):return False

def public_media(c,route):
 result=[]
 for kind,url,raw in c.execute('SELECT kind,url,payload FROM media_links WHERE route=? ORDER BY id',(route,)):
  payload=json.loads(raw)
  if not media_active(payload):continue
  item={'kind':kind,'url':url}
  for k in ('publisher','label','playbackVerified','runtimeSeconds','expiresAt'):
   if k in payload:item[k]=payload[k]
  result.append(item)
  if len(result)==25:break
 return result

def val(q,k,d=''):return q.get(k,[d])[0]
def limit(q):return min(50,max(1,int(val(q,'limit','25'))))
def fingerprint(*parts):return hashlib.sha256(json.dumps(parts,ensure_ascii=False).encode()).hexdigest()[:24]
def cursor_encode(scope,keys):return base64.urlsafe_b64encode(json.dumps([scope,keys],ensure_ascii=False,separators=(',',':')).encode()).decode().rstrip('=')
def cursor_decode(q,scope,types):
 s=val(q,'cursor');
 if not s:return None
 if len(s)>4096:raise ValueError('Invalid cursor')
 try:
  a,b=json.loads(base64.urlsafe_b64decode(s+'='*(-len(s)%4)))
  if a!=scope or not isinstance(b,list) or len(b)!=len(types) or any(type(x) is not t for x,t in zip(b,types)):raise ValueError()
  return b
 except Exception:raise ValueError('Invalid cursor or changed filters') from None
def output(rows,n,scope,key):
 items=[dict(r) for r in rows[:n]]
 return {'items':items,'limit':n,'has_more':len(rows)>n,'next_cursor':cursor_encode(scope,key(items[-1])) if len(rows)>n else None}
def page(connect,q):
 n=limit(q);kind=val(q,'kind');promo=val(q,'promotion');search=val(q,'q').strip()[:150]
 if kind and kind not in KINDS:raise ValueError('Unknown category')
 tokens=re.findall(r'[^\W_]+',search,flags=re.UNICODE)[:12];scope=fingerprint('catalog',kind,promo,tokens);after=cursor_decode(q,scope,[str,str,str]);where=[];args=[]
 if search and not tokens:return output([],n,scope,None)
 sql=' FROM catalog c';
 if tokens:
  sql=' FROM catalog_fts f JOIN catalog c ON c.kind=f.kind AND c.id=f.id';where.append('catalog_fts MATCH ?');args.append(' AND '.join('"'+t+'"*' for t in tokens))
 if kind:where.append('c.kind=?');args.append(kind)
 if promo:where.append('c.promotion=?');args.append(promo)
 if after:where.append('(c.title COLLATE NOCASE,c.kind,c.id)>(?,?,?)');args.extend(after)
 sql+=(' WHERE '+' AND '.join(where)) if where else ''
 with closing(connect()) as c:rows=c.execute('SELECT c.*'+sql+' ORDER BY c.title COLLATE NOCASE,c.kind,c.id LIMIT ?',args+[n+1]).fetchall()
 return output(rows,n,scope,lambda r:[r['title'],r['kind'],r['id']])
def edition_page(connect,q):
 id=val(q,'id');n=limit(q);scope=fingerprint('edition',id);after=cursor_decode(q,scope,[int]);
 with closing(connect()) as c:
  ed=c.execute('SELECT id,year,date,name,series_id FROM editions WHERE id=?',(id,)).fetchone()
  if not ed:return None
  rows=c.execute('SELECT m.route AS id,m.route,m.title,m.legacy_index,m.night FROM matches m WHERE edition_id=? AND legacy_index>? ORDER BY legacy_index LIMIT ?',(id,after[0] if after else -1,n+1)).fetchall()
 return {'edition':dict(ed),**output(rows,n,scope,lambda r:[r['legacy_index']])}
def wrestler_page(connect,q):
 id=val(q,'id');n=limit(q);scope=fingerprint('wrestler',id);after=cursor_decode(q,scope,[str]);
 with closing(connect()) as c:
  w=c.execute('SELECT id,name FROM wrestlers WHERE id=?',(id,)).fetchone()
  if not w:return None
  rows=c.execute('''SELECT c.* FROM match_wrestlers w JOIN catalog c ON c.kind='match' AND c.id=w.route WHERE w.wrestler_id=? AND w.route>? ORDER BY w.route LIMIT ?''',(id,after[0] if after else '',n+1)).fetchall()
 return {'wrestler':dict(w),**output(rows,n,scope,lambda r:[r['id']])}
def record(connect,q):
 kind=val(q,'kind');id=val(q,'id')
 if kind not in KINDS:raise ValueError('Unknown category')
 with closing(connect()) as c:
  r=c.execute('SELECT * FROM catalog WHERE kind=? AND id=?',(kind,id)).fetchone()
  if not r:return None
  out={'item':dict(r)}
  if kind=='match':
   m=c.execute('SELECT m.edition_id,m.legacy_index,m.night,e.name,e.date,e.year FROM matches m JOIN editions e ON e.id=m.edition_id WHERE m.route=?',(id,)).fetchone()
   if not m:return None
   out['match']=dict(m)
   if id.startswith('db-match:'):
    raw=json.loads(c.execute('SELECT payload FROM matches WHERE route=?',(id,)).fetchone()[0]); pub=raw.get('publication',{});out['publication']={'date':pub.get('date',''),'scope':pub.get('scope',''),'sources':[x['url'] for x in pub.get('sources',[])],'names':raw.get('participants',{}).get('explicit',[])}
   out['participants']=[dict(x) for x in c.execute('SELECT w.id,w.name FROM match_wrestlers l JOIN wrestlers w ON w.id=l.wrestler_id WHERE l.route=? ORDER BY w.name,w.id LIMIT 100',(id,))]
   out['media']=public_media(c,id)
   # Outcomes deliberately withheld in this view; no result text is needed for discovery.
  elif kind=='championship' and not r['route']:
   t=c.execute('SELECT payload FROM championships WHERE id=?',(id,)).fetchone();p=json.loads(t[0]);out['research_title']={'scope':p.get('scope',''),'source':p.get('source','')}
  elif kind=='edition':
   x=c.execute('SELECT id,name,year,date,series_id FROM editions WHERE id=?',(id,)).fetchone();out['edition']=dict(x) if x else None
  elif kind=='wrestler':
   x=c.execute('SELECT id,name FROM wrestlers WHERE id=?',(id,)).fetchone();out['wrestler']=dict(x) if x else None
   out['aliases']=[x[0] for x in c.execute('SELECT alias FROM aliases WHERE wrestler_id=? ORDER BY alias LIMIT 50',(id,))]
 return out

def publication_result(connect,q):
 id=val(q,'id')
 if not id.startswith('db-match:'):return None
 with closing(connect()) as c:
  r=c.execute('SELECT payload FROM results WHERE route=?',(id,)).fetchone()
  if not r:return None
  p=json.loads(r[0]);return {k:p[k] for k in ('winner','stipulation','date')}
def reign_page(connect,q):
 id=val(q,'id');n=limit(q);scope=fingerprint('reign',id);after=cursor_decode(q,scope,[int])
 with closing(connect()) as c:
  t=c.execute("SELECT 1 FROM catalog WHERE kind='championship' AND id=? AND route IS NULL",(id,)).fetchone()
  if not t:return None
  rows=c.execute('SELECT legacy_index,won_date,holder,payload FROM reigns WHERE title_id=? AND legacy_index>? ORDER BY legacy_index LIMIT ?',(id,after[0] if after else -1,n+1)).fetchall()
 out=output(rows,n,scope,lambda r:[r['legacy_index']]);out['items']=[{'legacy_index':r['legacy_index'],'won_date':r['won_date'],'holder':r['holder'],'end':json.loads(r['payload']).get('end')} for r in out['items']];return out
