"""Optical rendering and fallback in real Chromium; no actual user data."""
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import os,io
from pathlib import Path
base=os.environ.get('MARGIN_URL','http://127.0.0.1:4179')
screens=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base);page.wait_for_selector('#left .textLayer span')
 shell=page.locator('.glass-shell');page.wait_for_function("document.querySelector('.glass-shell').classList.contains('optics-ready')")
 f=shell.evaluate("(e)=>getComputedStyle(e).backdropFilter")
 assert 'url(' in f, f
 assert page.locator('feImage').count()==6 # 3 toolbar groups + selection popover + both widget shells
 # Known patterned backdrop: evaluate the visible output instead of trusting CSS support alone.
 # Disable other effects temporarily to isolate map vs identity on the actual bevel.
 style=page.add_style_tag(content='.window{background:repeating-linear-gradient(37deg,#ead6c1 0 8px,#617d99 8px 16px)!important}.glass-shell{background:transparent!important}.glass-shell::before,.glass-shell::after{display:none!important}')
 page.wait_for_timeout(250)
 r=shell.bounding_box();assert r
 box=(int(r['x'])+2,int(r['y'])+25,int(r['x'])+8,int(r['y']+r['height']-25))
 def shot():return Image.open(io.BytesIO(page.screenshot(type='png'))).convert('RGB').crop(box)
 optical=shot()
 shell.evaluate("(e)=>e.style.backdropFilter='none'");page.wait_for_timeout(150);flat=shot()
 diff=ImageChops.difference(optical,flat);changed=sum(1 for pix in diff.getdata() if max(pix)>7)
 print('Optical edge pixel changes:',changed,'of',optical.width*optical.height)
 assert changed>100,'actual SVG edge did not change sufficiently'
 # The left reading widget must independently refract the same patterned backdrop.
 left_shell=page.locator('.reader-glass');assert 'url(' in left_shell.evaluate('(e)=>getComputedStyle(e).backdropFilter')
 left_style=page.add_style_tag(content='.reader-glass{background:transparent!important}.reader-glass::before,.reader-glass::after{display:none!important}')
 r=left_shell.bounding_box();box=(int(r['x'])+2,int(r['y'])+25,int(r['x'])+8,int(r['y']+r['height']-25))
 page.wait_for_timeout(200);left_optical=shot();left_shell.evaluate("(e)=>e.style.backdropFilter='none'");page.wait_for_timeout(150);left_flat=shot()
 left_changed=sum(1 for pix in ImageChops.difference(left_optical,left_flat).getdata() if max(pix)>7);print('Reading edge pixel changes:',left_changed);assert left_changed>100
 left_shell.evaluate("(e)=>e.style.removeProperty('backdrop-filter')");left_style.evaluate('(e)=>e.remove()')
 shell.evaluate("(e)=>e.style.removeProperty('backdrop-filter')");style.evaluate("(e)=>e.remove()")
 r=page.locator('#thread-title').bounding_box();page.mouse.move(r['x']+1,r['y']+2);page.wait_for_timeout(80)
 assert shell.evaluate("(e)=>e.style.getPropertyValue('--shine-presence')")!=''
 page.locator('#night').click();page.wait_for_timeout(200)
 bg=page.locator('.input-wrap').evaluate("(e)=>getComputedStyle(e).backgroundColor");assert bg!='rgb(255, 255, 255)',bg
 page.screenshot(path=screens+'/v0.9-night-shell.jpg',quality=92)
 # Safari UA exercises the graceful non-URL path in Chromium, not a Safari engine claim.
 fallback=b.new_page(viewport={'width':1440,'height':900},user_agent='Mozilla/5.0 Safari/605.1.15')
 fallback.goto(base);fallback.wait_for_selector('#left .textLayer span')
 fallback.wait_for_timeout(100);assert not fallback.locator('.glass-shell').evaluate("(e)=>e.classList.contains('optics-ready')")
 assert 'blur(' in fallback.locator('.glass-shell').evaluate("(e)=>getComputedStyle(e).backdropFilter")
 assert not errors,errors
 print('PASS: real optical filter changes edge pixels; pointer light; dark composer; non-URL CSS fallback.')
 b.close()
