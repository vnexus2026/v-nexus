"""Run only against a local build:demo. See checks/README.md."""
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys, shutil, datetime, tempfile
port = int(sys.argv[1]) if len(sys.argv)>1 else 3412
base=f'http://127.0.0.1:{port}/'

def test(pw,width):
 errors=[]
 browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--disable-background-networking'])
 p=browser.new_page(viewport={'width':width,'height':910 if width>=768 else 840},reduced_motion='reduce',has_touch=width<768,is_mobile=width<768,timezone_id="Asia/Taipei",service_workers='block')
 p.set_default_timeout(22000)
 p.set_default_navigation_timeout(46000)
 p.on('pageerror',lambda x:errors.append('page '+str(x)[:230]))
 p.on('response',lambda x:errors.append('http '+x.url) if x.status>=400 else None)
 p.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
 p.on('dialog',lambda d:d.accept())
 def guard(r):
  if r.request.url.startswith((base,'data:','blob:','about:')):r.continue_()
  else:errors.append('external '+r.request.url[:80]);r.abort()
 p.route('**/*',guard)
 def click(selector):p.locator(selector).first.click()
 def btn(text):p.get_by_role('button',name=text,exact=True).first.click()
 def go(name):
  p.goto(base+'#'+name);p.wait_for_selector('html[data-vnexus-view="'+name+'"] main')
 def snap(name):
  p.evaluate('document.fonts.ready');p.wait_for_timeout(350)
  p.screenshot(path=out/(name+str(width)+'.png'))
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 try:
  go('home')
  p.wait_for_function('()=>window.__VN_ROLE__==="member" && window.__VN_READ__?.("vtubers").length')
  p.wait_for_selector('.nx-squad .sq-slot')
  assert p.locator('.nx-squad .sq-slot').count()==4
  snap('lobby')
  click('.nx-rtrack button.live')
  p.wait_for_selector('.nx-drawer[open]')
  snap('drawer')
  assert '近期開團紀錄' in p.locator('.nx-drawer').inner_text()
  click('.nx-drawer .nx-dcover button')
  btn('發起新組隊')
  p.wait_for_selector('#create-squad-modal')
  images=set()
  for label in ['派對合作','歌回接力','大型企劃','FPS 競技']:
   p.locator('.sq-select').get_by_text(label).click()
   images.add(p.locator('.sq-preview').evaluate('(el)=>getComputedStyle(el).backgroundImage'))
  assert len(images)==4 and 'none' not in images
  for n in [3,5,4]:
   p.locator('.sq-numbers').get_by_text(f'{n} 人',exact=True).click()
   assert p.locator('.sq-preview .sq-slot.vacant').count()==n-1
  snap('room')
  p.locator('#bulletin-form textarea').fill('測試新組隊流程')
  for i,off in enumerate([5,4]):
   p.locator('.sq-dates input').nth(i).fill((datetime.date.today()+datetime.timedelta(days=off)).isoformat())
   p.locator('.sq-dates select').nth(i).select_option('20:00')
  btn('發布揪團')
  p.wait_for_selector('#create-squad-modal',state='hidden')
  p.wait_for_function('()=>window.__VN_READ__("bulletins").some(x=>x.content==="測試新組隊流程" && x.collabSize==="3人" && x.image.includes("fps-"))')
  p.locator('.sq-row').filter(has_text='測試新組隊流程').get_by_text('編輯').click()
  p.wait_for_selector('#create-squad-modal')
  assert p.locator('.sq-preview .sq-slot.vacant').count()==3
  p.locator('.sq-numbers').get_by_text('5 人',exact=True).click()
  btn('儲存修改')
  p.wait_for_function('()=>window.__VN_READ__("bulletins").some(x=>x.content==="測試新組隊流程" && x.collabSize==="4人")')
  p.locator('.nx-tabs button').filter(has_text='歌回接力').first.click()
  assert '歌回' in p.locator('.sq-list').inner_text()
  print(width,'create, dynamic artwork & seats, publish/edit, filter PASS')
  if width<768:
   click('.ns-hamb');snap('burger');p.locator('.ns-short').get_by_text('尋找夥伴').click()
  else:click('button[data-route=grid]')
  p.wait_for_selector('.nx-wall .nx-creator')
  p.locator('.nx-searchline input').fill('#VN-0001')
  p.wait_for_selector('.nx-portrait-main')
  assert p.locator('.nx-creator').count()==1
  btn('交換名片');click('.nx-drawer .nx-dcover button')
  btn('清除篩選')
  p.locator('.nx-gameline').get_by_text('Minecraft').click()
  btn('晚間')
  p.wait_for_selector('.nx-creator')
  btn('進階篩選')
  p.wait_for_selector('.nx-advanced')
  snap('filter')
  print(width,'search code, drawer, two filters PASS')
  go('dashboard')
  p.wait_for_selector('.nx-preview')
  inp=p.locator('.nx-editor-shell form input[type=text]:visible').first
  inp.fill('測試即時名片')
  expect(p.locator('.nx-preview .nx-fields h2')).to_contain_text('測試即時名片')
  for i in range(4):
   p.locator('.nx-stepgrid button').nth(i).click()
   p.wait_for_timeout(180)
   assert p.locator('.nx-stepgrid button').nth(i).get_attribute('aria-current')=='step'
  click('.nx-guide summary');p.locator('.nx-guide label input').first.check()
  assert p.locator('.nx-guide label input').first.is_checked()
  print(width,'4 steps & checklist PASS',errors)
  assert not errors
 except Exception as e:
  print('ERR',p.url,errors,p.locator('body').inner_text()[:320])
  p.screenshot(path=out/('issue'+str(width)+'.png'))
  raise
 finally:browser.close()
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 out = Path(tmp)
 for w in sys.argv[2:] or [1280,390,320]:test(pw,int(w))
