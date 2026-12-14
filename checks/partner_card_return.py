"""Desktop and mobile-width regression test for directory card history."""
import os
import re
from playwright.sync_api import expect, sync_playwright

base = 'http://127.0.0.1:3412/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'))
    for width in (1440, 390):
        page = browser.new_page(viewport={'width': width, 'height': 850})
        page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
        page.goto(base)
        if width < 900:
            page.get_by_role('button', name='網站導覽', exact=True).click()
        page.get_by_role('button', name='尋找夥伴', exact=True).filter(visible=True).first.click()
        directory = page.get_by_role('heading', name='尋找夥伴', exact=True)
        expect(directory).to_be_visible()
        card = page.locator('.nx-wall article').first
        expect(card).to_be_visible()
        name = card.get_by_role('heading').first.inner_text()
        search = page.get_by_role('searchbox', name='搜尋夥伴')
        search.fill(name)
        expect(card).to_contain_text(name)
        dialog = page.get_by_role('dialog', name=re.compile('的角色名片'))
        card.get_by_role("button",name=re.compile("查看 .* 的名片")).click()
        expect(dialog).to_be_visible()
        page.go_back()
        expect(dialog).not_to_be_visible()
        expect(directory).to_be_visible()
        expect(search).to_have_value(name)
        page.go_forward()
        expect(dialog).to_be_visible()
        dialog.get_by_role('button', name='關閉名片').click()
        expect(dialog).not_to_be_visible()
        expect(search).to_have_value(name)
        card.get_by_role("button",name=re.compile("查看 .* 的名片")).click()
        dialog.get_by_role('button', name='前往完整公開名片').click()
        back = page.get_by_role('button', name='返回尋找夥伴')
        expect(back).to_be_visible()
        back.click()
        expect(directory).to_be_visible()
        expect(search).to_have_value(name)
        card.get_by_role("button",name=re.compile("查看 .* 的名片")).click()
        dialog.get_by_role('button', name='前往完整公開名片').click()
        expect(back).to_be_visible()
        page.go_back()
        expect(directory).to_be_visible()
        expect(dialog).not_to_be_visible()
        expect(search).to_have_value(name)
        print(f'PASS {width}px: close, browser back/forward, and full-profile return retain directory and search')
        page.close()
    browser.close()
