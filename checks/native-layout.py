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
        for page,url in ((b,base+'#grid'),(w,native+'#grid')):
            page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(local) else route.abort())
            page.goto(url)
            expect(page.get_by_role('heading',name='尋找夥伴',exact=True)).to_be_visible()
            expect(page.locator('.nx-wall article').first).to_be_visible()
        expect(w).to_have_url(native+'partners/')
        expect(w).to_have_title('尋找夥伴｜V-Nexus')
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
        profile=drawer.get_by_role('link',name='前往完整公開名片')
        href=profile.get_attribute('href')
        assert re.fullmatch(r'/profile/[a-zA-Z0-9_-]+/',href),href
        if width==1440:
            with w.context.expect_page() as new_page:
                profile.click(modifiers=['Control'])
            tab=new_page.value
            expect(tab).to_have_url(native+href[1:])
            expect(tab.locator('button.ns-login')).to_be_visible()
            expect(tab.locator('body')).not_to_contain_text('測試兔')
            tab.locator('button.ns-login').click()
            expect(tab.get_by_role('heading',name='測試兔',level=1)).to_be_visible()
            assert tab.reload().status==200
            expect(tab.locator('button.ns-login')).to_be_visible()
            expect(tab).to_have_url(native+href[1:])
            tab.close()
            expect(drawer).to_be_visible()
        profile.click()
        expect(w).to_have_url(native+href[1:])
        expect(w).to_have_title('角色名片｜V-Nexus')
        back=w.get_by_role('link',name=re.compile('返回尋找夥伴'))
        expect(back).to_be_visible()
        back.click()
        expect(w).to_have_url(native+'partners/')
        expect(search).to_have_value('測試兔')
        expect(w.locator('iframe')).to_have_count(0)
        w.get_by_role('link',name='V-Nexus 首頁').click()
        expect(w).to_have_url(native)
        expect(w).to_have_title('大廳總覽｜V-Nexus')
        w.get_by_role('link',name='V-Nexus 首頁').click()
        w.go_back()
        expect(w).to_have_url(native+'partners/')
        expect(search).to_have_value('測試兔')
        w.go_forward()
        expect(w).to_have_url(native)
        w.goto(native+'#commission-board')
        expect(w).to_have_url(native+'commissions/')
        w.goto(native+'?tester=other#commissions')
        expect(w).to_have_url(native+'creators/?tester=other')
        w.goto(native+'#home')
        expect(w).to_have_url(native)
        expect(w.locator('a[href*="#"]')).to_have_count(0)
        if width==1440:
            for path in ('partners', 'stories/', 'bulletin/', 'commissions/', 'profile/', 'inbox/',
                         'admin/', 'collabs/', 'creators/', 'guide/', 'articles/', 'messages/',
                         'profile/abc-123', 'messages/abc-123/', 'messages/abc-123/invite/'):
                response=w.request.get(native+path,headers={'Accept':'text/html'})
                assert response.status==200 and 'src="/assets/' in response.text(),path
            for path in ('assets/missing.js', 'profile/missing.css', 'messages/abc/invalid/', 'not-a-page/'):
                assert w.request.get(native+path).status==404,path
            assert w.goto(native+'not-a-page/').status==404
            expect(w.get_by_role('heading',name='找不到這個頁面')).to_be_visible()
            w.get_by_role('link',name='回到大廳').click()
            expect(w).to_have_url(native)
            print('PASS: static pages, direct links, missing assets and 404 recovery')
        print(f'PASS {width}px: old bookmarks, page titles, clean links, browser history')
        print(f'PASS {width}px: original header, heading, filters, card grid; native staging card and return')
        b.close(); w.close()
    browser.close()
