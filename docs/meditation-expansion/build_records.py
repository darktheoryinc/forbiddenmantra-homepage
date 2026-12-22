import json,re,unicodedata,sys
TODAY='2026-12-22'
LIB='/tmp/claude-0/s/lib/'
import subprocess
W=json.loads(subprocess.check_output(['git','-C',LIB,'show','HEAD:data/catalogue.json']))['works']  # baseline catalogue (before this expansion)
def norm(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
    s=re.sub(r"['’]s\b",'s',s); s=re.sub(r'^(the|a|an)\s+','',s.strip())
    return ' '.join(re.sub(r'[^a-z0-9 ]',' ',s).split())
exist={}
exist_isbn=set()
for w in W:
    for a in w['authors'][:1]: pass
    exist.setdefault(norm(w['title']),[]).append(w)
    for e in w['editions']:
        if e.get('isbn13'): exist_isbn.add(e['isbn13'])
def lastname(a):
    t=norm(a).split(); return t[-1] if t else ''
def already(title,author,isbn):
    if isbn and isbn in exist_isbn: return 'ISBN already in catalogue'
    for w in exist.get(norm(title),[]):
        al=' '.join(norm(x) for x in w['authors'])
        if lastname(author) in al: return 'title and author already in catalogue: '+w['slug']
    # title with subtitle variants
    t=norm(title)
    for k,ws in exist.items():
        if k.startswith(t+' ') or t.startswith(k+' ') and len(k)>12:
            for w in ws:
                if lastname(author) in ' '.join(norm(x) for x in w['authors']): return 'same title (variant) and author already in catalogue: '+w['slug']
    return None
res=json.load(open('ol_results.json'))
r2=json.load(open('ol_results2.json')); res['verified']+=r2['verified']; res['miss']+=r2['miss']
DROPT={'walking meditation','mindfulness based stress reduction','mindfulness and acceptance','the pocket rumi','meditation','kundalini yoga','the infinite way','sadhana','presence','in an eastern rose garden','the sufi message of hazrat inayat khan','spiritual liberty','meditation and its methods','mindfulness','self compassion','fierce self compassion','i heard god laughing','mind in comfort and ease','silence','the art of meditation'}
def tkey(t): return norm(t)
exist_authors={}
for w in W:
    for a in w['authors']: exist_authors.setdefault(norm(a),a)
REVIEW_DROP={'work sex money','introducing spirituality into counseling and therapy','mastery through accomplishment','the unity of religious ideals','yoga and psychotherapy','scientific healing affirmations','emotional wisdom','everyday tao','scholar warrior','karma yoga and bhakti yoga','dont worry be grumpy','heartwood of the bodhi tree','seeing god','endless light','the light beyond','a monk in the world','zen buddhism and its relation to art','the mindful therapist','the way of a pilgrim and the pilgrim continues his way','the souls journey into god','the spiritual exercises','love poems from god','the subject tonight is love','rumi the big red book','the pocket rumi','the mindfulness solution'}
REVIEW_DROP={norm(x) for x in REVIEW_DROP}; DROPT={norm(x) for x in DROPT}
def clean_author(a):
    a=a.strip().rstrip('.').strip()
    if ',' in a and a.count(',')==1:
        l,f=[x.strip() for x in a.split(',')]
        if f and f[0].isupper() and len(f.split())<=3 and not re.search(r'jr|sr|ii|iii|\d',f,re.I): a=f+' '+l
    return a
def pick_author(v):
    c=v['author']; n=norm(c)
    if n in exist_authors: return exist_authors[n]
    for a in [clean_author(x) for x in (v.get('olAuthors') or [])]:
        if norm(a)==n or (lastname(a)==lastname(c) and set(norm(c).split())<=set(norm(a).split())): return a
    return clean_author(c)
works=[];dups=[]
NOTICE='Independent listing. Forbidden Mantra Press is not affiliated with, authorized by or endorsed by the author, the publisher or the rights holders of this book.'
seen=set()
for v in res['verified']:
    if tkey(v['title']) in REVIEW_DROP: dups.append((v['title'],v['author'],'dropped in review: not a meditation book, duplicate, or ambiguous')); continue
    if tkey(v['title']) in DROPT or tkey(v['olTitle'])!=tkey(v['title']) and not norm(v['olTitle']).startswith(norm(v['title'])): dups.append((v['title'],v['author'],'dropped in review: OL match is a different or ambiguous book')); continue
    if re.search(r'\bvol(ume)?\b|card deck|dvd|cd-rom',v['olTitle'],re.I): dups.append((v['title'],v['author'],'dropped in review: set volume or media bundle')); continue
    v['author']=pick_author(v)
    why=already(v['title'],v['author'],v['isbn13'])
    key=norm(v['title'])+'|'+lastname(v['author'])
    if key in seen: why='duplicate candidate in this batch'
    if why: dups.append((v['title'],v['author'],why)); continue
    seen.add(key)
    subj=['meditation']+([v['dept']] if v['dept']!='meditation' else [])
    ed=dict(language='en',format=v['format'],publisher=v['publisher'],year=v['year'],isbn13=v['isbn13'])
    if not v.get('formatStated'): ed['note']='Binding not stated by the source record.'
    olurl='https://openlibrary.org'+v['edition']
    works.append(dict(title=v['title'],subtitle='',authors=[v['author']],subjects=subj,tradition=[v['trad']],level=v['level'],description=None,status='verified',press=None,claims=[],
        thirdPartyNotice=NOTICE,
        editions=[dict(ed,sources=[dict(label='Open Library edition record',url=olurl,accessed=TODAY,supports='ISBN-13, title, author, publisher, year, format, language')])],
        provenance=dict(tier='open-library-catalogue',method='Open Library edition record checked live on '+TODAY+' (title, first author, ISBN-13 checksum, publisher, year, language); title chosen by editorial curation for the Meditation collection',workKey=v['work']),
        sources=[dict(label='Open Library record',url=olurl,accessed=TODAY,supports='title, author, ISBN-13')]))
# public-domain works with a free full text
pd=json.load(open('pd_results.json')) if len(sys.argv)>1 and sys.argv[1]=='pd' else []
pdw=[];pddups=[]
for p in pd:
    if p['id'] in (43273,): pddups.append((p['title'],p['author'],'dropped in review: art essay, not a meditation text')); continue
    why=already(p['title'],p['author'],None)
    if why: pddups.append((p['title'],p['author'],why)); continue
    gurl=f"https://www.gutenberg.org/ebooks/{p['id']}"
    srcs=[dict(label='Project Gutenberg ebook page',url=gurl,accessed=TODAY,supports='title, author, translator or editor, full text, public-domain status in the United States'),
          dict(label='Open Library work record',url=p['olurl'],accessed=TODAY,supports='title, author')]
    note='Free full text from Project Gutenberg. Public domain in the United States according to Project Gutenberg; copyright rules differ in other countries, so check yours.'+((' '+p['note']) if p['note'] else '')
    pdw.append(dict(title=p['title'],subtitle='',authors=[p['author']],subjects=['meditation',p['dept']],tradition=p['trad'],level=p['level'],description=None,status='verified',press=None,claims=[],
        thirdPartyNotice='Free public-domain text hosted by Project Gutenberg. Forbidden Mantra Press is not affiliated with Project Gutenberg.',
        editions=[dict(language='en',format='ebook',publisher='Project Gutenberg',year=int(p['pgIssued'][:4]),note=note,
            retailers=[dict(retailer='Read free: Project Gutenberg',url=gurl,checkedOn=TODAY)],sources=srcs)],
        provenance=dict(tier='web-corroborated',method='Project Gutenberg catalogue record plus Open Library work record, both read on '+TODAY),
        sources=srcs))
doc=dict(generatedFrom='Meditation collection expansion 2026-12-22: editorial candidate list verified against live Open Library edition records; public-domain full texts matched to the Project Gutenberg catalogue',checkedOn=TODAY,works=works+pdw)
json.dump(doc,open('meditation-verified.json','w'),indent=1,ensure_ascii=False)
print('copyrighted/in-print entries',len(works),'| public-domain full texts',len(pdw),'| already in catalogue',len(dups)+len(pddups),'| not matched in Open Library',len(res['miss']))
json.dump(dict(already=dups+pddups,miss=res['miss']),open('build_report.json','w'),indent=1,ensure_ascii=False)
