from pathlib import Path
import html, re, shutil, sys
if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 tools/build-private-mobile-preview.py <fresh-output-directory>")
src=Path(__file__).resolve().parents[1]
assets=Path(__file__).resolve().parent/'mobile-preview'
dist=Path(sys.argv[1]).resolve()
assert dist != src and dist != assets, "Use a separate output directory."
dist.mkdir(parents=True,exist_ok=True)
assert not any(dist.iterdir()), "Use an empty output directory."
allow='assets/biomed-hero.svg assets/hospital-kit/operating-lamp.glb assets/hospital-kit/microscope.glb assets/hospital-kit/dialysis-machine.glb vendor/three/loaders/GLTFLoader.js vendor/three/utils/BufferGeometryUtils.js index.html science-preview.html lab3d.html hospital3d.html signal-transients-lab.html sampling-twins-lab.html quantizer-range-lab.html sensor-calibration-lab.html prosthetics-factory.html prosthetics-joint-lab.html prosthetics-load-balance-lab.html project-evidence-lab.html project-policies.html style.css responsive.css data.json seed.json icon-32.png icon-64.png icon-192.png icon-512.png vendor/three/three.module.min.js vendor/three/LICENSE.txt'.split()
allow += sorted(str(p.relative_to(src)) for pat in ['js/*.js','css/*.css'] for p in src.glob(pat))
config=(src/'js/config.js').read_text(encoding='utf-8')
vals={name:re.search(r'^const '+name+r'\s*=\s*["\']([^"\']+)["\'];?\s*$',config,re.M)[1] for name in ('SUPABASE_URL','SUPABASE_ANON_KEY','OWNER_EMAIL')}
base="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'"
for f in allow:
    path=(src/f)
    dst=(dist/f)
    dst.parent.mkdir(parents=True,exist_ok=True)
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
        txt,n=re.subn(r'<body\b[^>]*>',lambda m:m[0]+notice,txt,count=1,flags=re.I)
        assert n==1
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
for part in ('preview-account.html','js/preview-account.js','preview-records.html','preview-records.css','js/preview-records.js','preview-attachment.html','js/preview-attachment.js','_headers'):
    shutil.copyfile(assets/part,dist/part)
print(f'Prepared {len(allow)+8} allowlisted static files; no original service endpoint, key, or automatic worker.')
