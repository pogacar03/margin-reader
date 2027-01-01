"""v0.10 visual usability: original reading content, actions before visualization,
labeled composer, clickable real cover, motion preference and live optical layer."""
import os
from playwright.sync_api import sync_playwright
base=os.environ.get('MARGIN_URL','http://127.0.0.1:4179')
screens=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900},reduced_motion='no-preference')
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base);page.wait_for_selector('#left .textLayer span')
 assert page.locator('#explain span').is_visible()
 assert page.locator('#web-search span').is_visible()
 assert page.locator('#mode').inner_text().find('DEMO')>=0
 page.locator('#library-toggle').click();page.wait_for_selector('.book-icon img',state='visible');page.wait_for_timeout(260)
 page.screenshot(path=screens+'/v0.10-library.jpg',quality=88)
 page.locator('.book-icon').first.click();page.wait_for_selector('#library',state='hidden')
 page.wait_for_selector('#left .textLayer span')
 loc=page.locator('#left .textLayer span').filter(has_text='thread').first;rect=loc.bounding_box();assert rect
 page.mouse.move(rect['x']+1,rect['y']+rect['height']/2);page.mouse.down();page.mouse.move(rect['x']+rect['width']-1,rect['y']+rect['height']/2,steps=10);page.mouse.up()
 page.locator('#visual-selection').click();player=page.locator('.animation-player');player.wait_for()
 player.locator('[data-step="5"]').click()
 page.locator('.card button',has_text='存为最终笔记').click()
 page.locator('.final-note-panel textarea').fill('每秒到达100个请求，8个线程每秒处理80个；第5秒积压100。')
 page.get_by_role('button',name='保存最终笔记').click();page.wait_for_selector('.final-note-panel .queue-chart')
 edit=page.get_by_role('button',name='编辑最终笔记')
 assert edit.bounding_box()['y']<page.locator('.final-note-panel .animation-player').bounding_box()['y']
 assert '积压 100' in page.locator('.animation-metrics').text_content()
 assert edit.bounding_box()['y']<page.locator('.composer').bounding_box()['y']
 page.screenshot(path=screens+'/v0.10-reader.jpg',quality=88)
 page.locator('#dock-toggle').click();page.wait_for_timeout(500)
 page.screenshot(path=screens+'/v0.10-floating.jpg',quality=88)
 page.get_by_role('button',name='贴合右侧').click();page.wait_for_timeout(500)
 page.locator('#night').click();page.wait_for_timeout(250)
 page.screenshot(path=screens+'/v0.10-dark.jpg',quality=88)
 page.locator('#night').click()
 page.reload();page.wait_for_selector('.final-note-panel .queue-chart')
 assert '第5秒积压100' in page.locator('.final-note-panel .body').text_content()
 assert '积压 100' in page.locator('.animation-metrics').text_content()
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(350)
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert page.locator('.composer-tools').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
 page.screenshot(path=screens+'/v0.10-mobile.jpg',quality=88)
 page.set_viewport_size({'width':320,'height':750});page.wait_for_timeout(350)
 assert not page.locator('#explain span').is_visible()
 assert page.locator('.composer-tools').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
 page.emulate_media(reduced_motion='reduce');page.locator('#library-toggle').click()
 assert page.locator('#library').evaluate("(e)=>getComputedStyle(e).animationName")=='none'
 assert not errors,errors
 print('PASS: actual cover opens book, desktop action labels, editable note above figure, saved note and chart recovery, mobile width, reduced motion, genuine demo labels.')
 b.close()
