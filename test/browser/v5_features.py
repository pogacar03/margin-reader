from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas
from PIL import Image,ImageDraw,ImageFont
import os,tempfile
root=tempfile.mkdtemp()
# Use host-native fonts, with Pillow's built-in font as a fallback.
font_path=os.environ.get('MARGIN_TEST_FONT') or next((f for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',r'C:\Windows\Fonts\arial.ttf','/System/Library/Fonts/Supplemental/Arial.ttf'] if os.path.isfile(f)),None)
font=ImageFont.truetype(font_path,48) if font_path else ImageFont.load_default()
# original scan, no text layer
png=os.path.join(root,'scan.png');im=Image.new('RGB',(1200,900),'white');d=ImageDraw.Draw(im);d.text((70,120),'SCANNED DOCUMENT',font=font,fill='black');d.text((70,220),'OCR restores selectable words.',font=font,fill='black');im.save(png)
scan=os.path.join(root,'scan.pdf');c=canvas.Canvas(scan,pagesize=(600,450));c.bookmarkPage('scan');c.addOutlineEntry('Scanned document','scan');c.drawImage(png,0,0,width=600,height=450);c.showPage();c.save()
base=os.environ.get('MARGIN_URL','http://127.0.0.1:4179');screens=os.environ.get('SCREENSHOT_DIR','/tmp')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 ctx=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base);page.wait_for_selector('#left .textLayer span')
 loc=page.locator('#left .textLayer span').filter(has_text='thread').first;b=loc.bounding_box();assert b
 page.mouse.move(b['x']+1,b['y']+b['height']/2);page.mouse.down();page.mouse.move(b['x']+b['width']-1,b['y']+b['height']/2,steps=10);page.mouse.up()
 page.wait_for_selector('#visual-selection');page.locator('#visual-selection').click();player=page.locator('.animation-player');player.wait_for()
 player.get_by_role('button',name='下一步').click();assert '积压 20' in player.locator('.animation-metrics').inner_text()
 player.get_by_role('spinbutton',name='线程数').fill('12');player.get_by_role('spinbutton',name='线程数').press('Tab');player.get_by_role('button',name='下一步').click();assert '积压 0' in player.locator('.animation-metrics').inner_text()
 player.get_by_role('button',name='上一步').click();assert '1 / 9' in player.locator('.animation-controls').inner_text();player.get_by_role('button',name='下一步').click()
 page.locator('.card button',has_text='存为最终笔记').click();page.locator('.final-note-panel textarea').fill('我的最终笔记：线程池容量为线程数除以任务时长。')
 page.get_by_role('button',name='保存最终笔记').click();page.wait_for_function("document.querySelector('.final-note-panel .body')?.textContent.includes('我的最终笔记')")
 body=page.locator('.final-note-panel .body')
 assert body.get_attribute('role')=='button'
 rect=body.bounding_box()
 x,y=rect['x']+4,rect['y']+12
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+64,y,steps=8);page.mouse.up()
 assert page.evaluate("window.getSelection().toString().length>0") and body.is_visible()
 body.click(position={'x':45,'y':12})
 editor=page.locator('.final-note-panel textarea')
 assert editor.evaluate('e=>document.activeElement===e && e.selectionStart>0 && e.selectionStart<e.value.length')
 editor.fill('我的最终笔记：已直接修改')
 page.get_by_role('button',name='保存最终笔记').click()
 page.wait_for_function("document.querySelector('.final-note-panel .body')?.textContent.includes('已直接修改')")
 page.screenshot(path=screens+'/v0.6-animated-note.jpg',quality=90)
 page.get_by_role('button',name='下一跨页').click();page.wait_for_function("document.querySelector('#num').textContent.includes('4–5')")
 page.get_by_role('button',name='上一跨页').click();page.wait_for_selector('#left .highlight')
 b=page.locator('#left .highlight').first.bounding_box();page.mouse.click(b['x']+b['width']/2,b['y']+b['height']/2)
 page.wait_for_selector('.final-note-panel .body');assert '我的最终笔记' in page.locator('.final-note-panel .body').inner_text()
 page.reload();page.wait_for_selector('.final-note-panel .body');assert '已直接修改' in page.locator('.final-note-panel .body').inner_text()
 assert page.locator('.animation-player input[data-param="workers"]').input_value()=='12'
 page.get_by_role('button',name='全书搜索').click();page.locator('#nav-input').fill('我的最终笔记');page.locator('#nav-form button').click();page.wait_for_selector('.nav-row',state='visible');assert '最终笔记' in page.locator('.nav-row').first.inner_text()
 page.locator('.nav-row').first.click();page.wait_for_selector('.final-note-panel .body')
 page.get_by_role('button',name='全书搜索').click();page.locator('#nav-input').fill('requests');page.locator('#nav-form button').click();page.wait_for_selector('.nav-row');page.wait_for_function("document.querySelector('#nav-hint').textContent.includes('6 / 6')");page.screenshot(path=screens+'/v0.6-search.jpg',quality=90);page.locator('#nav-close').click()
 page.locator('#num').click();page.locator('#nav-input').fill('5');page.locator('#nav-form button').click();page.wait_for_function("document.querySelector('#num').textContent.includes('4–5')")
 page.get_by_role('button',name='夜间模式').click();assert page.evaluate("document.documentElement.classList.contains('night')");page.screenshot(path=screens+'/v0.6-night.jpg',quality=92);page.get_by_role('button',name='夜间模式').click()
 # Real search; direct, explicit keyword only. Search sources may be unavailable on a user's network.
 page.once('dialog',lambda d:d.accept('B+ tree'));page.locator('#web-search').click();page.wait_for_selector('.citation-list a',timeout=25000);assert page.locator('.citation-list a').count()>0
 urls=page.locator('.citation-list a').evaluate_all('(a)=>a.map(x=>x.href)');assert all(u.startswith('https://') for u in urls);page.screenshot(path=screens+'/v0.6-live-search.jpg',quality=90)
 page.locator('#new-thread').click();page.locator('#question').fill('B+ 树：插入 25 并显示分裂动画')
 # Ask visualization for the typed question rather than generic text.
 page.locator('#visual').click();page.wait_for_selector('.animation-player')
 bplus=page.locator('.animation-player').last
 bplus.get_by_role('spinbutton',name='插入键').wait_for();bplus.get_by_role('spinbutton',name='插入键').fill('25');bplus.get_by_role('spinbutton',name='插入键').press('Tab')
 for _ in range(4): bplus.get_by_role('button',name='下一步').click()
 assert '新建父节点' in bplus.locator('.animation-caption').inner_text()
 page.screenshot(path=screens+'/v0.6-bplus.jpg',quality=90)
 # Import scanned PDF and verify outline and real local OCR.
 page.locator('#library-toggle').click();page.wait_for_selector('#file');page.locator('#file').set_input_files(scan);page.wait_for_function("!document.querySelector('#library').open");page.wait_for_function("document.querySelector('#book').textContent==='scan'")
 page.get_by_role('button',name='目录').click();page.wait_for_selector('.nav-row',state='visible');assert 'Scanned document' in page.locator('.nav-row').first.inner_text();page.locator('#nav-close').click()
 page.once('dialog',lambda d:d.accept('eng'));page.get_by_role('button',name='识别扫描页文字').click();page.wait_for_selector('.ocr-layer span',timeout=60000);assert 'SCANNED' in page.locator('.ocr-layer').inner_text()
 b=page.locator('.ocr-layer span').first.bounding_box();page.mouse.move(b['x']+1,b['y']+b['height']/2);page.mouse.down();page.mouse.move(b['x']+b['width']-2,b['y']+b['height']/2,steps=8);page.mouse.up();page.wait_for_selector('#highlight-selection');page.locator('#highlight-selection').click();page.wait_for_selector('.highlight')
 page.reload();page.wait_for_selector('.ocr-layer span');page.wait_for_selector('.highlight');page.get_by_role('button',name='全书搜索').click();page.locator('#nav-input').fill('selectable');page.locator('#nav-form button').click();page.wait_for_selector('.nav-row');assert '原文' in page.locator('.nav-row').first.inner_text()
 page.locator('#nav-close').click();page.locator('#library-toggle').click();page.wait_for_selector('#export-backup')
 with page.expect_download() as dl:page.locator('#export-backup').click()
 backup=os.path.join(root,'backup.json');dl.value.save_as(backup)
 fresh=browser.new_context(viewport={'width':1440,'height':900});second=fresh.new_page();second.goto(base);second.wait_for_selector('#left .textLayer span')
 second.locator('#library-toggle').click();second.wait_for_selector('#backup');second.locator('#backup').set_input_files(backup);second.wait_for_function("document.querySelectorAll('.book-row').length===2")
 second.locator('.book-row',has_text='scan').locator('.book-info').click();second.wait_for_function("!document.querySelector('#library').open");second.wait_for_selector('.ocr-layer span');second.wait_for_selector('.highlight')
 print('PASS v0.5: parameter animation, final note persisted, original + note search, jump, night, live public search, outline and real OCR persistence. Sources:',len(urls),'Errors:',errors);assert not errors
 browser.close()
