"""Smoke-test the real SDK UI against the two local Firebase emulators."""
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    executable = os.environ.get("CHROMIUM_EXECUTABLE")
    b = pw.chromium.launch(executable_path=executable, args=["--disable-background-networking"])
    try:
        for width in (1440, 390):
            p = b.new_page(viewport={"width": width, "height": 800})
            p.route("**/*", lambda req: req.continue_() if req.request.url.startswith((
                "http://127.0.0.1:4181/", "http://127.0.0.1:9099/", "http://127.0.0.1:8080/"
            )) else req.abort())
            p.goto("http://127.0.0.1:4181/")
            expect(p.get_by_text("本機模擬器：demo-vnexus")).to_be_visible()
            p.get_by_role("button",name="登入測試帳號").click()
            expect(p.locator("#status")).to_contain_text("已登入")
            p.get_by_role("button",name="測試寫入並讀回").click()
            expect(p.locator("#status")).to_contain_text("由伺服器讀回")
            expect(p.get_by_role("heading",name="VTuber 測試名片")).to_be_visible()
            p.get_by_label("測試暱稱").fill(f"假名片 {width}")
            p.get_by_label("創作類型").select_option("音樂")
            p.get_by_label("簡短介紹").fill("只用假資料。")
            p.get_by_role("button",name="儲存我的測試名片").click()
            expect(p.locator("#cards-status")).to_contain_text("已儲存")
            expect(p.locator("#card-list")).to_contain_text(f"假名片 {width}・音樂（我的名片）")
            p.reload()
            p.get_by_role("button",name="登入測試帳號").click()
            expect(p.get_by_label("測試暱稱")).to_have_value(f"假名片 {width}")
            heading = f"測試招募 {width}"
            p.get_by_label("貼文標題").fill(heading)
            p.get_by_label("貼文內容").fill("僅供 Staging 測試")
            p.get_by_role("button",name="發布測試貼文").click()
            expect(p.locator("#bulletin-status")).to_contain_text("已發布")
            expect(p.locator("#bulletin-list")).to_contain_text(heading)
            p.get_by_role("button",name="編輯 "+heading,exact=True).click()
            p.get_by_label("貼文標題").fill(heading+" 已更新")
            p.get_by_role("button",name="儲存編輯").click()
            expect(p.locator("#bulletin-status")).to_contain_text("已儲存編輯")
            p.once("dialog", lambda dialog: dialog.accept())
            p.get_by_role("button",name="下架 "+heading+" 已更新",exact=True).click()
            expect(p.locator("#bulletin-status")).to_contain_text("已下架")
            expect(p.locator("#bulletin-list")).not_to_contain_text(heading)
            expect(p.locator("#bulletin-mine")).to_contain_text("已下架")
            p.get_by_label("測試收件人").select_option(label="測試兔")
            p.get_by_role("button",name="開啟一對一對話",exact=True).click()
            expect(p.get_by_role("heading",name="與 測試兔 的測試私訊")).to_be_visible()
            p.get_by_label("測試訊息",exact=True).fill(f"私訊測試 {width}")
            p.get_by_role("button",name="送出測試訊息",exact=True).click()
            expect(p.locator("#dm-status")).to_contain_text("已送出")
            expect(p.locator("#dm-messages")).to_contain_text(f"私訊測試 {width}")


            p.get_by_role("button",name="登出").click()
            expect(p.locator("#status")).to_contain_text("尚未登入")
            p.close()
            print(f"PASS {width}px: sign-in, server readback, card save and reload, bulletin create/edit/archive, DM send/readback, sign-out.")
    finally:
        b.close()
