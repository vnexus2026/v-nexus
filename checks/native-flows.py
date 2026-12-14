"""Run with scripts/check-native-beta.sh against fresh local emulator fixtures only."""
import os
from urllib.parse import urlsplit
from uuid import uuid4
from playwright.sync_api import expect, sync_playwright

site = "http://127.0.0.1:3415/"
allowed = (site, "http://127.0.0.1:9099/", "http://127.0.0.1:8080/")
errors = []
expect.set_options(timeout=12000)
paths = {"home": "", "grid": "partners/", "dashboard": "profile/", "status_wall": "stories/",
         "commission-board": "commissions/", "commissions": "creators/", "bulletin": "bulletin/",
         "admin": "admin/", "inbox": "inbox/", "messages": "messages/", "collabs": "collabs/",
         "articles": "articles/", "guide": "guide/"}


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def link(page, name):
    return page.get_by_role("link", name=name, exact=True)


def view(page, name):
    query = urlsplit(page.url).query
    if page.locator(".ns-staff").is_visible():
        link(page, "回到前台").click()
    if name in ("dashboard", "inbox", "messages", "collabs", "commissions", "guide"):
        button(page, "個人選單").click()
        menu = ".ns-menu-user"
    elif page.viewport_size["width"] < 900:
        button(page, "網站導覽").click()
        menu = ".ns-short"
    else:
        menu = ".ns-desktop"
    href = f"/{paths[name]}?{query}"
    page.locator(f'{menu} a[href="{href}"]').click()
    expect(page).to_have_url(site + href[1:])
    expect(page.locator("main")).to_have_attribute("data-vnexus-view", name)


def enter(browser, width, account, route):
    page = browser.new_page(viewport={"width": width, "height": 850})
    page.set_default_timeout(12000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", lambda req: req.continue_() if req.request.url.startswith(allowed) else req.abort())
    response = page.goto(f"{site}{paths[route]}?tester={account}")
    assert response.status == 200, page.url
    expect(page.locator("main")).to_have_attribute("data-vnexus-view", route)
    expect(page.locator("iframe, .ns-mode")).to_have_count(0)
    expect(page.locator("body")).not_to_contain_text("測試兔")
    page.locator("button.ns-login").click()
    return page


def check_layout(page):
    expect(page.locator('[role="alert"]')).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url
    if os.environ.get("VN_SCREEN_DIR"):
        name = urlsplit(page.url).path.split("/")[1] or "home"
        page.screenshot(path=f"{os.environ['VN_SCREEN_DIR']}/{page.viewport_size['width']}-{name}.png")


def flow(browser, width):
    token = str(uuid4())[:6]
    name = f"星貓 {token}"
    a = enter(browser, width, "member", "dashboard")
    nick = a.get_by_label("測試暱稱")
    nick.fill(name)
    a.get_by_label("自我介紹").fill("喜歡一起聯動")
    a.get_by_label("接案項目").select_option(label="繪圖")
    button(a, "儲存名片").click()
    submit = button(a, "提交認證")
    expect(submit).to_be_enabled()
    check_layout(a)
    submit.click()
    expect(a.locator("main")).to_contain_text("待審核")
    reviewer = enter(browser, width, "third-appointed", "admin")
    expect(reviewer.locator("main")).to_contain_text(name)
    button(reviewer, "通過認證").click()
    expect(a.locator("main")).to_contain_text("已通過")
    check_layout(reviewer)
    if width == 1440:
        new = enter(browser, width, "newcomer", "dashboard")
        expect(new.get_by_label("測試暱稱")).to_have_value("")
        new.get_by_label("測試暱稱").fill("新手測試")
        button(new, "儲存名片").click()
        expect(button(new, "提交認證")).to_be_enabled()
        view(new, "grid")
        button(new, f"查看 {name} 的名片").click()
        link(new.get_by_role("dialog"), "邀約聯動").click()
        assert urlsplit(new.url).path.endswith("/invite/"), new.url
        expect(new.get_by_label("私訊內容")).to_have_value("嗨！想邀請你一起聯動，方便聊聊主題和時間嗎？")
        button(new, "送出私訊").click()
        expect(new.locator(".nb-log")).to_contain_text("想邀請你一起聯動")
        link(a, "通知").click()
        expect(a.locator("main")).to_contain_text("新手測試 傳來私訊")
        view(reviewer, "messages")
        expect(reviewer.locator("main")).to_contain_text("還沒有對話")
        new.close()
        print("PASS: first card and first invite, unrelated reviewer has no thread", flush=True)
    reviewer.close()
    blocked = enter(browser, width, "member", "admin")
    expect(blocked.get_by_text("需要管理員權限")).to_be_visible()
    expect(button(blocked, "通過認證")).to_have_count(0)
    blocked.close()
    view(a, "dashboard")
    expect(nick).to_have_value(name)
    print(f"PASS {width}px: save card, reviewer-only approval, live result", flush=True)

    b = enter(browser, width, "other", "grid")
    peer = button(b, f"查看 {name} 的名片")
    peer.click()
    link(b, "私訊聊聊").click()
    if width == 1440:
        chat_url = b.url
        assert "/messages/" in chat_url and "#" not in chat_url, chat_url
        assert b.reload().status == 200
        expect(b).to_have_url(chat_url)
        expect(b.get_by_label("私訊內容")).to_have_count(0)
        b.locator("button.ns-login").click()
    msg = f"測試訊息 {token}"
    b.get_by_label("私訊內容").fill(msg)
    button(b, "送出私訊").click()
    expect(b.locator(".nb-log")).to_contain_text(msg)
    check_layout(b)
    link(a, "通知").click()
    a.locator(".nb-notice").filter(has_text="測試兔 傳來私訊").click()
    expect(a.locator(".nb-log")).to_contain_text(msg)
    a.get_by_label("私訊內容").fill("收到 "+token)
    button(a, "送出私訊").click()
    expect(b.locator(".nb-log")).to_contain_text("收到 "+token)
    link(b, "通知").click()
    button(b, "全部標為已讀").click()
    expect(button(b, "全部標為已讀")).to_be_disabled()
    print(f"PASS {width}px: two-way live messages and private inbox read state", flush=True)

    view(a, "status_wall")
    view(b, "status_wall")
    button(a, "發布即時狀態").click()
    a.get_by_label("動態內容").fill("今天一起玩 "+token)
    button(a, "發布動態").click()
    expect(b.locator("main")).to_contain_text("今天一起玩 "+token)
    check_layout(a)
    button(a, "移除動態").click()
    expect(b.locator("main")).not_to_contain_text("今天一起玩 "+token)
    print(f"PASS {width}px: publish and remove a story", flush=True)

    for key, create, publish, join, withdraw in [
        ("bulletin", "發起新組隊", "發布揪團", "報名揪團", "取消報名"),
        ("commission-board", "發布委託需求", "發布委託", "我要提案", "撤回提案"),
    ]:
        title = publish+token
        for p in [a,b]:
            view(p, key)
        button(a, create).click()
        dialog = a.get_by_role("dialog")
        dialog.get_by_label("標題", exact=True).fill(title)
        dialog.get_by_label("內容", exact=True).fill("測試活動")
        if key == "bulletin":
            dialog.get_by_label("聯動時間（選填）").fill("2032-01-01T12:30")
        button(dialog, publish).click()
        post = a.locator(".nb-listing").filter(has_text=title)
        other = b.locator(".nb-listing").filter(has_text=title)
        expect(other).to_be_visible()
        expect(button(other, "編輯")).to_have_count(0)
        button(post, "編輯").click()
        dialog.get_by_label("標題", exact=True).fill(title+" 更新")
        button(dialog, "儲存修改").click()
        expect(other).to_contain_text("更新")
        check_layout(a)
        button(other, join).click()
        expect(button(other, withdraw)).to_be_visible()
        check_layout(b)
        view(a, "inbox")
        expect(a.locator(".nb-notice").filter(has_text=title)).to_be_visible()
        view(a, "home")
        expect(a.locator("main")).to_contain_text(title)
        check_layout(a)
        if key == "bulletin":
            view(a, "collabs")
            expect(a.locator("main")).to_contain_text(title)
        view(a, key)
        button(other, withdraw).click()
        expect(button(other, join)).to_be_visible()
        a.once("dialog", lambda d: d.accept())
        button(post, "下架").click()
        expect(other).to_have_count(0)
        button(a, "我的貼文").click()
        expect(a.get_by_role("heading",name=title+" 更新 · 已下架",exact=True)).to_be_visible()
        print(f"PASS {width}px: {key} create/edit/respond/withdraw/archive and visibility", flush=True)

    for target in ("commissions", "articles", "guide", "dashboard"):
        view(a, target)
        check_layout(a)
    nick.fill(name+" 更新")
    button(a, "儲存名片").click()
    expect(a.locator("main")).to_contain_text("尚未送審")
    button(a, "個人選單").click()
    button(a, "登出").click()
    expect(a).to_have_url(site+"partners/?tester=member")
    expect(a.locator("button.ns-login")).to_be_visible()
    expect(a.locator("body")).not_to_contain_text(name)
    expect(a.locator("body")).not_to_contain_text(msg)
    a.close()
    b.close()
    outsider = enter(browser, width, "unlisted", "grid")
    expect(outsider.get_by_role("alert")).to_contain_text("尚未加入測試白名單")
    expect(outsider.locator("body")).not_to_contain_text(name)
    outsider.close()
    assert not errors, errors
    print(f"PASS {width}px: changed card loses badge, sign-out, unlisted account", flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"))
    try:
        for width in (1440,390):
            flow(browser,width)
    except Exception:
        print("Browser errors:", errors)
        for context in browser.contexts:
            for page in context.pages:
                print(page.url, page.locator("body").inner_text()[:700])
        raise
    finally:
        browser.close()
