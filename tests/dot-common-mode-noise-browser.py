import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as api:
    with api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox']) as browser:
        for width in (390,1200):
            page=browser.new_page(viewport={'width':width,'height':940},offline=True,has_touch=True)
            errors=[];requests=[]
            page.on('pageerror',lambda event:errors.append(str(event)))
            page.on('request',lambda event:requests.append(event.url))
            page.goto((root/'common-mode-noise-lab.html').as_uri())
            noise=page.locator('#noise'); mismatch=page.locator('#mismatch')
            ideal=page.locator('#outputs path').last.get_attribute('d')
            assert page.locator('#outputs path').first.get_attribute('d')==ideal
            assert page.locator('#inputs path').first.get_attribute('d')!=page.locator('#inputs path').last.get_attribute('d')
            mismatch.press('End')
            assert page.locator('#common').inner_text()=='0.80'
            assert page.locator('#residue').inner_text()=='0.32' and page.locator('#useful').inner_text()=='80.0%'
            assert page.locator('#outputs path').first.get_attribute('d')!=ideal
            page.locator('#predict').press('Enter')
            assert 'ظهر أثر كافٍ' in page.locator('#feedback').inner_text()
            mismatch.press('Home')
            page.locator('#predict').tap()
            assert 'اكتمل التمرين' in page.locator('#feedback').inner_text()
            assert page.locator('#residue').inner_text()=='0.00' and page.locator('#useful').inner_text()=='100.0%'
            assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
            page.screenshot(path=str(root/f'common-mode-{width}.png'),full_page=True)
            mismatch.scroll_into_view_if_needed();rect=mismatch.bounding_box()
            page.touchscreen.tap(rect['x']+rect['width']*.5,rect['y']+rect['height']*.5)
            assert 18 <= int(mismatch.input_value()) <= 22
            page.locator('#pure').tap()
            assert noise.input_value()=='0' and page.locator('#residue').inner_text()=='0.00'
            assert page.locator('#outputs path').first.get_attribute('d')!=ideal
            page.locator('#predict').tap()
            assert 'التشويش أصلاً متوقف' in page.locator('#feedback').inner_text()
            page.locator('#reset').tap()
            assert noise.input_value()=='80' and mismatch.input_value()=='0'
            assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')
            assert errors==[],errors
            assert not any(u.startswith(('http:','https:')) for u in requests),requests
            print(f'PASS {width}: offline live graphs, balanced cancellation, shifted residue 0.32, touch+keyboard, challenge and reset, no network/storage/errors',flush=True)
            page.close()
