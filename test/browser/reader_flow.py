"""Real browser workflow; run from project root against the DEMO server."""
from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas
import os, tempfile
directory=tempfile.mkdtemp()
fixture_path=os.path.join(directory,'margin-second.pdf')
c=canvas.Canvas(fixture_path)
for i in range(4):
 c.drawString(72,720,'Second book test page '+str(i+1));c.showPage()
c.save()
base=os.environ.get('MARGIN_URL','http://127.0.0.1:4179')
screens=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base);page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.wait_for_selector('#left .textLayer span')
 # Reader-only preference persists, shortcuts navigate, and text fields keep their normal shortcuts.
 page.locator('#panel-toggle').click();page.wait_for_function("document.querySelector('#main').classList.contains('panel-closed')")
 assert page.evaluate("localStorage.getItem('margin-reader-focus')==='1'")
 page.reload();page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')");page.wait_for_selector('#left .textLayer span')
 assert page.locator('#main').evaluate("el=>el.classList.contains('panel-closed')")
 page.keyboard.press('Control+Shift+Space');page.wait_for_function("!document.querySelector('#main').classList.contains('panel-closed')")
 page.locator('#question').fill('');page.locator('#question').focus();page.keyboard.press('Control+Shift+Space')
 assert page.locator('#main').evaluate("el=>!el.classList.contains('panel-closed')")
 # PageDown advances a spread from the reader, and the prior spread remains easy to restore.
 page.locator('#spread').click(position={'x':200,'y':220})
 page.keyboard.press('PageDown')
 page.wait_for_function("document.querySelector('#num').textContent.includes('4–5')")
 page.locator('#spread').click(position={'x':200,'y':220})
 page.keyboard.press('PageUp')
 page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.locator('#question').blur();page.locator('#main').click(position={'x':30,'y':120});page.keyboard.press('Control+Shift+Space')
 page.wait_for_function("document.querySelector('#main').classList.contains('panel-closed')")
 page.keyboard.press('Control+Shift+Space');page.wait_for_function("!document.querySelector('#main').classList.contains('panel-closed')")

 page.wait_for_selector('.history-new')
 page.screenshot(path=screens+'/v0.6-home.jpg',quality=92)
 def select_span(side):
  loc=page.locator('#'+side+' .textLayer span').filter(has_text='thread').first
  if not loc.count(): loc=page.locator('#'+side+' .textLayer span').first
  b=loc.bounding_box();assert b and b['width']>5,b
  page.mouse.move(b['x']+1,b['y']+b['height']/2);page.mouse.down();page.mouse.move(b['x']+b['width']-1,b['y']+b['height']/2,steps=10);page.mouse.up()
  page.locator('#selection-tools').wait_for(state='visible')
 def click_highlight(side):
  b=page.locator('#'+side+' .highlight').first.bounding_box();assert b
  page.mouse.click(b['x']+b['width']/2,b['y']+b['height']/2)
 select_span('left')
 page.locator('#visual-selection').click();page.wait_for_selector('.card .animation-player')
 player=page.locator('.card .animation-player');player.get_by_role('spinbutton',name='线程数').fill('12');player.get_by_role('spinbutton',name='线程数').press('Tab');player.get_by_role('button',name='下一步').click();assert '积压 0' in player.locator('.animation-metrics').inner_text()
 assert page.locator('.card .body').get_attribute('aria-label')=='点击修改这条笔记'
 page.locator('.card .body').click();edited='8 个线程每秒处理 80 个任务；每秒到达 100 个请求时，队列积压 20 个。'
 page.locator('.edit').fill(edited);page.locator('.card button',has_text='保存').click();page.wait_for_function("document.querySelector('.card .body')?.textContent.includes('队列积压')")
 title=page.locator('#thread-title').inner_text()
 assert page.locator('#left .highlight').count()>0
 page.locator('#thread-menu summary').click();page.get_by_role('button',name='稍后回顾').click()
 page.wait_for_function("document.querySelector('#review-count').textContent==='1'")
 page.locator('#cards').evaluate('(el)=>el.scrollTop=0');page.screenshot(path=screens+'/v0.6-thread.jpg',quality=92)
 # Independent reading position: turning pages never changes the open conversation.
 page.locator('#next').click();page.wait_for_function("document.querySelector('#num').textContent.includes('4–5')")
 assert page.locator('#thread-title').inner_text()==title
 assert page.locator('.card .body').inner_text()==edited
 page.locator('#prev').click();page.wait_for_selector('#left .highlight')
 # New thread on same spread, distinct context; clicking existing highlight opens exact thread.
 page.locator('#new-thread').click();page.wait_for_selector('.welcome')
 page.locator('#question').fill('独立对话测试：怎样检查线程池饱和？');page.locator('#ask').click();page.wait_for_selector('.card .body')
 page.wait_for_function("document.querySelector('.card .body')?.textContent.includes('演示数据')")
 assert page.locator('.card h3').inner_text().startswith('独立对话测试')
 click_highlight('left');page.wait_for_function("document.querySelector('.card .body')?.textContent.includes('队列积压')")
 assert page.locator('#thread-title').inner_text()==title
 # Add follow-up to exact thread; then restore by real highlight after reload.
 page.locator('#question').fill('如果增加线程数会发生什么？');page.locator('#ask').click()
 page.wait_for_function("document.querySelectorAll('.card').length===2 && document.querySelectorAll('.card .body')[1].textContent.includes('演示数据')")
 page.locator('#zoomin').click();page.wait_for_function("document.querySelector('#zoom-label').textContent==='110%'")
 page.wait_for_selector('#left .highlight');page.reload();page.wait_for_selector('#left .highlight')
 assert page.locator('.card').count()==2
 assert page.locator('.card .body').first.inner_text()==edited
 # Second selected page preserves separate anchor and conversation.
 select_span('right');page.locator('#highlight-selection').click();page.wait_for_selector('#right .highlight')
 page.locator('#followup-tab').click();page.wait_for_function("document.querySelectorAll('.annotation-row').length===3")
 page.locator('#history-search').fill('独立对话测试');page.wait_for_function("document.querySelectorAll('.annotation-row').length===1")
 page.locator('#history-search').clear();page.wait_for_function("document.querySelectorAll('.annotation-row').length===3")
 page.screenshot(path=screens+'/v0.6-history.jpg',quality=92)
 page.locator('#review-toggle').click();page.wait_for_function("document.querySelectorAll('.annotation-row').length===1")
 page.locator('.annotation-row').click();page.wait_for_selector('.card');assert page.locator('.card').count()==2
 # Pane resizing and close/reopen.
 old=page.locator('#workspace').bounding_box()['width'];handle=page.locator('#resize-panel').bounding_box()
 page.mouse.move(handle['x']+3,handle['y']+100);page.mouse.down();page.mouse.move(handle['x']-70,handle['y']+100,steps=8);page.mouse.up()
 page.wait_for_timeout(300);assert page.locator('#workspace').bounding_box()['width']>old+40
 page.locator('#close-panel').click();page.wait_for_function("document.querySelector('#main').classList.contains('panel-closed')")
 page.locator('#panel-toggle').click();page.wait_for_selector('.card')
 # Book import/deduplication and persistence.
 page.locator('#library-toggle').click();page.wait_for_selector('#book-list .book-row')
 assert page.locator('#book-list .book-row').count()==1
 page.locator('#file').set_input_files('public/sample.pdf');page.wait_for_function("!document.querySelector('#library').open")
 page.locator('#library-toggle').click();page.wait_for_function("document.querySelector('#library').open && document.querySelectorAll('.book-row').length===1")
 page.locator('#file').set_input_files(fixture_path);page.wait_for_function("!document.querySelector('#library').open")
 page.wait_for_function("document.querySelector('#book').textContent==='margin-second'")
 page.locator('#next').click();page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.reload();page.wait_for_function("document.querySelector('#book').textContent==='margin-second'");page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.locator('#library-toggle').click();page.wait_for_function("document.querySelectorAll('.book-row').length===2");page.wait_for_function("document.querySelectorAll('.book-icon img').length===2");page.screenshot(path=screens+'/v0.6-library.jpg',quality=92)
 page.locator('.book-info',has_text='The Mechanics of a Request').click();page.wait_for_selector('#left .highlight')
 click_highlight('left');page.wait_for_function("document.querySelectorAll('.card').length===2")
 page.set_viewport_size({'width':1280,'height':800});page.wait_for_timeout(500);page.screenshot(path=screens+'/v0.6-1280.jpg',quality=92)
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(500);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.set_viewport_size({'width':1440,'height':900});page.locator('#library-toggle').click();page.wait_for_selector('#export-backup',state='visible')
 with page.expect_download() as result:page.locator('#export-backup').click()
 backup_path=os.path.join(directory,'backup.json');result.value.save_as(backup_path)
 fresh=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
 second=fresh.new_page();second.goto(base);second.wait_for_selector('#left .textLayer span')
 second.locator('#library-toggle').click();second.wait_for_selector('#backup')
 second.locator('#backup').set_input_files(backup_path);second.wait_for_function("document.querySelectorAll('.book-row').length===2")
 second.locator('.book-info',has_text='The Mechanics of a Request').click();second.wait_for_function("!document.querySelector('#library').open");second.wait_for_selector('#left .highlight')
 b=second.locator('#left .highlight').first.bounding_box()
 second.mouse.click(b['x']+b['width']/2,b['y']+b['height']/2)
 second.wait_for_selector('.card .body');assert second.locator('.card .body').first.inner_text()==edited
 second.locator('#library-toggle').click();second.wait_for_selector('.book-row')
 second.on('dialog',lambda d:d.accept())
 delete_menu=second.locator('.book-row',has_text='margin-second').locator('.book-menu')
 delete_menu.locator('summary').click()
 delete_menu.get_by_role('button',name='删除').click()
 second.wait_for_function("document.querySelectorAll('.book-row').length===1")
 fresh.close()
 print('PASS: fresh/history/new independent conversation, two turns, physical highlight click, edited note, page turn, refresh, responsive/resize, two books, backup restore, delete. Errors:',errors)
 assert not errors,errors
 browser.close()
