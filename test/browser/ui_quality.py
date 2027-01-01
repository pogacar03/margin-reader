"""Visual regression sanity: responsive geometry, accessibility, reading focus."""
from playwright.sync_api import sync_playwright
import os
BASE=os.environ.get('MARGIN_URL','http://127.0.0.1:4179')
SCREENS=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');page=ctx.new_page()
 page.goto(BASE);page.wait_for_selector('#left .textLayer span')
 for width,height in [(1440,900),(1280,800),(820,900),(390,844)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(300)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  nav=page.locator('.nav-tools').bounding_box();pages=page.locator('.page-tools').bounding_box();display=page.locator('.display-tools').bounding_box()
  assert nav['x']+nav['width']<=pages['x']+1,(width,nav,pages)
  assert pages['x']+pages['width']<=display['x']+1,(width,pages,display)
  reader=page.locator('.reader').bounding_box()
  assert display['x']+display['width']<=reader['x']+reader['width']+1
  if width==390:page.screenshot(path=SCREENS+'/v0.6-mobile.jpg',quality=92)
 page.set_viewport_size({'width':1440,'height':900})
 page.locator('#panel-toggle').click();page.wait_for_function("document.querySelector('#main').classList.contains('panel-closed')")
 page.wait_for_timeout(300);page.screenshot(path=SCREENS+'/v0.6-focus.jpg',quality=92)
 page.locator('#panel-toggle').click();page.wait_for_selector('#workspace',state='visible')
 page.locator('#panel-toggle').focus();page.keyboard.press('Tab');assert page.locator('#toc').evaluate("(el)=>el.matches(':focus-visible')")
 assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
 page.locator('#library-toggle').click();page.wait_for_selector('.book-icon img',state='visible')
 assert page.locator('.book-icon img').evaluate('(i)=>i.src.startsWith("data:image/jpeg;base64,")')
 print('UI quality PASS: 1440/1280/820/390 widths, disjoint toolbars, focus, reader-only mode, local real covers and reduced motion')
 b.close()
