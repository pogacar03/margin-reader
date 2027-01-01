"""Verify the paired glass widget composition, genuine resize and magnetic continuity."""
import os
from playwright.sync_api import sync_playwright
base=os.environ.get('MARGIN_URL','http://127.0.0.1:4179')
screens=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base);page.wait_for_selector('#left .textLayer span')
 left=page.locator('.reader');right=page.locator('#workspace')
 def pair():
  a=left.bounding_box();b=right.bounding_box()
  assert abs(a['y']-b['y'])<1 and abs(a['height']-b['height'])<1,(a,b)
  assert 0<=b['x']-a['x']-a['width']<=8,(a,b)
  assert left.evaluate('(e)=>getComputedStyle(e).borderTopLeftRadius')==right.evaluate('(e)=>getComputedStyle(e).borderTopLeftRadius')
  assert page.locator('.reading-content').evaluate('(e)=>getComputedStyle(e).backgroundColor').startswith('rgb(')
  assert page.locator('.glass-content').evaluate('(e)=>getComputedStyle(e).backgroundColor').startswith('rgb(')
  return a,b
 a,r=pair()
 # Real separator keyboard resize, in the center seam.
 handle=page.locator('#resize-panel');handle.focus();page.keyboard.press('ArrowLeft');page.wait_for_timeout(450)
 a2,r2=pair();assert r2['width']>r['width'] and a2['width']<a['width']
 page.keyboard.press('ArrowRight');page.wait_for_timeout(450)
 pair()
 loc=page.locator('#left .textLayer span').filter(has_text='thread').first;rect=loc.bounding_box()
 page.mouse.move(rect['x']+1,rect['y']+rect['height']/2);page.mouse.down();page.mouse.move(rect['x']+rect['width']-1,rect['y']+rect['height']/2,steps=10);page.mouse.up()
 page.locator('#visual-selection').click();player=page.locator('.animation-player');player.wait_for();player.locator('[data-step="5"]').click()
 page.locator('.card button',has_text='存为最终笔记').click()
 page.locator('.final-note-panel textarea').fill('每秒到达100个请求，8个线程每秒处理80个；第5秒积压100。')
 page.get_by_role('button',name='保存最终笔记').click();page.wait_for_selector('.final-note-panel .queue-chart')
 page.screenshot(path=screens+'/v0.11-composed.jpg',quality=88)
 page.locator('#dock-toggle').click();page.wait_for_timeout(500)
 assert left.bounding_box()['width']>a['width']
 assert page.locator('.glass-content').evaluate('(e)=>getComputedStyle(e).backgroundColor').startswith('rgb(')
 # Drag the same note widget away then into right edge; preview highlights actual slot.
 def drag(dx,dy,release=True):
  q=page.locator('#thread-title').bounding_box();x=q['x']+q['width']/2;y=q['y']+q['height']/2
  page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y+dy,steps=12)
  if release:page.mouse.up();page.wait_for_timeout(450)
 drag(-520,70)
 page.screenshot(path=screens+'/v0.11-detached.jpg',quality=88)
 drag(900,-50,False);assert page.locator('#main').evaluate("(e)=>e.classList.contains('dock-preview')")
 page.screenshot(path=screens+'/v0.11-snap.jpg',quality=88)
 page.mouse.up();page.wait_for_timeout(500);pair()
 assert '积压 100' in page.locator('.animation-metrics').text_content()
 page.locator('#night').click();page.wait_for_timeout(450)
 assert page.locator('.note-tabs button[aria-pressed=true]').evaluate('(e)=>getComputedStyle(e).color')=='rgb(232, 236, 242)'
 assert page.locator('#num').evaluate('(e)=>getComputedStyle(e).color')=='rgb(189, 200, 216)'
 page.screenshot(path=screens+'/v0.11-dark.jpg',quality=88)
 page.locator('#night').click()
 page.set_viewport_size({'width':1280,'height':800});page.wait_for_timeout(450);pair()
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(450)
 aa=left.bounding_box();rr=right.bounding_box();assert abs(aa['x']-rr['x'])<1 and abs(aa['width']-rr['width'])<1
 assert 0<=rr['y']-aa['y']-aa['height']<=8
 page.screenshot(path=screens+'/v0.11-mobile.jpg',quality=88)
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.set_viewport_size({'width':1440,'height':900});page.wait_for_timeout(450);pair()
 page.reload();page.wait_for_selector('.final-note-panel .queue-chart');pair()
 assert '第5秒积压100' in page.locator('.final-note-panel .body').text_content()
 assert not errors,errors
 print('PASS: paired same-radius geometry, seam resizing, opaque interiors, detachable widget and snap, dark control contrast, mobile stack and persisted note.')
 b.close()
