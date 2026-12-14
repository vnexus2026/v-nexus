# V-Nexus 2.0：獨立 Firebase 接線驗收
僅驗 Auth → Firestore 的最小垂直流程。現行 UI 預覽仍是純模擬；約定不把此 Draft PR 合併至 main，不覆蓋正式 Rules。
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
