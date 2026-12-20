"""Generate guarded local photo metadata and readable attribution, never fetch images."""
import argparse
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

parser=argparse.ArgumentParser()
parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
args=parser.parse_args()
root=args.root
records=json.loads((root/'assets/photos/manifest.json').read_text(encoding='utf-8'))
if records.get('schema')!='biomedapp-photo-credits-v1':
    raise ValueError('Unknown photo inventory')
photos={}
names=set()
for record in records['photos']:
    k=record['key']
    if not re.fullmatch(r'(?:device-(?:0[1-9]|1[0-9]|2[0-9])|section-[a-z][a-z-]{1,40})',k) or k in photos:
        raise ValueError('Invalid or duplicate photo key')
    source=urlsplit(record['source'])
    license=urlsplit(record['license_url'])
    commons=(source.scheme,source.netloc)==('https','commons.wikimedia.org') and re.match(r'/wiki/File(?::|%3[Aa])',source.path)
    reviewed_publisher=record['source'] in {
        'https://doi.org/10.1088/1757-899X/1254/1/012033',  # IOP photo from Figure 5 right, CC BY 3.0
    }
    is_nist=(record['source']=='https://doi.org/10.6028/NBS.TN.1215' and record['license_url']=='https://www.nist.gov/copyrights-disclaimers')
    if not (commons or reviewed_publisher or is_nist):
        raise ValueError('Source must be the verified original licensed asset or paper')
    is_cc=license.scheme=='https' and license.netloc=='creativecommons.org' and re.fullmatch(r'/(?:licenses/(?:by|by-sa)/(?:1\.0|2\.0|2\.5|3\.0|4\.0)(?:/[a-z]{2})?|publicdomain/(?:zero|mark)/1\.0)/?',license.path)
    if not (is_cc or is_nist or record['license_url']=='https://commons.wikimedia.org/wiki/Template:PD-self'):
        raise ValueError('Unsupported redistribution license')
    path=root/'assets/photos'/f'{k}.webp'
    data=path.read_bytes()
    if len(data)>140_000 or data[:4]!=b'RIFF' or data[8:12]!=b'WEBP':
        raise ValueError('Invalid optimized image: '+k)
    for key in ('author','license','title','changes','caption'):
        if not isinstance(record[key],str) or not 1<=len(record[key])<=300:
            raise ValueError('Invalid caption/attribution: '+k)
    names.add(path.name)
    photos[k]={'url':'./assets/photos/'+path.name,'creditId':k,**{x:record[x] for x in ('author','license','source','license_url','title','changes','caption')}}
if names!={p.name for p in (root/'assets/photos').glob('*.webp')}:
    raise ValueError('Unexpected uncredited local file')
devices={str(int(key.removeprefix('device-'))):v for key,v in photos.items() if key.startswith('device-')}
sections={key.removeprefix('section-'):v for key,v in photos.items() if key.startswith('section-')}
for slug,ref in records.get('section_aliases',{}).items():
    if ref not in photos or slug in sections or not re.fullmatch(r'[a-z][a-z-]{1,40}',slug): raise ValueError('Missing or invalid section alias')
    sections[slug]=photos[ref]
archive={}
for dept,ref in records['archive'].items():
    if ref not in photos or not re.fullmatch(r'[a-z]{2,30}',dept): raise ValueError('Missing or invalid archive link')
    archive[dept]=photos[ref]
(root/'js/catalogue-photos.js').write_text('/* Generated from assets/photos/manifest.json by tools/build-catalogue-photos.py. */\nwindow.BIOMEDAPP_PHOTOS = '+json.dumps({'devices':devices,'sections':sections,'archive':archive},ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
def e(s):return escape(s,quote=True)
def row(key,x):
    return '<section id="'+e(key)+'" class="photoCreditRow"><h2>'+e(x['title'])+'</h2><p>'+e(x['caption'])+'</p><img width="480" height="300" loading="lazy" decoding="async" src="'+e(x['url'])+'" alt="'+e(x['title'])+'"><p>'+e(x['author'])+' · <a rel="license noopener noreferrer" href="'+e(x['license_url'])+'">'+e(x['license'])+'</a> · <a rel="noopener noreferrer" href="'+e(x['source'])+'">ملف الصورة الأصلي</a></p><p>'+e(x['changes'])+'</p></section>'
missing_ids=sorted(set(range(1,30))-{int(k) for k in devices})
missing=records.get('held_devices',{})
gaps=''.join('<li>'+e(str(missing[str(i)]))+'</li>' for i in missing_ids if str(i) in missing)
doc='''<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>مصادر الصور والتراخيص | BIOMEDAPP</title><link rel="stylesheet" href="./style.css"></head><body class="bioPhotoSources"><header><strong>BIOMEDAPP</strong><a href="./index.html#area=medical-devices">العودة إلى موسوعة الأجهزة</a></header><main><h1>مصادر الصور والتراخيص</h1>
<p>هذه صور فوتوغرافية لأجهزة وأماكن موجودة فعلاً، تُعرض مرجعاً تعليمياً. ظهور جهاز أو منشأة لا يعني الشراكة أو الاعتماد، والصورة ليست تعليمات تشغيل أو دليلاً علمياً للشرح.</p><p>الصور التي تعذرت مطابقتها أو توثيق رخصتها لم تُعرض على أنها صور للأجهزة. يبقى الرسم عند وجوده موسوماً بوضوح.</p>'''
doc+=''.join(row(key,x) for key,x in photos.items())
if gaps:doc+='<section><h2>صور لم تُعتمد بعد</h2><ul>'+gaps+'</ul></section>'
(root/'photo-credits.html').write_text(doc+'</main></body></html>\n',encoding='utf-8')
print(f'{len(devices)} device photos, {len(sections)} section photos, {len(archive)} archive references, {len(missing_ids)} device gaps')
