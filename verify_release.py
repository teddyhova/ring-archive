"""Check the exact shipped public snapshot before startup or deployment."""
import hashlib,json,sqlite3,sys
from pathlib import Path
from contextlib import closing
PAYLOAD={'archive_update.py','records.json.gz','ringside.js','ringside.css','event_cards.py','event-cards.json','event-data.js','event-reader.js','event-reader.css','watch-sources.js','match-chapters.js','recommendations.js','recommendations.css','mass_media.js','archive_theme.css','archive_theme.js','RING_ARCHIVE_v4.9.90_Public.html','ring_archive_foundation.sqlite.gz','server.py','scalable_api.py','host_app.py','verify_release.py','gunicorn.conf.py','requirements.txt','Dockerfile','render.yaml','.dockerignore','.gitignore','smoke_test.py','DEPLOYMENT.md'}
TABLES=['promotions','wrestlers','editions','matches','match_wrestlers','results','championships','reigns','catalog','media_links','match_teams']
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def snapshot(root):
    with closing(sqlite3.connect((root/'event_catalog.sqlite').resolve().as_uri()+'?mode=ro',uri=True)) as c:
        if c.execute('PRAGMA integrity_check').fetchone()[0]!='ok' or c.execute('PRAGMA foreign_key_check').fetchone():raise ValueError('Invalid database')
        if c.execute("SELECT name FROM sqlite_master WHERE name IN ('review_queue','publication_log')").fetchone():raise ValueError('Private tables in hosted snapshot')
        counts={t:c.execute('SELECT count(*) FROM '+t).fetchone()[0] for t in TABLES}
        h=hashlib.sha256()
        for r in c.execute('SELECT route,edition_id,legacy_index FROM matches ORDER BY route'):h.update((json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode())
        rows=hashlib.sha256()
        for table in ('championships','reigns','editions','matches','results','wrestlers','catalog','aliases','match_wrestlers','match_teams','media_links'):
            for row in c.execute('SELECT * FROM '+table+' ORDER BY rowid'):
                rows.update((json.dumps(row,ensure_ascii=False,separators=(',',':'))+'\n').encode())
    return counts,h.hexdigest(),rows.hexdigest()
def create(root):
    counts,routes,records=snapshot(root);m={'release':'4.9.111','catalog_release':'4.9.111','counts':counts,'route_fingerprint':routes,'record_fingerprint':records,'files':{p:digest(root/p) for p in sorted(PAYLOAD)}}
    (root/'release_manifest.json').write_text(json.dumps(m,indent=2)+'\n');return m
def verify(root):
    m=json.loads((root/'release_manifest.json').read_text());
    if set(m['files'])!=PAYLOAD:raise ValueError('Unexpected manifest file set')
    for p,h in m['files'].items():
        if digest(root/p)!=h:raise ValueError('Checksum mismatch: '+p)
    counts,routes,records=snapshot(root)
    if records!=m['record_fingerprint'] or counts!=m['counts'] or routes!=m['route_fingerprint']:raise ValueError('Catalog mismatch')
    return m
if __name__=='__main__':
    root=Path(__file__).resolve().parent
    print(json.dumps(create(root) if sys.argv[1:]==['--create'] else verify(root),indent=2))
