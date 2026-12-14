# V-Nexus 開發版驗收

在專案根目錄執行。需要 Node.js、Python 3.10 以上及 Python 版 Playwright，瀏覽器使用系統 Chromium 或 Playwright 安裝的 Chromium。

```sh
npm ci
python3 checks/parity.py --base f883282
npm run build:demo
python3 -m http.server 3412 --bind 127.0.0.1 --directory dist-demo
```

保留伺服器，在另一個終端機執行以下測試。

```sh
python3 checks/smoke_emulator.py 3412 1440
python3 checks/smoke_emulator.py 3412 390
python3 checks/tactical.py 3412 1280 390 320
python3 checks/admin_smoke.py
```

戰術大廳的測試涵蓋開房、換圖、席次、招募修改、名片抽屜、篩選、四步驟認證表單以及即時名片預覽。測試頁面對應 /、/partners/、/stories/、/collab/、/commissions/、/profile/。

上述示範預覽僅使用虛構角色與測試內容，不含原站會員名片快照。使用根目錄進入會員預覽，使用 /admin/ 進入後台。右上「預覽」可切換身分，同一分頁可用模擬資料走完投稿和審核。模擬信箱驗證碼為 123456。

parity.py 以語法樹比對舊版的處理函式、頁面、欄位和服務呼叫。導覽和顯示元件移動時可能有差異，這些項目仍需人工檢查。上述瀏覽器測試只對本機的 dist-demo 執行，封鎖外部網路請求。它們不涵蓋正式 Google 登入、Firebase 資料庫規則、寄信、推播或即時平台統計。

## 原生整合 Beta 驗收

上方舊版示範使用 `npm run build:demo`，輸出至 `dist-demo`。`npm run build:beta` 仍為示範模式。這個分支拒絕 Vercel Production 建置。

原生版改用 `bash scripts/build-native-beta.sh emulator` 或獨立測試站的 `staging` 模式，輸出至 `dist-native-beta`。本機使用 `npm run preview:native` 套用名片和對話網址的重寫規則。請參考[頁面網址、測試環境及帳號說明](../native-beta/README.md)。`native-layout.py` 比對版面、舊網址、另開分頁及返回行為，`native-flows.py` 透過導覽連結驗證多帳號讀寫與角色隔離。兩者均不使用正式資料。
