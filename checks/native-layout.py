"""Compare the untouched layout anchor geometry before turning on staging data."""
import re
import os
from playwright.sync_api import expect, sync_playwright

base='http://127.0.0.1:3414/'
native='http://127.0.0.1:3415/'
local=(base,native,'http://127.0.0.1:9099/','http://127.0.0.1:8080/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    for width in (1440,390):
        b,w=[browser.new_page(viewport={'width':width,'height':850}) for _ in range(2)]
        for page,url in ((b,base),(w,native)):
            page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(local) else route.abort())
            page.goto(url+'#grid')
            expect(page.get_by_role('heading',name='尋找夥伴',exact=True)).to_be_visible()
            expect(page.locator('.nx-wall article').first).to_be_visible()
        for selector in ('header.ns-top','.nx-pagehead','.nx-searchline','.nx-wall'):
            a,c=[p.locator(selector).first.bounding_box() for p in (b,w)]
            for key in ('x','y','width'):
                assert abs(a[key]-c[key])<2, (width,selector,key,a,c)
        expect(w.locator('iframe')).to_have_count(0)
        w.locator('button.ns-login[title="Google 登入"]').click()
        card=w.get_by_role('button',name='查看 測試兔 的名片')
        expect(card).to_be_visible(timeout=15000)
        search=w.get_by_role('searchbox',name='搜尋夥伴')
        search.fill('測試兔')
        expect(w.locator('.nx-wall article')).to_have_count(1)
        card.click()
        drawer=w.get_by_role('dialog',name='測試兔 的角色名片',exact=True)
        expect(drawer).to_be_visible()
        w.go_back()
        expect(drawer).not_to_be_visible()
        expect(search).to_have_value('測試兔')
        w.go_forward()
        expect(drawer).to_be_visible()
        drawer.get_by_role('button',name='前往完整公開名片').click()
        back=w.get_by_role('button',name=re.compile('返回尋找夥伴'))
        expect(back).to_be_visible()
        back.click()
        expect(search).to_have_value('測試兔')
        expect(w.locator('iframe')).to_have_count(0)
        print(f'PASS {width}px: original header, heading, filters, card grid; native staging card and return')
        b.close(); w.close()
    browser.close()
