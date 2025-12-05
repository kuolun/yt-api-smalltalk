# 🚀 快速開始指南

## 第一次使用？跟著這 5 步驟走！

### 步驟 1：安裝依賴
```bash
npm install
```

### 步驟 2：設定環境變數
複製 `.env.example` 並重新命名為 `.env`，然後填入你的 API 金鑰：

```env
YOUTUBE_API_KEY=你的YouTube_API金鑰
GEMINI_API_KEY=你的Gemini_API金鑰
GOOGLE_CREDENTIALS_PATH=./youtube-small-talk-83fc8f2f0ec3.json
GOOGLE_SHEETS_ID=你的Google_Sheets_ID
PLAYLIST_ID=PL45a1lc7-gwsz8_Nt7Ao9BFavZBrz2FGK
```

### 步驟 3：準備 Google Sheets
1. 建立一個新的 Google Sheets
2. 建立兩個工作表：`podcasts` 和 `test_results`
3. 將 Service Account 的 email 加入編輯權限

### 步驟 4：測試（重要！）
先測試 5 筆資料確認一切正常：

```bash
npm test
```

或

```bash
node test-classification.js
```

### 步驟 5：檢查結果
1. 查看終端機的輸出
2. 打開 Google Sheets 的 `test_results` 工作表
3. 確認分類是否準確

---

## ✅ 測試成功？開始正式使用！

```bash
npm start
```

或

```bash
node index.js
```

---

## 🆘 遇到問題？

### 問題 1：找不到 .env 檔案
**解決**：手動創建 `.env` 檔案，參考 `.env.example` 的格式

### 問題 2：YouTube API 錯誤
**解決**：
1. 確認 API 金鑰正確
2. 確認已啟用 YouTube Data API v3
3. 檢查 API 配額是否用完

### 問題 3：Google Sheets 寫入失敗
**解決**：
1. 確認 Service Account email 已加入 Sheets 編輯權限
2. 確認 Sheets ID 正確
3. 確認已建立 `podcasts` 和 `test_results` 工作表

### 問題 4：Gemini API 錯誤
**解決**：
1. 確認 Gemini API 金鑰正確
2. 檢查是否超過免費額度（每分鐘 15 次請求）

---

## 📚 需要更多資訊？

請查看完整的 [README.md](README.md)

---

**祝你使用愉快！** 🎉

