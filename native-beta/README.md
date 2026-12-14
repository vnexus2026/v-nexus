# V-Nexus 2.0 原生整合 Beta

基準為 `dot/v2-beta-candidate` 的 `21ab0088`。使用 `scripts/build-native-beta.sh`，輸出到 `dist-native-beta`。舊示範頁與內嵌版保留作回歸比對。原生入口在建置時選用 `native-beta/App.jsx` 及共用的 `nexus/` 介面元件，建置檢查阻止舊模擬資料與模擬登入進入原生頁。獨立的 Firebase adapter 僅連接本機模擬器或指定 Staging 網域。正式環境建置仍封鎖。

## 新版網址

每個主頁面都有自己的 HTML 入口及標題。直接貼上網址或另開分頁可載入同一個頁面。同一分頁內的一般點擊使用瀏覽器歷史紀錄切換內容，保留測試登入與名片篩選。舊書籤會在瀏覽器內轉成新路徑，不會多留一筆跳轉紀錄。

| 頁面 | 網址 | 可沿用的舊書籤 |
| --- | --- | --- |
| 大廳 | `/` | `#home` |
| 尋找夥伴 | `/partners/` | `#grid` |
| 24H 動態牆 | `/stories/` | `#status_wall` |
| 揪團佈告欄 | `/bulletin/` | `#bulletin` |
| 委託佈告欄 | `/commissions/` | `#commission-board` |
| 技術創作者專區 | `/creators/` | `#commissions` |
| 聯動時間表 | `/collabs/` | `#collabs` |
| VTuber 寶典 | `/articles/` | `#articles` |
| 聯動小技巧 | `/guide/` | `#guide` |
| 管理名片 | `/profile/` | `#dashboard` |
| 角色名片 | `/profile/{uid}/` | `#profile/{uid}` |
| 站內通知 | `/inbox/` | `#inbox` |
| 私訊列表與對話 | `/messages/`、`/messages/{uid}/` | `#messages`、`#messages/{uid}` |
| 邀約草稿 | `/messages/{uid}/invite/` | `#messages/{uid}/invite` |
| 管理後台 | `/admin/` | `#admin` |

路徑和舊網址對照由 `native-beta/routes.mjs` 管理。`vercel.json` 只重寫角色名片、個別對話和邀約草稿。部署時請將 `dist-native-beta` 放在網域根目錄，保留這三條規則及 `404.html`。請勿將所有網址重寫到首頁，以免遺失的圖片或程式回傳 HTML。舊版示範與內嵌驗收頁維持原本導覽以供比對。

## 本機驗收

依賴沿用專案 CI 的 Node.js 22、Java 21、Python 3、Playwright 1.52.0 與 Chromium。請在專案根目錄執行。每次測試使用全新的本機模擬器，測試腳本建立虛構資料及測試審核員。純前端頁面不需正式金鑰。

```sh
npm ci --ignore-scripts
npm run build:demo
node --test integration/target.test.mjs native-beta/routes.test.mjs
node checks/native-build.mjs
bash scripts/build-native-beta.sh emulator
npm exec --yes --package=firebase-tools@15.39.0 -- firebase emulators:exec --only auth,firestore --project demo-vnexus --config integration/firebase.json 'bash scripts/check-native-beta.sh'
```

測試會啟動本機 3414 和 3415 兩個頁面。使用系統 Chromium 時可先設定 `CHROMIUM_EXECUTABLE`。本機手動操作可改用以下方式，在三個終端依序執行。測試頁的登入鍵只會登入模擬器。

```sh
npm exec --yes --package=firebase-tools@15.39.0 -- firebase emulators:start --only auth,firestore --project demo-vnexus --config integration/firebase.json
# 等待模擬器就緒後，一次性建立測試資料
node integration/emulator-check.mjs
npm run preview:native
```

使用分開的瀏覽器情境開啟以下網址。測試站只在記憶體保留登入狀態，重新整理或另開分頁須重新登入。登入後會顯示網址指定的內容。Staging 建置會剔除測試帳號選擇程式，網址參數無法賦予權限。

| 本機網址 | 操作 |
| --- | --- |
| http://127.0.0.1:3415/profile/ | 一般會員編輯名片、提交認證 |
| http://127.0.0.1:3415/profile/?tester=newcomer | 首次建立名片 |
| http://127.0.0.1:3415/partners/?tester=other | 搜尋、私訊、參與揪團與委託 |
| http://127.0.0.1:3415/admin/?tester=third-appointed | 審核其他帳號的名片 |
| http://127.0.0.1:3415/partners/?tester=unlisted | 核對未列入白名單的拒絕畫面 |

## 本版範圍

- **名片**支援暱稱、類型、簡介、平台、時段與接案項目。搜尋及篩選僅比對已載入的 20 張名片及本人名片。收藏隨分頁及帳號分開保存。測試站未提供個人圖片上傳。
- **名片審核**由具獨立授權的審核員處理。以伺服器的名片更新時間識別送審版本，改動後需重新送審。測試認證不代表正式會員權限。後台目前只開放名片審核。
- **揪團與委託**各顯示最近 20 筆發布中或本人貼文。作者可修改、下架。參與者可登記及撤回意願。揪團席次含團主，委託最多 5 人提案，細節用私訊討論，沒有金流。排定時間的公開揪團會出現在行程表。
- **動態**每人一則，發布即覆蓋。一般動態在畫面顯示 24 小時，含 🔴 的直播動態顯示 3 小時。到期不自動刪除伺服器文件，作者可在顯示期間移除。只放虛構內容。
- **私訊**每人載入最多 20 個對話，每個對話顯示最新 30 則文字訊息。邀約為可修改的私訊草稿，須按送出才會傳送。無附件、群組或端對端加密。
- **站內通知**依目前載入的私訊末則、本人招募與委託的名單變更、本人認證結果即時整理。全部已讀時間只允許本人存取。未啟用裝置推播、電子郵件或永久通知歷史。
- **尚未驗證**實際 Google 彈窗、雲端規則及索引、實體裝置、正式資料及舊站自訂名片代稱與測試 UID 的對應。寶典目前提供站內指南，其他內容管理、完整舊站後台等仍待逐項比對。請勿將此版直接作為正式站。

## 下一輪受保護 Staging 驗收

1. 先核對現有獨立 Staging 的設定、規則和索引，保存可回退版本。逐項比對 `integration/firestore.rules` 和 `integration/firestore.indexes.json` 的差異，只在核准的獨立測試專案套用並等候索引就緒。不得把測試規則套用到主站。
2. 以兩個受邀測試帳號、另外一位測試審核員與非白名單帳號驗收。沿用 `integrationTesters/{uid}`，明確設為 `enabled: false` 即拒絕存取。審核員還須在 `stagingReviewers/{uid}` 具備 `enabled: true`，不得由網頁自行授權。
3. 依 `integration/README.md` 設定專用 Origin 和 Firebase Web App 參數。受保護的 Preview 建置使用 `bash scripts/build-native-beta.sh staging`，輸出目錄為 `dist-native-beta`。網址須與設定值完全相同。勿啟用正式站自動部署。
4. 驗證登入、切換帳號、登出、跨裝置資料讀回及上述流程。確認正常會員無審核權限、第三人無法查看他人對話。記錄瀏覽器、版本及人工結果。回退前端不會回復資料庫寫入。
5. 在受保護的網域分別直接開啟名片、對話與邀約網址，測試重新整理、另開分頁、舊書籤、上一頁及下一頁。確認遺失的資源仍回傳 HTTP 404。
