import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as api:
    with api.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox']) as browser:
        for width in (390,1200):
            page=browser.new_page(viewport={'width':width,'height':950},offline=True,has_touch=True)
            errors=[]; requests=[]
            page.on('pageerror',lambda event: errors.append(str(event)))
            page.on('request',lambda event: requests.append(event.url))
            page.goto((root/'prosthetics-load-balance-lab.html').as_uri())
            b=page.locator('#setting-b'); a=page.locator('#setting-a')
            def check(expected, option='b'):
                assert page.locator('#'+option+'-right').inner_text()==f'{expected}%'
                assert page.locator('#'+option+'-left').inner_text()==f'{100-expected}%'
                assert page.locator('#'+option+'-total').inner_text()=='100%'
            check(25); check(50,'a')
            b.press('End');check(100)
            b.press('Home');check(0)
            for _ in range(7): b.press('PageUp')
            check(70)
            page.locator('#check').press('Enter')
            assert 'نجحت' in page.locator('#result').inner_text()
            page.locator('#mirror').tap()
            check(30)
            b.scroll_into_view_if_needed()
            box=b.bounding_box()
            page.touchscreen.tap(box['x']+box['width']*.8,box['y']+box['height']/2)
            after=int(b.input_value())
            assert 69 < after < 90,after
            check(after)
            assert page.locator('article svg').count()==2
            assert page.locator('article svg [data-part="mass"]').last.get_attribute('transform') not in ('translate(88 0)','translate(230 0)')
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            page.screenshot(path=str(root/f'load-balance-{width}.png'),full_page=True)
            a.press('Home');check(0,'a')
            page.locator('#check').tap()
            assert 'أعد الإعداد أ' in page.locator('#result').inner_text()
            page.locator('#reset').tap()
            check(25);check(50,'a')
            assert errors==[],errors
            assert not any(u.startswith(('http:','https:')) for u in requests),requests
            print(f'PASS {width}px: actual offline page, keyboard endpoints and goal, native touch range, mirror, reset, 100% invariant, no overflow/errors/outgoing HTTP',flush=True)
            page.close()
