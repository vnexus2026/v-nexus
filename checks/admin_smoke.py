import shutil
from playwright.sync_api import sync_playwright
import base64, os, sys
port = int(sys.argv[1]) if len(sys.argv)>1 else 3412
url=f'http://127.0.0.1:{port}/?role=admin#admin'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-background-networking'])
 p=b.new_page(viewport=dict(width=1366,height=880),reduced_motion='reduce',service_workers='block')
 p.route('**/*',lambda rt: rt.continue_() if rt.request.url.startswith(url.split('?')[0]) or rt.request.url.startswith(('blob:','data:')) else rt.abort())
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('dialog',lambda d: d.dismiss())
 p.set_default_timeout(36000)
 p.set_default_navigation_timeout(65000)
 p.goto(url,wait_until='domcontentloaded')
 assert p.evaluate("()=>window.__VN_ROLE__==='admin' && typeof window.__VN_READ__==='function'"), 'Use the sandbox build only'
 p.wait_for_selector('.nx-admin .metric')
 p.wait_for_selector('.nx-admin .member')
 p.evaluate('document.fonts.ready')
 def shot():
  if os.getenv('SEND_CAPTURE'): print('IMG'+base64.b64encode(p.screenshot(type='jpeg',quality=70)).decode())
 def click(sel):p.locator(sel).first.click()
 def check(key):
  result=p.evaluate('''() => [document.body.scrollWidth,innerWidth,Array.from(document.querySelectorAll('.nx-admin *')).filter(n=>n.getBoundingClientRect().right>innerWidth+1).map(n=>n.tagName+' '+n.className+' '+n.getBoundingClientRect().right).slice(0,3)]''')
  if result[0]!=result[1] or result[2]:errors.append(('overflow',key,result))
 def section(n):
  p.locator('.ax-rail button').nth(n).click()
 def mobile():
  p.set_viewport_size(dict(width=390,height=844))
 def desktop():
  p.set_viewport_size(dict(width=1366,height=880))
 shot()
 print('metrics',p.locator('.metric strong').all_inner_texts())
 mobile();shot();check('overview')
 click('.todo .member')
 print('first member',p.locator('dialog').inner_text()[:240])
 click('dialog .negative')
 p.locator('dialog textarea').fill('退回流程註記')
 click('dialog .danger')
 p.wait_for_function("document.querySelector('.metric.m1 strong').textContent==='5'")
 click('.todo .member')
 click('dialog .primary')
 p.wait_for_function("document.querySelector('.metric.m1 strong').textContent==='4'")
 print('metrics at review',p.locator('.metric strong').all_inner_texts())
 p.locator('.todo .tabs button').nth(1).click()
 click('.todo .row')
 click('dialog .primary')
 p.wait_for_function("document.querySelector('.metric.m2 strong').textContent==='1'")
 p.locator('.todo .tabs button').nth(2).click()
 click('.todo .row')
 click('dialog .primary')
 p.wait_for_function("document.querySelector('.metric.m3 strong').textContent==='2'")
 print('metrics at end',p.locator('.metric strong').all_inner_texts())
 for n,key in enumerate(['overview','vtubers','bulletins','collabs','articles','feedback','updates','settings','history']):
  desktop()
  section(n)
  print(key,p.locator('.ax-body h1').first.inner_text())
  if n==1:
   click('.nx-bulk summary')
   assert p.locator('.nx-bulk button').count()>=5
  if n==6:
   p.locator('input[name=updateTitle]').fill('測試公告')
   p.locator('textarea[name=updateContent]').fill('模擬草稿')
   click('.nx-draft-tools button')
   assert '測試公告' in p.locator('dialog').inner_text()
   click('dialog .ib')
  if n==7:
   assert p.locator('#testYoutubeUrl').count() and p.locator('#testTwitchUrl').count()
   assert p.locator('.nx-native input[type=file]').count()
   print('settings loaded',p.locator('.nx-native textarea').first.input_value()[:70])
  if n==8:
   assert p.locator('.nx-admin .row.log').count()>=3
  for w in [1366,390,320]:
   p.set_viewport_size(dict(width=w,height=844))
   check(key)
   if w==390 and n in [1,6]:shot()
 b.close()
 assert not errors,errors
 print('PASS local admin flows and layouts')
