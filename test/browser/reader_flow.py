from playwright.sync_api import sync_playwright
import os, tempfile
from reportlab.pdfgen import canvas
# Use a stable fixture name for the bookshelf checks.
fixture_path=os.path.join(tempfile.mkdtemp(),'margin-second.pdf')
c=canvas.Canvas(fixture_path)
for i in range(4):
 c.drawString(72,720,'Second book test page '+str(i+1));c.showPage()
c.save()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
 page=context.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('MARGIN_URL','http://127.0.0.1:4179'));page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.wait_for_selector('#left .textLayer span')
 # Actual mouse selection of text on left page.
 def select_span(side):
  locator=page.locator('#'+side+' .textLayer span').filter(has_text='thread').first
  if not locator.count(): locator=page.locator('#'+side+' .textLayer span').first
  b=locator.bounding_box();assert b and b['width']>5,b
  page.mouse.move(b['x']+1,b['y']+b['height']/2);page.mouse.down();page.mouse.move(b['x']+b['width']-1,b['y']+b['height']/2,steps=10);page.mouse.up()
  page.locator('#selection-tools').wait_for(state='visible')
 select_span('left')
 page.locator('#visual-selection').click();page.wait_for_selector('.card iframe');frame=page.frame_locator('.card iframe');frame.locator('#b').fill('12');assert frame.locator('#out').inner_text()=='0'
 page.locator('.card button',has_text='编辑').click();page.locator('.edit').fill('8 个线程每秒处理 80 个任务；100 个请求到达时，每秒积压 20 个。');page.locator('.card button',has_text='保存').click();assert page.locator('.card .body').inner_text()=='8 个线程每秒处理 80 个任务；100 个请求到达时，每秒积压 20 个。'
 assert page.locator('#left .highlight').count()>0
 page.locator('#next').click();page.wait_for_function("document.querySelector('#num').textContent.includes('4–5')")
 page.locator('#prev').click();page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.wait_for_selector('#left .highlight')
 page.locator('.annotation-row').first.click();assert page.locator('.card .body').inner_text()=='8 个线程每秒处理 80 个任务；100 个请求到达时，每秒积压 20 个。'
 page.locator('button',has_text='稍后回顾').click();page.wait_for_function("document.querySelector('#review-count').textContent==='1'")
 page.locator('#zoomin').click();page.wait_for_function("document.querySelector('#zoom-label').textContent==='110%'")
 page.wait_for_selector('#left .highlight')
 page.reload();page.wait_for_selector('#left .highlight');page.locator('.annotation-row').first.click();assert page.locator('.card .body').inner_text()=='8 个线程每秒处理 80 个任务；100 个请求到达时，每秒积压 20 个。'
 select_span('right');page.locator('#highlight-selection').click();page.wait_for_selector('#right .highlight')
 page.locator('#followup-tab').click();assert page.locator('.annotation-row').count()==2
 page.locator('#library-toggle').click();page.wait_for_selector('#book-list .book-row');assert page.locator('#book-list .book-row').count()==1
 page.locator('#file').set_input_files('public/sample.pdf');page.wait_for_function("!document.querySelector('#library').open")
 page.locator('#library-toggle').click();page.wait_for_function("document.querySelector('#library').open && document.querySelectorAll('.book-row').length===1")
 page.locator('#file').set_input_files(fixture_path);page.wait_for_function("!document.querySelector('#library').open")
 page.wait_for_function("document.querySelector('#book').textContent==='margin-second'")
 page.locator('#next').click();page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.reload();page.wait_for_function("document.querySelector('#book').textContent==='margin-second'");page.wait_for_function("document.querySelector('#num').textContent.includes('2–3')")
 page.locator('#library-toggle').click();page.wait_for_function("document.querySelectorAll('.book-row').length===2")
 page.screenshot(path=os.environ.get('SCREENSHOT_DIR','/tmp')+'/v0.3-bookshelf.jpg',quality=90)
 page.locator('.book-info',has_text='The Mechanics of a Request').click();page.wait_for_selector('#left .highlight');page.locator('.annotation-row').first.click()
 page.screenshot(path=os.environ.get('SCREENSHOT_DIR','/tmp')+'/v0.3-reader.jpg',quality=90)
 page.set_viewport_size({'width':1280,'height':800});page.wait_for_timeout(500);page.screenshot(path='/tmp/margin-1280.jpg',quality=90)
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(500);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.set_viewport_size({'width':1440,'height':900});page.locator('#library-toggle').click();page.wait_for_selector('#export-backup',state='visible')
 with page.expect_download() as result:page.locator('#export-backup').click()
 backup_path=os.path.join(tempfile.mkdtemp(),'backup.json');result.value.save_as(backup_path)
 fresh=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
 second=fresh.new_page();second.goto(os.environ.get('MARGIN_URL','http://127.0.0.1:4179'));second.wait_for_selector('#left .textLayer span')
 second.locator('#library-toggle').click();second.wait_for_selector('#backup')
 second.locator('#backup').set_input_files(backup_path);second.wait_for_function("document.querySelectorAll('.book-row').length===2")
 second.locator('.book-info',has_text='The Mechanics of a Request').click();second.wait_for_selector('#left .highlight')
 second.locator('.annotation-row').first.click();second.wait_for_selector('.card .body');assert '每秒积压 20 个' in second.locator('.card .body').inner_text()
 second.locator('#library-toggle').click();second.wait_for_selector('.book-row')
 second.on('dialog',lambda d:d.accept())
 second.locator('.book-row',has_text='margin-second').get_by_role('button',name='删除').click()
 second.wait_for_function("document.querySelectorAll('.book-row').length===1")
 fresh.close()
 print('Browser flow passed: mouse selections, two anchors, edited notes, zoom, reload, import deduplication, separate book resume, review, responsive, backup restore and confirmed delete; errors:',errors)
 assert not errors,errors
 browser.close()
