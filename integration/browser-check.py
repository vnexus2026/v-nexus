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
            expect(p.get_by_role("status")).to_contain_text("已登入")
            p.get_by_role("button",name="測試寫入並讀回").click()
            expect(p.get_by_role("status")).to_contain_text("由伺服器讀回")
            p.get_by_role("button",name="登出").click()
            expect(p.get_by_role("status")).to_contain_text("尚未登入")
            p.close()
            print(f"PASS {width}px: sign-in, Firestore server readback, sign-out.")
    finally:
        b.close()
