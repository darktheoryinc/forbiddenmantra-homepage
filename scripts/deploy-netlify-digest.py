#!/usr/bin/env python3
"""Deploy a built site folder to the existing Netlify site by file digest, keeping everything live that the build does not produce.
Usage: deploy-netlify-digest.py <site_dir> --expect-live <deploy_id>            (dry run: prints the plan, changes nothing)
       deploy-netlify-digest.py <site_dir> --expect-live <deploy_id> --go       (creates the deploy, uploads, waits, publishes, then checks)
Auth: none in this script. In the cloud environment the network proxy adds the Netlify token; locally set NETLIFY_AUTH_TOKEN.
Safety: aborts if the currently published deploy is not --expect-live (nothing is overwritten blind). Files live on the site but absent from
<site_dir> (security headers file, wix-embed.js, sitemap, licensed covers) stay in the new deploy untouched. Rollback = restore the --expect-live deploy."""
import hashlib, json, os, sys, time, urllib.request, urllib.error, concurrent.futures as cf
SITE = '6885262a-6d44-4fbe-bbd4-ab1e33947cc3'; API = 'https://api.netlify.com/api/v1'
def call(method, path, body=None, raw=None, retries=5):
    h = {'Content-Type': 'application/json' if raw is None else 'application/octet-stream'}
    if os.environ.get('NETLIFY_AUTH_TOKEN'): h['Authorization'] = 'Bearer ' + os.environ['NETLIFY_AUTH_TOKEN']
    for t in range(retries):
        req = urllib.request.Request(API + path, data=raw if raw is not None else (json.dumps(body).encode() if body is not None else None), headers=h, method=method)
        try:
            with urllib.request.urlopen(req, timeout=120) as r: b = r.read(); return json.loads(b) if b else {}
        except urllib.error.HTTPError as e:
            if e.code == 429 and t < retries - 1: time.sleep(2 * (t + 1)); continue
            raise SystemExit(f'{method} {path} -> HTTP {e.code}')
a = sys.argv[1:]; site_dir = a[0]; expect = a[a.index('--expect-live') + 1]; go = '--go' in a
pub = call('GET', f'/sites/{SITE}')['published_deploy']['id']
if pub != expect: raise SystemExit(f'ABORT: published deploy is {pub}, expected {expect}')
live = {f['id']: f['sha'] for f in call('GET', f'/sites/{SITE}/files')}
local = {}
for d, _, fs in os.walk(site_dir):
    for f in fs: p = os.path.join(d, f); local['/' + os.path.relpath(p, site_dir)] = p
sha = {k: hashlib.sha1(open(p, 'rb').read()).hexdigest() for k, p in local.items()}
files = dict(live); files.update(sha)
kept = sorted(p for p in live if p not in local); chg = [p for p in sha if live.get(p) != sha[p]]
print(f'live deploy {pub} ({len(live)} files) | build {len(local)} files | manifest {len(files)} | changed/new {len(chg)} | kept from live, not in build: {len(kept)}')
print('kept (not removed):', [p for p in kept if not p.startswith('/assets/covers/')][:10], '+', sum(p.startswith('/assets/covers/') for p in kept), 'covers')
if not go: raise SystemExit('dry run only (add --go to deploy)')
d = call('POST', f'/sites/{SITE}/deploys', {'files': files}); did = d['id']; print('deploy', did, d['state'], 'files to upload:', len(d.get('required') or []))
need = set(d.get('required') or []); todo = {}
for k, p in local.items():
    if sha[k] in need and sha[k] not in todo: todo[sha[k]] = (k, p)
def up(kp):
    k, p = kp; call('PUT', f'/deploys/{did}/files{k}', raw=open(p, 'rb').read()); return k
with cf.ThreadPoolExecutor(5) as ex: list(ex.map(up, todo.values()))   # Netlify allows 6 concurrent uploads
for _ in range(60):
    s = call('GET', f'/deploys/{did}')
    if s['state'] in ('ready', 'error'): break
    time.sleep(10)
print('deploy state:', s['state'], s.get('error_message') or '')
if s['state'] != 'ready': raise SystemExit('not ready; nothing was published')
r = call('POST', f'/sites/{SITE}/deploys/{did}/restore'); print('published', r.get('id'), r.get('state'))
print('ROLLBACK: restore', expect)
