import json,re,time,sys,unicodedata,urllib.request,urllib.parse,os
UA='ForbiddenMantraCatalogue/1.0 (book catalogue verification; low-rate)'
CACHE='ol_cache.json'; cache=json.load(open(CACHE)) if os.path.exists(CACHE) else {}
DROP=re.compile(r'Four Agreements|Tao of Pooh|Doors of Perception|Daoism in China|Stress Reduction Handbook|Celtic Daily Prayer|Way of Pilgrimage|Standing Qigong|Sufi Meditation and Contemplation|Book of Wisdom|Seven Valleys|Essential Zen Reader|Buddha.s Teachings on Meditation|Falling Upward|Seven Storey|The Confessions|Little Flowers|Varieties of Religious|Perennial Philosophy|Bhagavad Gita|The Upanishads|Art of Happiness|Tao of Health|Second Coming|Mindsight|Zen Way to the Martial|Light of Asia|Mysticism: Christian and Buddhist|Cosmic Consciousness',re.I)
def norm(s): 
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
    return re.sub(r'[^a-z0-9 ]',' ',re.sub(r"['’]s\b",'s',s)).split()
def get(u):
    if u in cache: return cache[u]
    for a in range(3):
        try:
            r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':UA}),timeout=40); d=json.load(r); break
        except Exception as e:
            d=None; time.sleep(3+a*4)
    cache[u]=d; time.sleep(1.0)
    if len(cache)%10==0: json.dump(cache,open(CACHE,'w'))
    return d
def isbn13ok(s):
    return len(s)==13 and s.isdigit() and sum(int(c)*(1 if i%2==0 else 3) for i,c in enumerate(s))%10==0
cands=[]
for ln in open('candidates2_clean.txt'):
    ln=ln.strip()
    if not ln or ln.startswith('#'): continue
    pd=ln.startswith('*'); ln=ln.lstrip('*')
    p=[x.strip() for x in ln.split('|')]
    if len(p)<5 or DROP.search(p[0]): continue
    p[0]=p[0].rstrip('?').strip(); p[1]=p[1].rstrip('?').strip()
    cands.append(dict(title=p[0],author=p[1],dept=p[2],trad=p[3],level=p[4],pd=pd))
out=[];miss=[]
def y_of(e):
    ys=e.get('publish_year') or []
    return min([y for y in ys if y>=1450],default=None) if ys else None
for c in cands:
    tn=norm(c['title']); an=norm(c['author']); last=an[-1] if an else ''
    q=urllib.parse.urlencode({'title':c['title'],'author':c['author'],'limit':8,'lang':'en','fields':'key,title,author_name,first_publish_year,editions,editions.key,editions.title,editions.isbn,editions.publisher,editions.publish_year,editions.language'})
    d=get('https://openlibrary.org/search.json?'+q)
    best=None; opts=[]
    for doc in (d or {}).get('docs',[]):
        dt=norm(doc.get('title','')); auth=[norm(a) for a in doc.get('author_name',[])]
        if not any(last in a for a in auth): continue
        if not (dt==tn or dt[:len(tn)]==tn or (tn[:len(dt)]==dt and len(dt)>=2)): continue
        for e in doc.get('editions',{}).get('docs',[]):
            i13=[x for x in e.get('isbn',[]) if isbn13ok(x)]
            pub=(e.get('publisher') or [None])[0]; yr=y_of(e)
            langs=e.get('language') or []
            if not i13 or not pub or not yr: continue
            if langs and 'eng' not in langs: continue
            et=norm(e.get('title',''))
            if not (et[:len(tn)]==tn or tn[:len(et)]==et): continue
            if re.search(r'large print|study guide|workbook|summary|abridged|selections|journal|calendar|coloring|boxed',e.get('title',''),re.I): continue
            opts.append((doc,e,i13[0],pub,yr))
        if opts: best=doc; break
    if not opts: miss.append((c['title'],c['author'],'no work/edition match with ISBN-13+publisher+year')); continue
    # fetch full edition records for the first few options to get physical format; prefer paperback/hardcover, recent
    scored=[]
    for doc,e,i13,pub,yr in opts[:4]:
        ed=get('https://openlibrary.org'+e['key']+'.json') or {}
        fmt=(ed.get('physical_format') or '').lower()
        if re.search(r'audio|cd|cassette|ebook|electronic|large print|kit|spiral',fmt): continue
        sc=(2 if re.search(r'paperback|hardcover|hardback|trade',fmt) else 0)+(1 if ed.get('number_of_pages') else 0)+(1 if yr>=1995 else 0)
        scored.append((sc,yr,doc,e,i13,pub,fmt,ed.get('number_of_pages')))
    if not scored: miss.append((c['title'],c['author'],'only audio/ebook/other-format editions found')); continue
    scored.sort(key=lambda x:(-x[0],-x[1])); sc,yr,doc,e,i13,pub,fmt,pages=scored[0]
    out.append(dict(c,work=doc['key'],olTitle=doc['title'],olAuthors=doc.get('author_name'),firstYear=doc.get('first_publish_year'),edition=e['key'],isbn13=i13,publisher=pub,year=yr,format=('hardcover' if re.search('hardcover|hardback',fmt) else 'paperback'),formatStated=bool(fmt),pages=pages))
json.dump(cache,open(CACHE,'w'))
json.dump(dict(verified=out,miss=miss),open('ol_results2.json','w'),indent=1)
print('candidates',len(cands),'matched',len(out),'missed',len(miss))
