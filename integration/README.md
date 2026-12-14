# V-Nexus 2.0：獨立 Firebase 接線驗收
驗 Auth → Firestore，及只使用 Staging 假資料的 VTuber 名片。現行 UI 預覽仍是純模擬；約定不把此 Draft PR 合併至 main，不覆蓋正式 Rules。
## 本機驗收
從 repo 根目錄執行 `npm ci`。終端 A 執行
`firebase emulators:start --only auth,firestore --project demo-vnexus --config integration/firebase.json`。
終端 B 執行 `node --test integration/target.test.mjs` 與 `node integration/emulator-check.mjs`：
測試會在本機建立虛構帳號／白名單並檢查拒絕案例。執行 `npx vite --config integration/vite.config.mjs --mode emulator`，打開本機 4181，點登入再點寫入讀回。
## 雲端驗收（待獨立專案與權限）
1. 使用新建 **Spark** Firebase 專案，ID 以 `vnexus-staging-` 開頭。不要從既有專案複製資料或 IAM；不開 Analytics、Storage、Functions、寄信或推播。
2. 啟用 Firestore Native／鎖定模式和 Google 登入；註冊 Web App。設定測試專用 Vercel Origin 的 Auth 授權網域，不加正式網址。Vercel 使用受保護的獨立預覽，不修改正式專案的變數。
3. 僅對新專案套用此路徑的規則。首次以測試 Google 帳號登入後，從 Staging Authentication 取得該測試帳號 UID；只在 **Staging** Firestore Console 建立 `integrationTesters/{uid}`，欄位任意或 `enabled: true`。測試記錄單帳號單文件，不允許列舉、跨人讀寫或自加白名單。第二個非白名單帳號須驗證操作被拒絕。
4. Vercel 專用預覽設定 `VITE_VNEXUS_STAGING_PROJECT_ID`、`VITE_VNEXUS_STAGING_AUTH_DOMAIN`、`VITE_VNEXUS_STAGING_WEB_API_KEY`、`VITE_VNEXUS_STAGING_APP_ID`、`VITE_VNEXUS_STAGING_ORIGIN`，建置 `npx vite build --config integration/vite.config.mjs --mode staging`，輸出 `dist-integration`。不使用服務帳號 JSON、不把金鑰或測試帳號憑證提交到 GitHub。
5. 驗收真實 Google 登入、允許名單與拒絕名單、伺服器讀回。之後再逐條接名片、佈告欄與私訊，未遷移的功能維持模擬。禁止用 production 資料或規則來讓測試通過。

## VTuber 測試名片
只開放白名單測試帳號讀取及查詢，查詢每次最多 20 筆。測試帳號只能建立或編輯自己 UID 的文件，表單支援測試暱稱、創作類型、簡介。不含頭像上傳、正式會員資料、名片認證或管理功能。既有 `integrationChecks` 煙霧測試不變。

## Staging 佈告欄
白名單帳號能讀取發布貼文，各帳號只能新增、編輯及下架自己的貼文。下架後只有作者能讀回其下架紀錄，不提供恢復上架或刪除。不接正式佈告欄、私訊、通知或附件，不使用真實會員資料。本版列表最多 15 筆，尚未做分頁或完整搜尋。

## Staging 一對一私訊
兩個 Staging 白名單帳號各建一張假名片後，可以選擇對方、建立一對一對話、傳送文字。只有固定的兩名成員能列出／讀取對話及訊息；伺服器要求發送者是自己。測試版只有純文字、手動刷新與最近 30 則，不支援附件、刪除、群組或推播。不接正式私訊，不保證對雲端管理員保密。三帳號的隔離先於本機 Firebase Emulator 驗證；雲端驗收需要第二個核准的測試帳號。

## 尋找夥伴：獨立資料的第一段整合
這個入口只讀 Staging 白名單可見的測試名片（最多 12 筆，另含自己的名片），沿用候選版的名片樣式。搜尋支援暱稱、類型及介紹；關閉名片或用瀏覽器返回時，保留原搜尋。沒有假資料替代、正式後端或新增權限。仍未把完整大廳、佈告欄與私訊整合進新版版型。

## 新版佈告欄
同一個受保護預覽具備「發布中／我的貼文」、依標題或內容搜尋與手機版貼文卡。搜尋只比對已讀取的最多 15 筆，不是全站搜尋。沿用原 Staging 集合及規則，僅作者能編輯或下架，無附件、報名、推播、正式資料或新增收費服務。

## 同站整合 Beta
大廳使用新版共用主視覺元件，導覽可切換大廳、尋找夥伴、佈告欄與私訊，不重載頁面或重新登入。所有真實讀寫仍由原 Staging 白名單與規則控制。尚未整合的 24H 動態、委託、認證後台及通知不放入可操作導覽，避免與正式功能混淆。此版本仍不允許 Production 建置。

## 完整介面驗收入口
使用原完整介面作為同站外層。找夥伴、名片管理、佈告欄和私訊載入同網域的獨立 Staging 功能區；同一頁切換不會重新認證。其餘舊版功能保留示範狀態，沒有接正式服務。原介面與後台示範的網路限制不解除，只有功能區經獨立的正式建置封鎖和 Staging 設定檢查。

## 原版面原生接線（`native-staging`）
不嵌入測試頁、不用 iframe 顯示功能、不換 CSS。原本的登入鍵與尋找夥伴流程接讀獨立 Staging 名片；原卡片、抽屜、完整名片仍由主頁 React 元件呈現。不開啟任何新 Firestore 規則，不把測試會員設定成管理員。尚未接原頁編輯、佈告欄與私訊的讀寫，其他原版面仍是示範。驗收時以 `checks/native-layout.py` 核對桌面和手機寬度的導覽、標題、搜尋列、名片網格與返回。
