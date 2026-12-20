import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as api:
    with api.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox']) as browser:
        for width in (390,1200):
            page=browser.new_page(viewport={'width':width,'height':940},offline=True)
            errors=[]
            page.on('pageerror',lambda err: errors.append(str(err)))
            page.goto((root/'sensor-calibration-lab.html').as_uri())
            rows=page.locator('tbody tr')
            verify=page.locator('#verify')
            assert rows.count()==2 and verify.is_disabled()
            page.locator('#apply').click()
            assert not verify.is_disabled() and rows.count()==2
            assert page.locator('tr[data-ref="100"] td:last-child').inner_text()=='0.0'
            verify.press('Enter')
            assert rows.count()==5
            assert page.locator('tbody td:last-child').all_inner_texts()==['0.0']*5
            assert '0.0' in page.locator('#feedback').inner_text()
            page.locator('[value="curved"]').check()
            assert rows.count()==2 and verify.is_disabled()
            page.locator('#apply').click()
            verify.click()
            assert page.locator('tbody td:last-child').all_inner_texts()==['0.0','6.6','10.3','6.6','0.0']
            assert '10.3' in page.locator('#feedback').inner_text()
            assert page.locator('#series circle').count()==5 and page.locator('#series path').count()==5
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            page.screenshot(path=str(root/f'calibration-{width}.png'),full_page=True)
            page.locator('#reset').click()
            assert page.locator('[value="linear"]').is_checked() and rows.count()==2 and verify.is_disabled()
            assert errors==[],errors
            print(f'PASS: {width}px; actual offline entry, no initial holdout, linear 0.0, curved 10.3, SVG, keyboard, reset, overflow, browser errors',flush=True)
            page.close()
