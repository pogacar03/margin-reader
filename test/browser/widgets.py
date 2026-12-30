"""V0.7 — inspect real widgets, parameter/step controls, navigation and reload."""
from playwright.sync_api import sync_playwright
import os
base=os.environ.get('MARGIN_URL','http://127.0.0.1:4179')
screens=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base);page.wait_for_selector('#left .textLayer span')
 loc=page.locator('#left .textLayer span').filter(has_text='thread').first;rect=loc.bounding_box();assert rect
 page.mouse.move(rect['x']+1,rect['y']+rect['height']/2);page.mouse.down();page.mouse.move(rect['x']+rect['width']-1,rect['y']+rect['height']/2,steps=10);page.mouse.up()
 page.locator('#visual-selection').click();player=page.locator('.animation-player');player.wait_for()
 assert player.locator('.queue-chart .queue-bar').count()==9
 player.locator('[data-step="5"]').click();assert '积压 100' in player.locator('.animation-metrics').text_content()
 page.screenshot(path=screens+'/v0.7-queue-chat.jpg',quality=92)
 slider=player.get_by_role('slider',name='线程数 滑块');slider.focus();slider.press('End');assert player.get_by_role('spinbutton',name='线程数').input_value()=='16'
 player.locator('[data-step="5"]').click();assert '积压 0' in player.locator('.animation-metrics').text_content()
 player.get_by_role('spinbutton',name='线程数').fill('8');player.get_by_role('spinbutton',name='线程数').press('Tab')
 player.locator('[data-step="5"]').click();assert '积压 100' in player.locator('.animation-metrics').text_content()
 page.locator('.card button',has_text='存为最终笔记').click();page.locator('.final-note-panel textarea').fill('每秒到达 100 个请求，8 个线程的容量为 80 个/秒。队列每秒积压 20 个请求。调高线程数观察变化。')
 page.get_by_role('button',name='保存最终笔记').click();page.wait_for_selector('.final-note-panel .queue-chart')
 page.screenshot(path=screens+'/v0.7-queue-note.jpg',quality=92)
 page.locator('#next').click();page.wait_for_function("document.querySelector('#num').textContent.includes('4–5')")
 page.locator('.annotation-stop').click();page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')");page.wait_for_selector('.final-note-panel .queue-chart')
 assert '积压 100' in page.locator('.animation-metrics').text_content()
 page.reload();page.wait_for_selector('.final-note-panel .queue-chart');assert '积压 100' in page.locator('.animation-metrics').text_content()
 page.locator('#night').click();page.screenshot(path=screens+'/v0.7-queue-night.jpg',quality=92);page.locator('#night').click()
 for question,model,selector,steps in [('解释 TCP 三次握手','tcp-handshake','.sequence-widget',3),('B+ 树展示插入 25','bplus-tree','.btree-widget',4),('数据库缓存一致性','cache-consistency','.cache-widget',2)]:
  page.locator('#new-thread').click();page.locator('#question').fill(question);page.locator('#visual').click()
  w=page.locator('.animation-player[data-model="'+model+'"]');w.locator(selector).wait_for()
  for _ in range(steps):w.get_by_role('button',name='下一步').click()
  if model=='tcp-handshake':assert w.locator('.seq-arrow').count()==3
  if model=='bplus-tree':assert w.locator('.tree-key').count()==5
  if model=='cache-consistency':assert '不一致' in w.locator('.cache-state').inner_text()
  page.screenshot(path=screens+'/v0.7-'+model+'.jpg',quality=92)
 assert not errors,errors
 print('PASS widgets: direct chart seek, real parameters, persisted final note state, annotation marker navigation, TCP sequence, B+ keys, stale cache; no page errors')
 b.close()
