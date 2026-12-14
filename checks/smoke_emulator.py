"""Exercise the current preview only, with all external requests blocked.

Run with python3 -u checks/smoke_emulator.py [port] [viewport width]
"""
import shutil
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlsplit
import re, sys

port = int(sys.argv[1]) if len(sys.argv)>1 else 3412
width = int(sys.argv[2]) if len(sys.argv)>2 else 1440
base = f'http://127.0.0.1:{port}/'
errors = []

def guard(route):
    url = route.request.url
    if not url.startswith(base) and urlsplit(url).scheme not in {'about','blob','data'}:
        errors.append('Blocked non-local request ' + urlsplit(url).netloc)
        return route.abort()
    return route.continue_()

def verify(pg):
    def goto(view):
        pg.goto(base + '#' + view)
        pg.wait_for_function("v => document.documentElement.dataset.vnexusView===v", arg=view.split('/')[0])
        assert pg.evaluate("window.__VN_ROLE__") == 'member'
    def act(l):
        locator = l.first
        if width<650: locator.tap()
        else: locator.click()
    def click(text):
        act(pg.locator('button:visible').filter(has_text=re.compile(r'^\s*'+re.escape(text)+r'\s*$')))
    def check(name,expr):
        pg.wait_for_function("(name) => window.__VN_READ__(name).some(x=>"+expr+")",arg=name)
    def report(label):
        print('PASS',width,label,flush=True)
    goto('home')
    pg.wait_for_function("()=>window.__VN_READ__?.('vtubers')?.length>=24")
    act(pg.get_by_role('button',name=re.compile('功能回饋')))
    pg.locator('textarea[maxlength="800"]').fill('預覽回饋測試')
    click('送出回報')
    check('feedback_reports',"x.message==='預覽回饋測試' && x.userId==='demo-member' && x.status==='open'")
    report('member feedback saved to local admin queue')

    goto('status_wall')
    act(pg.locator('button:visible').filter(has_text='幫推'))
    check('vtubers',"x.statusReactions?.fire?.includes('demo-member')")
    act(pg.locator('button[title="查看留言"]:visible'))
    fg=pg.get_by_placeholder(re.compile('留言回應'))
    fg.fill('預覽留言測試')
    fg.press('Enter')
    expect(pg.get_by_text('預覽留言測試',exact=True)).to_be_visible()
    check('artifacts/v-nexus-official/public/data/vtubers/demo-guest-2/status_comments',"x.text==='預覽留言測試'")
    pg.get_by_placeholder('現在想找人做什麼？').fill('周末來玩雙人解謎')
    click('發布')
    check('vtubers',"x.id==='demo-member' && x.statusMessage==='周末來玩雙人解謎' && x.statusMessageExpiresAt-x.statusMessageUpdatedAt===86400000")
    report('react, comment, publish 24h status')

    goto('commission-board')
    click('我想接案')
    check('commission_requests',"x.id==='request-0' && x.applicants.includes('demo-member')")
    click('取消接案意願')
    check('commission_requests',"x.id==='request-0' && !x.applicants.includes('demo-member')")
    click('發布委託需求')
    pg.get_by_placeholder(re.compile('想找可愛風格')).fill('預覽委託')
    pg.get_by_placeholder(re.compile('簡單描述')).fill('委託需求說明')
    click('發布需求')
    check('commission_requests',"x.title==='預覽委託' && x.userId==='demo-member'")
    expect(pg.get_by_text('預覽委託',exact=True)).to_be_visible()
    report('commission apply, cancel, create, render')

    goto('bulletin')
    click('我想參加')
    check('bulletins',"x.id==='team-0' && x.applicants.includes('demo-member')")
    click('收回意願')
    check('bulletins',"x.id==='team-0' && !x.applicants.includes('demo-member')")
    check('notifications',"x.type==='bulletin_apply' && x.userId==='demo-guest-1'")
    report('recruitment interest, local notification, withdraw')

    goto('profile/demo-beni')
    act(pg.locator('[title="推薦這張名片"]'))
    check('vtubers',"x.id==='demo-guest-1' && x.likedBy.includes('demo-member')")
    click('私訊聊聊')
    chat=pg.locator('.vnexus-floating-chat')
    text='只在本機示範的訊息'
    chat.locator('input').fill(text)
    act(chat.get_by_role('button',name='送出'))
    check('artifacts/v-nexus-official/public/data/chat_rooms/demo-guest-1_demo-member/messages',"x.text==='只在本機示範的訊息' && x.senderId==='demo-member'")
    check('chat_rooms',"x.id==='demo-guest-1_demo-member' && x.lastMessage==='只在本機示範的訊息'")
    expect(chat.get_by_text(text)).to_be_visible()
    act(chat.locator('[aria-label="關閉聊天室"]'))
    report('recommendation, direct conversation, local live message')

    goto('inbox')
    click('可以試試')
    check('notifications',"x.id==='inbox-0' && x.handled")
    check('notifications',"x.type==='brave_response' && x.fromUserId==='demo-member'")
    click('全部標示為已讀')
    pg.wait_for_function("()=>window.__VN_READ__('notifications').filter(x=>x.userId==='demo-member').every(x=>x.read)")
    report('brave invite response, mark all as read')

    goto('articles')
    click('寫文章')
    pg.get_by_placeholder(re.compile('吸引人的標題')).fill('預覽投稿')
    pg.get_by_placeholder(re.compile('在此輸入文章內容')).fill('## 示範文章\n從本機會員送到本機後台')
    click('送出審核')
    check('articles',"x.title==='預覽投稿' && x.status==='pending'")
    expect(pg.get_by_text('預覽投稿',exact=True)).to_be_visible()
    report('submit article and render pending list')

    pg.goto(base+'?role=admin#admin')
    pg.wait_for_function("()=>window.__VN_ROLE__==='admin' && window.__VN_READ__")
    check('feedback_reports',"x.message==='預覽回饋測試'")
    check('articles',"x.title==='預覽投稿' && x.status==='pending'")
    check('vtubers',"x.id==='demo-member' && x.statusMessage==='周末來玩雙人解謎'")
    report('admin demo sees this tab’s article, status and feedback')
    assert not errors,errors

if __name__=='__main__':
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=shutil.which('chromium'), headless=True, args=['--disable-background-networking'])
        pg=b.new_page(viewport={'width':width,'height':900},is_mobile=width<650,has_touch=width<650,reduced_motion='reduce',service_workers='block')
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: print('CONSOLE',m.text[:150]) if m.type=='error' else None)
        pg.on('dialog',lambda d: (print('dialog',d.message[:100]),d.accept()))
        pg.route('**/*',guard)
        pg.set_default_timeout(22000)
        pg.set_default_navigation_timeout(45000)
        try:
            verify(pg)
        except Exception as e:
            print('ERROR',pg.url, errors,pg.locator('body').inner_text()[-380:],flush=True)
            raise
        finally:
            b.close()
