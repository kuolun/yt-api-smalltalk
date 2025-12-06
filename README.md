# 大人學 Podcast 自動分類系統

這是一個自動化工具，用於從 YouTube 播放清單抓取「大人學 (Daren Academy)」的 Podcast 影片，並使用 Google Gemini AI 進行智能分類，最後將結果同步到 Google Sheets。

## 📋 功能特色

- ✅ 從 YouTube 播放清單自動抓取影片資訊
- ✅ 使用 Gemini AI 進行智能分類（6 大核心分類）
- ✅ 自動提取「關鍵思維模型」（沉沒成本、機會成本、賽局理論等）
- ✅ 自動識別講師（Bryan、Joe）
- ✅ 同步到 Google Sheets 方便管理
- ✅ 支援測試模式驗證分類準確度
- ✅ 時間自動轉換為台灣時區 (UTC+8)

## 🎯 分類系統

本系統使用 6 大核心分類，對應大人學的內容框架：

1. **職涯發展** - 求職、轉職、升遷、職場政治
2. **人際與溝通** - 談判、協商、說話藝術、社交技巧
3. **兩性與家庭** - 戀愛、婚姻、親子教養、兩性相處
4. **管理與商業** - 創業、領導、專案管理、商業策略
5. **自我成長** - 時間管理、學習方法、情緒管理、人生哲學
6. **理財與人生** - 投資觀、買房決策、退休規劃、人生選擇

## 🚀 快速開始

### 使用方式

本專案提供兩種使用方式：

1. **API Server 模式**（推薦用於前端整合）- 提供 RESTful API 給前端使用
2. **資料同步模式** - 定期從 YouTube 抓取資料並分類

### 1. 環境需求

- Node.js 14.x 或更高版本
- npm 或 yarn
- Google Cloud Platform 帳號（用於 YouTube API 和 Service Account）
- Google AI Studio 帳號（用於 Gemini API）

### 2. 安裝依賴

```bash
npm install
```

### 3. 設定環境變數

創建 `.env` 檔案（可參考 `.env.example`）：

```env
# YouTube API Key
YOUTUBE_API_KEY=your_youtube_api_key_here

# Gemini API Key
GEMINI_API_KEY=your_gemini_api_key_here

# Google Service Account 認證檔案路徑
GOOGLE_CREDENTIALS_PATH=./youtube-small-talk-83fc8f2f0ec3.json

# Google Sheets ID
GOOGLE_SHEETS_ID=your_google_sheets_id_here

# YouTube 播放清單 ID（大人學 Podcast）
PLAYLIST_ID=PL45a1lc7-gwsz8_Nt7Ao9BFavZBrz2FGK
```

### 4. 取得 API 金鑰

#### YouTube API Key
1. 前往 [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. 建立專案並啟用 YouTube Data API v3
3. 建立 API 金鑰

#### Gemini API Key
1. 前往 [Google AI Studio](https://aistudio.google.com/app/apikey)
2. 建立 API 金鑰

#### Google Service Account
1. 在 Google Cloud Console 建立 Service Account
2. 下載 JSON 認證檔案
3. 將 Service Account 的 email 加入 Google Sheets 的編輯權限

### 5. 準備 Google Sheets

1. 建立一個新的 Google Sheets
2. 建立兩個工作表：
   - `podcasts` - 用於存放正式資料
   - `test_results` - 用於存放測試結果
3. 將 Service Account 的 email 加入編輯權限
4. 從 URL 中取得 Sheets ID：`https://docs.google.com/spreadsheets/d/{SHEETS_ID}/edit`

## 🧪 測試模式（建議先執行）

在正式同步所有資料前，建議先測試 5 筆資料來驗證分類準確度：

```bash
node test-classification.js
```

測試腳本會：
1. 從播放清單抓取最新 5 筆影片
2. 使用 Gemini AI 進行分類
3. 在終端機顯示詳細的分類結果
4. 將結果寫入 Google Sheets 的 `test_results` 工作表

### 測試結果範例

```
📊 測試結果總覽
================================================================================

【第 1 筆】
📺 標題: 為什麼你總是選到錯的人？
👤 講師: Bryan
📅 發布: 2025-12-04 20:30:00
🏷️  主分類: 兩性與家庭
🧠 思維模型: 沉沒成本, 確認偏誤
📈 信心度: high
⏱️  處理時間: 2.35 秒
```

## 📝 正式執行

### 方式 A：啟動 API Server（用於前端整合）

```bash
npm start
```

這會啟動一個 RESTful API server，預設運行在 `http://localhost:3000`

**可用的 API endpoints：**
- `GET /api/podcasts` - 取得所有 Podcasts（支援講師、分類篩選）
- `GET /api/podcasts/:id` - 取得單一 Podcast
- `GET /api/instructors` - 取得講師列表
- `GET /api/categories` - 取得分類列表
- `GET /api/stats` - 取得統計資料
- `GET /health` - 健康檢查

**詳細 API 文件請參考：[API_DOCUMENTATION.md](API_DOCUMENTATION.md)**

### 方式 B：執行資料同步（定期更新資料）

確認測試結果準確度可接受後，執行完整同步：

```bash
npm run sync
```

這會：
1. 從播放清單抓取 20 筆影片（可在程式碼中調整）
2. 寫入 Google Sheets 的 `podcasts` 工作表
3. 自動分類所有「未分類」的影片
4. 更新分類結果和關鍵思維模型

## 📊 Google Sheets 欄位說明

### podcasts 工作表

| 欄位 | 說明 |
|------|------|
| A: 發布時間 | 影片發布時間（台灣時區） |
| B: 講師 | 從描述中提取的講師名稱（Bryan, Joe） |
| C: 標題 | 影片標題 |
| D: 描述 | 影片描述（前 200 字元） |
| E: YouTube連結 | 影片連結 |
| F: 主分類 | AI 分類結果（6 大分類之一） |
| G: 關鍵思維模型 | 提取的思維模型（如：沉沒成本、機會成本） |
| H: 處理狀態 | 未分類 / 已分類 |
| I: 時間戳 | 資料同步時間 |

### test_results 工作表

用於測試模式，額外包含「信心度」和「處理時間」欄位。

## 🔧 進階設定

### 調整抓取數量

編輯 `index.js` 的第 543 行：

```javascript
const videos = await getPlaylistVideos(process.env.PLAYLIST_ID, 20); // 改為你要的數量
```

### 調整 Gemini 模型參數

編輯 `index.js` 的第 440-445 行：

```javascript
const model = genAI.getGenerativeModel({ 
  model: 'gemini-2.0-flash-exp', // 可改為其他模型
  generationConfig: {
    temperature: 0.1, // 調整隨機性（0-1，越低越一致）
    responseMimeType: 'application/json',
  }
});
```

### 自訂分類定義

如果需要調整分類邏輯，編輯 `index.js` 的第 42-50 行的 `CATEGORY_DEFINITIONS`。

## 📈 API 配額注意事項

### YouTube Data API v3
- 每日配額：10,000 units
- 每次 `playlistItems.list` 請求：1 unit
- 抓取 20 筆影片約消耗 1 unit

### Gemini API
- 免費額度：每分鐘 15 次請求
- 本系統已內建 1 秒延遲避免超過限制
- 分類 20 筆影片約需 20-30 秒

## 🛠️ 常見問題

### Q: 如何手動修正分類？

**A:** MVP 階段直接在 Google Sheets 修改「主分類」欄位即可。如果要重新測試，手動刪除那幾列再重跑腳本。

### Q: 為什麼有些影片沒有講師？

**A:** 系統從影片描述中尋找 `#Bryan` 或 `#Joe` 標籤。如果描述中沒有這些標籤，講師欄位會是空白。

### Q: 分類不準確怎麼辦？

**A:** 
1. 先執行 `test-classification.js` 測試 5 筆
2. 檢查終端機輸出和 Google Sheets 的 `test_results` 工作表
3. 如果不準確，可以調整 `CATEGORY_DEFINITIONS` 的描述
4. 或降低 `temperature` 參數提高一致性

### Q: 執行時出現 API 錯誤？

**A:** 檢查：
1. `.env` 檔案中的 API 金鑰是否正確
2. YouTube API 是否已啟用
3. Service Account 是否已加入 Google Sheets 編輯權限
4. Google Sheets ID 是否正確

### Q: 可以處理其他 YouTube 播放清單嗎？

**A:** 可以！只需修改 `.env` 中的 `PLAYLIST_ID`，但分類邏輯是針對大人學內容設計的，其他內容可能需要調整分類定義。

## 📦 專案結構

```
.
├── api-server.js            # API 伺服器（主程式）
├── index.js                 # 資料同步腳本
├── test-classification.js   # 測試腳本（5 筆測試）
├── auth.js                  # Google Sheets 認證模組
├── clear-sheet.js           # 清空工作表工具
├── convert-json-to-env.js   # Service Account 轉換工具
├── package.json            # 依賴管理
├── .env                    # 環境變數（需自行建立）
├── .gitignore              # Git 忽略清單
├── README.md               # 本文件
├── API_DOCUMENTATION.md    # API 文件
├── ENV_SETUP.md            # 環境設定說明
└── youtube-small-talk-*.json  # Service Account 認證檔案
```

## 🚀 部署到 Zeabur

### 1. 準備環境變數

執行轉換腳本將 Service Account JSON 轉為環境變數格式：

```bash
node convert-json-to-env.js
```

這會輸出一個單行 JSON 字串，複製它。

### 2. 在 Zeabur 設定環境變數

在 Zeabur 控制台的「Environment Variables」中設定：

```
YOUTUBE_API_KEY=你的YouTube_API金鑰
GEMINI_API_KEY=你的Gemini_API金鑰
GOOGLE_SHEETS_ID=你的Google_Sheets_ID
PLAYLIST_ID=PL45a1lc7-gwsz8_Nt7Ao9BFavZBrz2FGK
GOOGLE_CREDENTIALS_JSON=步驟1產生的JSON字串
```

### 3. 推送到 GitHub

```bash
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/你的使用者名稱/你的repo名稱.git
git push -u origin main
```

### 4. 連接 Zeabur 並部署

在 Zeabur 控制台連接你的 GitHub repository，系統會自動部署。

**詳細說明請參考：[ENV_SETUP.md](ENV_SETUP.md)**

## 🤝 貢獻

如果你有任何建議或發現問題，歡迎提出 Issue 或 Pull Request。

## 📄 授權

MIT License

## 🙏 致謝

- [大人學 (Daren Academy)](https://www.darencademy.com/) - 提供優質的 Podcast 內容
- Google YouTube Data API
- Google Gemini AI
- Google Sheets API

---

**Made with ❤️ for 大人學社群**

