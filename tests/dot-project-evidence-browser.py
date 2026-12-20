import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as api:
    with api.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox']) as browser:
        for width in (390,1200):
            page=browser.new_page(viewport={'width':width,'height':920},offline=True,has_touch=True)
            errors=[]; requests=[]
            page.on('pageerror',lambda event: errors.append(str(event)))
            page.on('request',lambda event: requests.append(event.url))
            page.goto((root/'project-evidence-lab.html').as_uri())
            submit=page.locator('[type="submit"]')
            submit.press('Enter')
            assert 'أول سؤال ناقص' in page.locator('#status').inner_text()
            assert page.locator('#replay input').first.evaluate('(input)=>document.activeElement===input')
            assert not page.locator('#plan').is_visible()
            expected={'replay':'a','isolation':'b','failure':'b','comparison':'none'}
            for field,val in expected.items():
                radio=page.locator(f'[name="{field}"][value="{val}"]')
                if field=='replay':
                    radio.press('Space')
                else:
                    radio.tap()
                assert radio.is_checked()
            submit.tap()
            assert '4 من 4' in page.locator('#status').inner_text()
            assert page.locator('[data-feedback]:visible').count()==4
            assert 'لا يوجد اختبار مشترك' in page.locator('#comparison [data-feedback]').inner_text()
            assert page.locator('#plan-text').is_visible()
            page.locator('#select-plan').tap()
            assert page.locator('#plan-text').evaluate('(node)=>node.selectionEnd-node.selectionStart===node.value.length')
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            page.screenshot(path=str(root/f'project-evidence-{width}.png'),full_page=True)
            page.locator('[name="comparison"][value="a"]').tap()
            assert not page.locator('#plan').is_visible() and page.locator('[data-feedback]:visible').count()==0
            submit.press('Enter')
            assert '3 من 4' in page.locator('#status').inner_text()
            assert 'راجع الدليل' in page.locator('#comparison [data-feedback]').inner_text()
            page.locator('[type=reset]').tap()
            assert page.locator('input:checked').count()==0
            assert not page.locator('#plan').is_visible()
            assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')
            assert errors==[],errors
            assert not any(url.startswith(('http:','https:')) for url in requests),requests
            print(f'PASS {width}: offline entry, keyboard + touch, missing-answer focus, 4/4 and 3/4 feedback, plan selection, reset, no network/storage/errors',flush=True)
            page.close()
