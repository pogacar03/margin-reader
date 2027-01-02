"""Use an isolated, local Chat Completions stub. Never send a real book or request."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import json,os,subprocess

requests=[]
class Stub(BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_POST(self):
  assert self.path=='/v1/chat/completions'
  req=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
  requests.append(req)
  self.send_response(429 if len(requests)==2 else 200)
  self.send_header('Content-Type','application/json')
  self.end_headers()
  self.wfile.write(json.dumps({'choices':[{'message':{'content':'OK' if len(requests)==1 else '测试服务回答'}}]}).encode())

with ThreadingHTTPServer(('127.0.0.1',0),Stub) as stub:
 Thread(target=stub.serve_forever,daemon=True).start()
 env={**os.environ,'OPENAI_BASE_URL':f'http://127.0.0.1:{stub.server_port}/v1','OPENAI_MODEL':'fixture','OPENAI_COMPAT_API_KEY':'test','PORT':'4196'}
 server=subprocess.Popen(['node','server.mjs'],cwd=Path(__file__).resolve().parents[2],env=env,stdout=subprocess.PIPE)
 try:
  assert b'Reader running' in server.stdout.readline()
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
   page=browser.new_page(reduced_motion='reduce')
   page.set_default_timeout(10000)
   page.goto('http://127.0.0.1:4196')
   page.wait_for_selector('#left .textLayer span')
   page.locator('#ai-settings').click()
   page.locator('input[value="openai"]').check()
   page.locator('#ai-model').fill('local-qa')
   page.locator('#ai-test').click()
   expect(page.locator('#ai-feedback')).to_contain_text('连接成功')
   assert len(requests)==1 and 'PDF' not in str(requests)
   page.locator('#ai-apply').click()
   page.reload()
   page.wait_for_selector('#left .textLayer span')
   expect(page.locator('#mode')).to_contain_text('兼容 API')
   page.locator('#question').fill('从第一个例子开始')
   page.locator('#guide').click()
   expect(page.locator('.card .body')).to_contain_text('429')
   page.get_by_role('button',name='重试').click()
   expect(page.locator('.card .body')).to_have_text('测试服务回答')
   assert len(requests)==3 and requests[1]==requests[2]
   assert requests[2]['model']=='local-qa'
   assert 'Socratic' in requests[2]['messages'][0]['content']
   page.get_by_role('button',name='给点提示').click()
   expect(page.locator('.card .editable-note')).to_have_count(2)
   assert '测试服务回答' in requests[3]['messages'][0]['content']
   page.locator('#ai-settings').click()
   page.locator('input[value="demo"]').check()
   page.locator('#ai-apply').click()
   page.get_by_role('button',name='直接看答案').click()
   expect(page.locator('.card .body').last).to_contain_text('演示数据')
   expect(page.locator('.answer-label').first).to_contain_text('兼容 API')
   assert len(requests)==4
   browser.close()
   print('PASS: local compatible API, connection probe, model selection, refresh, failed call, retry, guided history, source switch')
 finally:
  server.terminate()
  server.wait(timeout=10)
  stub.shutdown()
