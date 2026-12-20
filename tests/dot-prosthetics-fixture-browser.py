from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as api:
 with api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox']) as browser:
  for width in (390,1200):
   page=browser.new_page(viewport={'width':width,'height':940},offline=True,has_touch=True,reduced_motion='reduce')
   errors=[]; requests=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.on('request',lambda r:requests.append(r.url))
   page.goto((root/'prosthetics-fixture-check.html').as_uri())
   mesh=page.locator('#mesh')
   start=mesh.inner_html()
   assert mesh.locator('polygon').count()>80
   page.locator('#run').press('Enter')
   assert page.locator('#checks li').count()==3
   assert 'غير متحقق' in page.locator('#checks li').first.inner_text()
   page.locator('#pin').tap()
   assert page.locator('#pin').get_attribute('aria-pressed')=='false'
   assert 'تحتاج' in page.locator('#status').inner_text()
   for key in ['link','pin','cover']:
    page.locator('#'+key).tap()
    assert page.locator('#'+key).get_attribute('aria-pressed')=='true'
   assembled=mesh.inner_html()
   assert start!=assembled
   page.locator('#run').tap()
   assert 'اكتمل التحقق' in page.locator('#status').inner_text()
   assert not any('غير متحقق' in item for item in page.locator('#checks li').all_inner_texts())
   page.locator('#turn').press('Enter')
   assert assembled!=mesh.inner_html()
   page.locator('#home').tap()
   assert assembled==mesh.inner_html()
   page.locator('#fixture').scroll_into_view_if_needed()
   rect=page.locator('#fixture').bounding_box()
   page.mouse.move(rect['x']+40,rect['y']+50);page.mouse.down();page.mouse.move(rect['x']+100,rect['y']+50);page.mouse.up()
   assert mesh.inner_html()!=assembled
   page.locator('#home').press('Enter')
   page.screenshot(path=str(root/f'fixture-{width}.png'),full_page=True)
   page.locator('#link').tap()
   assert 'الخارجية' in page.locator('#status').inner_text()
   assert page.locator('#link').get_attribute('aria-pressed')=='true'
   for key in ['cover','pin','link']:
    page.locator('#'+key).tap()
    assert page.locator('#'+key).get_attribute('aria-pressed')=='false'
   page.locator('#reset').tap()
   assert start==mesh.inner_html()
   assert page.evaluate('document.documentElement.scrollWidth===innerWidth && localStorage.length===0')
   assert errors==[],errors
   assert not any(u.startswith(('http:','https:')) for u in requests),requests
   print(f'PASS {width}: projective mesh, dependency, failing/passing tests, rotate/drag, removal, touch and keyboard, offline/no persistence/errors',flush=True)
   page.close()
