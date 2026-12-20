from pathlib import Path
import argparse, hashlib, html, json, re, shutil, struct
cli=argparse.ArgumentParser()
cli.add_argument("output", type=Path)
cli.add_argument("--hospital-wing", type=Path, help="audited private static virtual-hospital build")
cli.add_argument("--archive-drafts", type=Path, help="owner-private validated pending archive draft JSON, never committed")
args=cli.parse_args()
wing=args.hospital_wing.resolve() if args.hospital_wing else None
src=Path(__file__).resolve().parents[1]
assets=Path(__file__).resolve().parent/'mobile-preview'
dist=args.output.resolve()
assert dist != src and dist != assets, "Use a separate output directory."
dist.mkdir(parents=True,exist_ok=True)
assert not any(dist.iterdir()), "Use an empty output directory."
def load_audited_wing(root):
    """Import only owner-authorized, reviewed static files; never unpack or execute ZIP code."""
    def read(name, limit):
        f=root/name
        if f.resolve()!=f or not f.is_file() or f.stat().st_size>limit:
            raise ValueError("Missing, oversized or linked hospital file: "+name)
        return f.read_bytes()

    files={name:read(name, limit) for name,limit in {
        'index.html':30000, 'style.css':100000, 'app.js':1600000,
        'assets/manifest.json':90000, 'assets/THREE-LICENSE.txt':10000,
    }.items()}
    content=files['index.html'].decode('utf-8')
    if not re.search(r'Content-Security-Policy',content,re.I) or 'frame-ancestors' in content.lower():
        raise ValueError('Require the reviewed hospital HTML with in-document CSP.')
    if b'MIT License' not in files['assets/THREE-LICENSE.txt']:
        raise ValueError('Missing Three.js attribution')
    entities=json.loads(files['assets/manifest.json'])['assets']
    if not 1<=len(entities)<=60:
        raise ValueError('Unexpected hospital asset catalog size')
    for a in entities:
        id=a['id']
        if not re.fullmatch(r'[a-z0-9-]{1,48}',id) or a['file']!=f'models/{id}.glb':
            raise ValueError('Unexpected hospital asset path')
        name='assets/'+a['file']
        payload=read(name,1800000)
        if name in files or len(payload)!=a['sizeBytes'] or hashlib.sha256(payload).hexdigest()!=a['sha256']:
            raise ValueError('Duplicate or changed hospital asset: '+id)
        magic,version,count,meta_len,chunk=struct.unpack_from('<4sIIII',payload)
        if magic!=b'glTF' or version!=2 or count!=len(payload) or chunk!=0x4e4f534a or meta_len>150000:
            raise ValueError('Unexpected hospital GLB header: '+id)
        gltf=json.loads(payload[20:20+meta_len])
        if gltf.get('extensionsRequired') or any('uri' in item for k in ('images','buffers') for item in gltf.get(k,[])):
            raise ValueError('Unapproved glTF dependency: '+id)
        files[name]=payload
    return files

wing_files=load_audited_wing(wing) if wing else {}
def render_private_drafts(path):
    if not path.is_file() or path.stat().st_size>400_000:
        raise ValueError("Missing or oversized pending-draft file.")
    pack=json.loads(path.read_text(encoding="utf-8"))
    if pack.get('schema')!='biomedapp-private-scientific-archive-review-v1' or pack.get('review',{}).get('automaticPublish') is not False:
        raise ValueError("Require pending-review-only archive schema.")
    outlines=[]; ids=set(); titles=set()
    for branch,record in pack.get('branches',{}).items():
        name=record.get('nameAr')
        if not re.fullmatch(r'[a-z]{2,36}',branch) or not isinstance(name,str) or not 1<=len(name)<=80:
            raise ValueError("Invalid branch header.")
        entries=[]
        for item in record.get('records',[]):
            id=item.get('id','');title=item.get('titleAr','');body=item.get('summaryAr','')
            if (item.get('workflowStatus')!='pending_review' or item.get('automaticPublish') is not False or
                item.get('mode')!='synthetic_educational_only' or item.get('branchKey')!=branch or not re.fullmatch(r'pending-v24-archive-[a-z]+-[0-9]{2}',id)
                or not isinstance(title,str) or not isinstance(body,str) or not 1<=len(title)<=130 or not 1<=len(body)<=650
                or id in ids or title in titles):
                raise ValueError("Duplicate or invalid private draft.")
            ids.add(id);titles.add(title)
            entries.append('<li><h3>'+html.escape(title)+'</h3><p>'+html.escape(body)+'</p></li>')
        if len(entries)!=10: raise ValueError("Expected ten drafts per branch.")
        outlines.append('<section><details><summary>'+html.escape(name)+' · ١٠ مسودات</summary><ol>'+''.join(entries)+'</ol></details></section>')
    if len(outlines)!=14 or len(ids)!=140: raise ValueError("Expected fourteen archive branches and 140 drafts.")
    return '''<!DOCTYPE html><html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'self';base-uri 'none';form-action 'none'">
<link rel="stylesheet" href="./preview-records.css"><title>مسودات أقسام الطب الحياتي | BIOMEDAPP</title></head>
<body><header><strong>BIOMEDAPP</strong><a href="./index.html#area=biomedical-sections">العودة إلى أقسام الطب الحياتي</a></header><main>
<h1>مسودات أقسام الطب الحياتي</h1><p class="notice">١٤٠ مسودة عربية، عشر لكل فرع. هذه نسخة مراجعة خاصة، لا تدخل الفهرس المنشور ولا تُزامن مع القاعدة. المراجعة العلمية وتوثيق المصادر ما زالا مطلوبين.</p>'''+''.join(outlines)+'</main></body></html>'

draft_page=render_private_drafts(args.archive_drafts) if args.archive_drafts else None
allow='assets/biomed-drawer-banner.png assets/biomed-hero.svg assets/hospital-kit/operating-lamp.glb assets/hospital-kit/microscope.glb assets/hospital-kit/dialysis-machine.glb vendor/three/loaders/GLTFLoader.js vendor/three/utils/BufferGeometryUtils.js index.html science-preview.html lab3d.html hospital3d.html signal-transients-lab.html sampling-twins-lab.html quantizer-range-lab.html sensor-calibration-lab.html common-mode-noise-lab.html prosthetics-factory.html prosthetics-joint-lab.html prosthetics-load-balance-lab.html prosthetics-fixture-check.html project-evidence-lab.html workshop-equipment-intake.html project-policies.html photo-credits.html style.css responsive.css data.json seed.json icon-32.png icon-64.png icon-192.png icon-512.png vendor/three/three.module.min.js vendor/three/LICENSE.txt'.split()
allow += ['assets/research/moving-average.pdf','assets/research/repeat-measurement.pdf']
allow += sorted(str(p.relative_to(src)) for pat in ['js/*.js','css/*.css','assets/devices/device-*.svg','assets/sections/*.svg','assets/photos/*.webp'] for p in src.glob(pat))
config=(src/'js/config.js').read_text(encoding='utf-8')
vals={name:re.search(r'^const '+name+r'\s*=\s*["\']([^"\']+)["\'];?\s*$',config,re.M)[1] for name in ('SUPABASE_URL','SUPABASE_ANON_KEY','OWNER_EMAIL')}
base="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'"
for f in allow:
    path=(src/f)
    dst=(dist/f)
    dst.parent.mkdir(parents=True,exist_ok=True)
    if f in ('assets/research/moving-average.pdf','assets/research/repeat-measurement.pdf'):
        value=path.read_bytes()
        assert value.startswith(b'%PDF-') and len(value)<200_000
        dst.write_bytes(value)
        continue
    if path.suffix not in ['.js','.html','.css','.json']:
        shutil.copyfile(path,dst)
        continue
    txt=path.read_text(encoding='utf-8')
    for x in vals.values():
        txt=re.sub(re.escape(x),'',txt,flags=re.I)
    host=vals['SUPABASE_URL'].split('://')[1].rstrip('/')
    txt=re.sub(re.escape(host),'',txt,flags=re.I)
    if f=='index.html':
        txt,n=re.subn(r'<script\b[^>]*src=["\']https://cdn\.jsdelivr\.net/npm/@supabase/supabase-js@2["\'][^>]*></script>', '',txt,flags=re.I)
        assert n==1
        notice='<nav dir="rtl" aria-label="المعاينة الخاصة" style="background:#10243a;color:white;padding:12px;text-align:center;font:16px system-ui"><strong>معاينة خاصة</strong> · <a style="color:#b4ffff" href="./preview-account.html">فحص حساب الاختبار</a> · <a style="color:#b4ffff" href="./preview-records.html">الإيداع والإقرارات</a> · بيانات وهمية فقط.</nav>'
        if wing_files:
            notice=notice.replace(' · بيانات وهمية فقط.', ' · <a style="color:#b4ffff" href="./virtual-hospital/index.html">المستشفى المطوّر</a> · بيانات وهمية فقط.')
        if draft_page:
            notice=notice.replace(' · بيانات وهمية فقط.', ' · <a style="color:#b4ffff" href="./preview-archive-drafts.html">مسودات الأقسام</a> · بيانات وهمية فقط.')
        txt,n=re.subn(r'<body\b[^>]*>',lambda m:m[0]+notice,txt,count=1,flags=re.I)
        if wing_files:
            txt,n_wing=re.subn(r'<html\b', '<html data-private-hospital-wing="ready"', txt,count=1,flags=re.I)
            assert n_wing==1
        assert n==1
    if f=='workshop-equipment-intake.html' and wing_files:
        anchor='href="./hospital3d.html#workshop" data-private-workshop-return'
        assert txt.count(anchor)==1
        txt=txt.replace(anchor,'href="./virtual-hospital/index.html?room=engineering" data-private-workshop-return')
    if f=='js/app.js':
        txt,n=re.subn(r'await navigator\.serviceWorker\.register\("\./sw\.js"\);','return; // Managed owner-private preview does not install a service worker.',txt)
        assert n==1
    if f.endswith('.html'):
        txt,n=re.subn(r'<head(?:\s[^>]*)?>',lambda m:m[0]+'\n<meta http-equiv="Content-Security-Policy" content="'+html.escape(base,quote=True)+'">\n<meta name="robots" content="noindex, nofollow">\n<meta name="referrer" content="no-referrer">',txt,count=1,flags=re.I)
        assert n==1
    assert host not in txt
    assert not re.search(r'sb_secret_[A-Za-z\d_-]+',txt)
    dst.write_text(txt,encoding='utf-8')
assert not (dist/'sw.js').exists()
assert 'const SUPABASE_URL = "";' in (dist/'js/config.js').read_text()
assert 'const SUPABASE_ANON_KEY = "";' in (dist/'js/config.js').read_text()
assert 'const OWNER_EMAIL = "";' in (dist/'js/config.js').read_text()
for part in ('preview-account.html','js/preview-account.js','preview-records.html','preview-records.css','js/preview-records.js','preview-attachment.html','js/preview-attachment.js','preview-academic.html','js/preview-academic.js','js/participation-pdf.js','_headers'):
    shutil.copyfile(assets/part,dist/part)
participation_fonts=('noto-kufi-arabic-arabic.woff2','noto-kufi-arabic-latin.woff2','noto-naskh-arabic-arabic.woff2','notokufiarabic-OFL.txt','notonaskharabic-OFL.txt')
fontdir=Path('assets/fonts/participation')
(dist/fontdir).mkdir(parents=True,exist_ok=True)
for filename in participation_fonts:
    shutil.copyfile(assets/fontdir/filename,dist/fontdir/filename)
if draft_page:
    (dist/'preview-archive-drafts.html').write_text(draft_page,encoding='utf-8')
    with (dist/'_headers').open('a',encoding='utf-8') as f:
        f.write('/preview-archive-drafts.html\n  Cache-Control: private, no-store\n')
for name,data in wing_files.items():
    final=dist/'virtual-hospital'/name
    final.parent.mkdir(parents=True,exist_ok=True)
    final.write_bytes(data)
print(f'Prepared {len(allow)+11+len(participation_fonts)+len(wing_files)+int(bool(draft_page))} allowlisted static files; no original service endpoint, key, or automatic worker.')
