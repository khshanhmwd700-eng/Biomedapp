import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as api:
    with api.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox']) as browser:
        for width in (390,1200):
            page=browser.new_page(viewport={'width':width,'height':940},offline=True,has_touch=True)
            errors=[]; requests=[]
            page.on('pageerror',lambda event: errors.append(str(event)))
            page.on('request',lambda event: requests.append(event.url))
            page.goto((root/'workshop-equipment-intake.html').as_uri())
            submit=page.locator('[type=submit]')
            submit.press('Enter')
            assert page.locator('#match').evaluate('(el)=>el===document.activeElement')
            assert page.locator('#asset-id').inner_text()=='TRN-017' and page.locator('#ticket-id').inner_text()=='TRN-071'
            assert page.locator('#scratch').is_visible()
            def pick(match,note,location):
                page.locator('#match').select_option(match)
                page.locator('#note').select_option(note)
                page.locator('#location').select_option(location)
            pick('yes','works','shelf')
            submit.tap()
            assert 'ما تغيّر مكان' in page.locator('#summary').inner_text()
            assert page.locator('#details li.flag').count()==3
            page.locator('#match').press('End')
            assert page.locator('#match').input_value()=='no'
            page.locator('#note').select_option('mark')
            page.locator('#location').select_option('hold')
            submit.press('Enter')
            assert 'الانتظار الافتراضية' in page.locator('#summary').inner_text()
            assert page.locator('#details li.flag').count()==0
            page.locator('#case-b').tap()
            assert page.locator('#asset-id').inner_text()==page.locator('#ticket-id').inner_text()=='TRN-024'
            assert not page.locator('#scratch').is_visible()
            for key in ('match','note','location'):
                assert page.locator('#'+key).input_value()==''
            pick('yes','clear','shelf');submit.tap()
            assert 'رف التوثيق الافتراضي' in page.locator('#summary').inner_text()
            assert 'مو تصريح تشغيل' in page.locator('#details').inner_text()
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            if os.environ.get('WORKSHOP_CAPTURE_DIR'):
                capture=Path(os.environ['WORKSHOP_CAPTURE_DIR'])
                capture.mkdir(parents=True,exist_ok=True)
                page.screenshot(path=str(capture/f'workshop-intake-{width}.png'),full_page=True)
            page.locator('[type=reset]').tap()
            assert not page.locator('#details').is_visible()
            assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')
            assert errors==[],errors
            assert not any(url.startswith(('http:','https:')) for url in requests),requests
            print(f'PASS {width}: offline entry, keyboard and touch, missing focus, no movement on wrong decision, mismatch and match destinations, reset, no overflow/network/storage/errors',flush=True)
            page.close()
