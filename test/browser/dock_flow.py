"""MorphGlass-inspired inspector: drag, attach, draft stability, annotation and mobile."""
from playwright.sync_api import sync_playwright
import os
base=os.environ.get('MARGIN_URL','http://127.0.0.1:4179')
screens=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':1440,'height':900},reduced_motion=os.environ.get('MOTION','reduce'))
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base)
 page.wait_for_selector('#left .textLayer span')
 loc=page.locator('#left .textLayer span').filter(has_text='thread').first;rect=loc.bounding_box();assert rect
 page.mouse.move(rect['x']+1,rect['y']+rect['height']/2);page.mouse.down();page.mouse.move(rect['x']+rect['width']-1,rect['y']+rect['height']/2,steps=10);page.mouse.up()
 page.locator('#visual-selection').click();player=page.locator('.animation-player');player.wait_for();player.locator('[data-step="5"]').click()
 page.locator('.card button',has_text='存为最终笔记').click()
 page.locator('.final-note-panel textarea').fill('每秒到达100个请求，8个线程每秒处理80个；第5秒积压100。')
 page.get_by_role('button',name='保存最终笔记').click();page.wait_for_selector('.final-note-panel .queue-chart')
 page.screenshot(path=screens+'/v0.8-docked.jpg',quality=92)
 page.get_by_role('button',name='编辑最终笔记').click();page.locator('.final-note-panel textarea').fill('未保存的人工编辑不能被窗体布局清除。')
 page.locator('#question').fill('也保留提问草稿')
 before=page.locator('#workspace').bounding_box()
 page.locator('#dock-toggle').click();page.wait_for_function("document.querySelector('#main').classList.contains('panel-floating')")
 page.wait_for_timeout(500)
 assert page.locator('.final-note-panel textarea').input_value()=='未保存的人工编辑不能被窗体布局清除。'
 assert page.locator('#question').input_value()=='也保留提问草稿'
 assert page.locator('.reader').bounding_box()['width']>before['x']
 page.get_by_role('button',name='取消').click();page.wait_for_selector('.final-note-panel .queue-chart')
 # Drag floating pane to free spot; then edge previews and snaps.
 def drag(dx,dy,finish=True):
  r=page.locator('#thread-title').bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
  page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=15)
  if finish:page.mouse.up();page.wait_for_timeout(500)
  return x+dx,y+dy
 drag(-620,85)
 pane=page.locator('#workspace').bounding_box();assert 12<=pane['x']<650,pane
 assert page.locator('.final-note-panel .queue-chart').count()==1
 page.screenshot(path=screens+'/v0.8-floating.jpg',quality=92)
 x,y=drag(900,-50,False)
 assert page.locator('#main').evaluate("(e)=>e.classList.contains('dock-preview')")
 page.screenshot(path=screens+'/v0.8-magnetic-preview.jpg',quality=92)
 page.mouse.up();page.wait_for_function("!document.querySelector('#main').classList.contains('panel-floating')")
 page.wait_for_timeout(450);assert '积压 100' in page.locator('.animation-metrics').text_content()
 # Direct drag from docked inspector also works, not only button.
 drag(-430,40);assert page.locator('#main').evaluate("(e)=>e.classList.contains('panel-floating')")
 page.reload();page.wait_for_selector('.final-note-panel .queue-chart');assert page.locator('#main').evaluate("(e)=>e.classList.contains('panel-floating')")
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(450)
 assert not page.locator('#main').evaluate("(e)=>e.classList.contains('panel-floating')")
 assert not page.locator('#dock-toggle').is_visible()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.set_viewport_size({'width':1440,'height':900});page.wait_for_timeout(450)
 assert page.locator('#main').evaluate("(e)=>e.classList.contains('panel-floating')")
 page.get_by_role('button',name='贴合右侧').click();page.wait_for_timeout(450)
 assert not page.locator('#main').evaluate("(e)=>e.classList.contains('panel-floating')")
 page.locator('#night').click();page.wait_for_timeout(150);page.screenshot(path=screens+'/v0.8-night.jpg',quality=92)
 assert not errors,errors
 print('PASS: toggle and drag from dock, move pane, right magnetic preview/snap, unsaved note and composer preserved, state reload, mobile fallback, night and original graph.')
 b.close()
