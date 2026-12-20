from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import functools
import os

base=Path(os.environ.get("BIOMEDAPP_ROOT", str(Path(__file__).resolve().parents[1]))).resolve()
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(SimpleHTTPRequestHandler,directory=base))
Thread(target=server.serve_forever,daemon=True).start()
local='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as p:
    with p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']) as browser:
        for width in (390,1200):
            page=browser.new_page(viewport={'width':width,'height':900},reduced_motion='reduce')
            errors=[]
            page.on('pageerror',lambda err:errors.append(str(err)))
            page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(local+'/') else route.abort())
            page.goto(local+'/prosthetics-factory.html',wait_until='load')
            stage=page.locator('#pw-stage')
            canvas=stage.locator('canvas')
            page.locator('#pw-explode:enabled').wait_for()
            stage.scroll_into_view_if_needed(); page.wait_for_timeout(1000)
            assert canvas.evaluate('(c) => !!c.getContext("webgl2")')
            assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
            assert page.locator('.station-card').count() >= 4
            def shot(name):
                page.wait_for_timeout(450)
                capture=os.environ.get('BENCH_CAPTURE_DIR')
                image=stage.screenshot(path=str(Path(capture)/f'bench-{width}-{name}.png') if capture else None, timeout=15000)
                assert len(image)>16000,(name,len(image))
                return image
            original=shot('assembled')
            page.locator('#pw-explode').click()
            assert page.locator('#pw-explode').get_attribute('aria-pressed')=='true'
            assert page.locator('#pw-motion').is_disabled()
            split=shot('parts'); assert split!=original
            page.locator('#pw-build').click()
            assert page.locator('#pw-motion').is_enabled()
            page.locator('#pw-motion').click()
            assert page.locator('#pw-motion').get_attribute('aria-pressed')=='true'
            angle=shot('motion'); assert angle!=original
            page.locator('#pw-motion').click()
            page.locator('#pw-rotate').click()
            turned=shot('rotated'); assert turned!=original
            page.locator('#pw-reset').click()
            assert shot('reset')==original
            box=canvas.bounding_box()
            page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
            page.mouse.down()
            page.mouse.move(box['x']+box['width']/2+65,box['y']+box['height']/2+15)
            page.mouse.up()
            assert shot('dragged')!=original
            assert errors==[],errors
            print(f'PASS {width}px real WebGL, assembly states, physical movement, orbit controls, screenshots, legacy stations, no JS errors')
            page.close()
server.shutdown()
