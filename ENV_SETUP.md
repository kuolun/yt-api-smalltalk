# 環境變數設定指南

## 📋 必要的環境變數

請在專案根目錄創建 `.env` 檔案，並填入以下內容：

```env
# YouTube API 金鑰
YOUTUBE_API_KEY=你的YouTube_API金鑰

# Gemini API 金鑰
GEMINI_API_KEY=你的Gemini_API金鑰

# Google Sheets ID
GOOGLE_SHEETS_ID=你的Google_Sheets_ID

# YouTube 播放清單 ID
PLAYLIST_ID=PL45a1lc7-gwsz8_Nt7Ao9BFavZBrz2FGK
```

## 🔐 Google Service Account 認證設定

系統支援兩種認證方式，請根據環境選擇：

### 方案 A：本地開發 - 使用 JSON 檔案

```env
GOOGLE_CREDENTIALS_PATH=./youtube-small-talk-83fc8f2f0ec3.json
```

- ✅ 適合本地開發
- ✅ 設定簡單
- ❌ 不能推送到 GitHub

### 方案 B：生產環境 - 使用環境變數（推薦）

```env
GOOGLE_CREDENTIALS_JSON={"type":"service_account","project_id":"...","private_key_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n","client_email":"...","client_id":"...","auth_uri":"...","token_uri":"...","auth_provider_x509_cert_url":"...","client_x509_cert_url":"..."}
```

- ✅ 適合 Zeabur 等雲端平台
- ✅ 不需要上傳檔案
- ✅ 更安全
- ⚠️ 需要將整個 JSON 檔案內容壓縮成單行

## 🚀 在 Zeabur 設定環境變數

### 步驟 1：將 JSON 檔案轉為單行字串

在本地執行以下命令（Windows PowerShell）：

```powershell
# 讀取 JSON 檔案並移除換行符號
$json = Get-Content youtube-small-talk-83fc8f2f0ec3.json -Raw
$json = $json -replace "`r`n", "" -replace "`n", ""
Write-Output $json
```

或使用 Node.js：

```bash
node -e "console.log(JSON.stringify(require('./youtube-small-talk-83fc8f2f0ec3.json')))"
```

### 步驟 2：在 Zeabur 控制台設定

1. 進入你的 Zeabur 專案
2. 選擇你的服務
3. 進入「Environment Variables」設定
4. 新增以下環境變數：

```
YOUTUBE_API_KEY=你的YouTube_API金鑰
GEMINI_API_KEY=你的Gemini_API金鑰
GOOGLE_SHEETS_ID=你的Google_Sheets_ID
PLAYLIST_ID=PL45a1lc7-gwsz8_Nt7Ao9BFavZBrz2FGK
GOOGLE_CREDENTIALS_JSON=步驟1產生的JSON字串
```

### 步驟 3：部署並測試

重新部署你的應用，系統會自動使用環境變數中的認證資訊。

## 🔍 認證優先順序

系統會按照以下順序尋找認證：

1. **優先**：`GOOGLE_CREDENTIALS_JSON` 環境變數
2. **備用**：`GOOGLE_CREDENTIALS_PATH` 檔案路徑

這樣的設計讓你可以：
- 本地開發時使用檔案（方便）
- 生產環境使用環境變數（安全）

## ✅ 驗證設定

執行測試腳本確認認證正常：

```bash
npm test
```

如果看到 `✅ 使用環境變數 GOOGLE_CREDENTIALS_JSON 進行認證` 或 `✅ 使用檔案路徑 GOOGLE_CREDENTIALS_PATH 進行認證`，表示設定成功！

