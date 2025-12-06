# 大人學 Podcast API 文件

## 🚀 快速開始

### 本地開發

```bash
# 啟動 API server
npm start

# 或使用 dev 模式
npm run dev
```

API 會運行在：`http://localhost:3000`

### 測試 API

```bash
node test-api.js
```

## 📡 API Endpoints

### 1. 健康檢查

**GET** `/health`

檢查 API 是否正常運行。

**回應範例：**
```json
{
  "success": true,
  "message": "大人學 Podcast API is running",
  "timestamp": "2025-12-06T06:42:45.295Z",
  "cache": {
    "enabled": true,
    "duration": "300 秒",
    "lastUpdate": null
  }
}
```

---

### 2. API 文件（根路由）

**GET** `/`

取得所有可用的 API endpoints 說明。

**回應範例：**
```json
{
  "message": "🎓 大人學 Podcast API",
  "version": "1.0.0",
  "endpoints": {
    "podcasts": {
      "url": "/api/podcasts",
      "method": "GET",
      "description": "取得所有 Podcast 列表"
    },
    ...
  }
}
```

---

### 3. 取得所有 Podcasts

**GET** `/api/podcasts`

取得所有 Podcast 列表，支援篩選。

**Query 參數：**
- `instructor` (可選): 講師篩選，例如 `Bryan`, `Joe`
- `category` (可選): 分類篩選，例如 `職涯發展`, `人際與溝通`, `兩性與家庭`, `管理與商業`, `自我成長`, `理財與人生`
- `refresh` (可選): 強制刷新快取，設為 `true` 可繞過快取

**回應範例：**
```json
{
  "success": true,
  "count": 10,
  "cached": false,
  "data": [
    {
      "id": 1,
      "publishedAt": "2025-12-04 20:30:00",
      "instructor": "Bryan",
      "title": "EP625 當 #AI 不斷進化...",
      "description": "在這集節目中...",
      "youtubeUrl": "https://www.youtube.com/watch?v=...",
      "mainCategory": "職涯發展",
      "mentalModels": "沉沒成本, 機會成本",
      "status": "已分類",
      "timestamp": "2025-12-06 10:00:00"
    }
  ]
}
```

**使用範例：**
```bash
# 取得所有 podcasts
curl http://localhost:3000/api/podcasts

# 篩選 Bryan 的 podcasts
curl http://localhost:3000/api/podcasts?instructor=Bryan

# 篩選「職涯發展」分類
curl http://localhost:3000/api/podcasts?category=職涯發展

# 同時篩選講師和分類
curl http://localhost:3000/api/podcasts?instructor=Bryan&category=職涯發展

# 強制刷新快取
curl http://localhost:3000/api/podcasts?refresh=true
```

---

### 4. 取得單一 Podcast

**GET** `/api/podcasts/:id`

根據 ID 取得特定 Podcast。

**回應範例：**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "publishedAt": "2025-12-04 20:30:00",
    "instructor": "Bryan",
    "title": "EP625 當 #AI 不斷進化...",
    ...
  }
}
```

**使用範例：**
```bash
curl http://localhost:3000/api/podcasts/1
```

---

### 5. 取得講師列表

**GET** `/api/instructors`

取得所有講師列表。

**回應範例：**
```json
{
  "success": true,
  "data": ["Bryan", "Joe"]
}
```

**使用範例：**
```bash
curl http://localhost:3000/api/instructors
```

---

### 6. 取得分類列表

**GET** `/api/categories`

取得所有分類列表。

**回應範例：**
```json
{
  "success": true,
  "data": [
    "職涯發展",
    "人際與溝通",
    "兩性與家庭",
    "管理與商業",
    "自我成長",
    "理財與人生"
  ]
}
```

**使用範例：**
```bash
curl http://localhost:3000/api/categories
```

---

### 7. 取得統計資料

**GET** `/api/stats`

取得 Podcast 的統計資料。

**回應範例：**
```json
{
  "success": true,
  "data": {
    "total": 10,
    "categories": {
      "職涯發展": 3,
      "人際與溝通": 2,
      "兩性與家庭": 5
    },
    "instructors": {
      "Bryan": 4,
      "Joe": 6
    }
  }
}
```

**使用範例：**
```bash
curl http://localhost:3000/api/stats
```

---

## 🎨 前端整合範例

### JavaScript / Fetch API

```javascript
// 基本 URL（部署後改為你的 Zeabur URL）
const API_BASE_URL = 'http://localhost:3000';

// 取得所有 podcasts
async function getAllPodcasts() {
  const response = await fetch(`${API_BASE_URL}/api/podcasts`);
  const { data } = await response.json();
  return data;
}

// 篩選講師
async function getPodcastsByInstructor(instructor) {
  const response = await fetch(
    `${API_BASE_URL}/api/podcasts?instructor=${instructor}`
  );
  const { data } = await response.json();
  return data;
}

// 篩選分類
async function getPodcastsByCategory(category) {
  const response = await fetch(
    `${API_BASE_URL}/api/podcasts?category=${encodeURIComponent(category)}`
  );
  const { data } = await response.json();
  return data;
}

// 同時篩選講師和分類
async function filterPodcasts(instructor, category) {
  const params = new URLSearchParams();
  if (instructor) params.append('instructor', instructor);
  if (category) params.append('category', category);
  
  const response = await fetch(
    `${API_BASE_URL}/api/podcasts?${params.toString()}`
  );
  const { data } = await response.json();
  return data;
}

// 取得下拉選單的選項
async function getFilterOptions() {
  const [instructors, categories] = await Promise.all([
    fetch(`${API_BASE_URL}/api/instructors`).then(r => r.json()),
    fetch(`${API_BASE_URL}/api/categories`).then(r => r.json()),
  ]);
  
  return {
    instructors: instructors.data,
    categories: categories.data,
  };
}
```

### React 範例

```jsx
import { useState, useEffect } from 'react';

function PodcastList() {
  const [podcasts, setPodcasts] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedInstructor, setSelectedInstructor] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);

  const API_BASE_URL = 'http://localhost:3000';

  // 載入篩選選項
  useEffect(() => {
    async function loadOptions() {
      const [instructorsRes, categoriesRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/instructors`),
        fetch(`${API_BASE_URL}/api/categories`),
      ]);
      
      const instructorsData = await instructorsRes.json();
      const categoriesData = await categoriesRes.json();
      
      setInstructors(instructorsData.data);
      setCategories(categoriesData.data);
    }
    
    loadOptions();
  }, []);

  // 載入 podcasts（根據篩選條件）
  useEffect(() => {
    async function loadPodcasts() {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedInstructor) params.append('instructor', selectedInstructor);
      if (selectedCategory) params.append('category', selectedCategory);
      
      const response = await fetch(
        `${API_BASE_URL}/api/podcasts?${params.toString()}`
      );
      const { data } = await response.json();
      
      setPodcasts(data);
      setLoading(false);
    }
    
    loadPodcasts();
  }, [selectedInstructor, selectedCategory]);

  return (
    <div>
      <h1>大人學 Podcast 列表</h1>
      
      {/* 篩選器 */}
      <div className="filters">
        <select 
          value={selectedInstructor} 
          onChange={(e) => setSelectedInstructor(e.target.value)}
        >
          <option value="">所有講師</option>
          {instructors.map(i => (
            <option key={i} value={i}>{i}</option>
          ))}
        </select>
        
        <select 
          value={selectedCategory} 
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          <option value="">所有分類</option>
          {categories.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      
      {/* Podcast 列表 */}
      {loading ? (
        <p>載入中...</p>
      ) : (
        <div className="podcast-list">
          {podcasts.map(podcast => (
            <div key={podcast.id} className="podcast-item">
              <h3>{podcast.title}</h3>
              <p>{podcast.description}</p>
              <p>講師: {podcast.instructor}</p>
              <p>分類: {podcast.mainCategory}</p>
              <p>思維模型: {podcast.mentalModels}</p>
              <p>發布時間: {podcast.publishedAt}</p>
              <a href={podcast.youtubeUrl} target="_blank" rel="noopener noreferrer">
                觀看影片
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

---

## 🔧 效能優化

### 快取機制

API 內建記憶體快取，預設快取時間為 **5 分鐘**。

- 快取可減少對 Google Sheets API 的請求次數
- 使用 `?refresh=true` 可強制刷新快取
- 快取狀態可在 `/health` endpoint 查看

### 調整快取時間

編輯 `api-server.js` 的第 18 行：

```javascript
const CACHE_DURATION = 5 * 60 * 1000; // 改為你要的毫秒數
```

---

## 🚀 部署到 Zeabur

### 1. 確認環境變數

確保以下環境變數已在 Zeabur 設定：
- `YOUTUBE_API_KEY`
- `GEMINI_API_KEY`
- `GOOGLE_SHEETS_ID`
- `GOOGLE_CREDENTIALS_JSON`
- `PLAYLIST_ID`

**注意**：不需要設定 `PORT`，Zeabur 會自動設定。

### 2. 推送到 GitHub

```bash
git add .
git commit -m "Add API server"
git push
```

### 3. Zeabur 自動部署

Zeabur 會自動偵測 `package.json` 中的 `start` script 並部署。

### 4. 取得 API URL

部署完成後，Zeabur 會提供一個 URL，例如：
```
https://your-app-name.zeabur.app
```

前端就可以使用這個 URL 來呼叫 API。

---

## 📊 API 配額限制

### Google Sheets API
- 免費額度：每天 500 次讀取
- 本 API 每次請求會讀取 1 次 Google Sheets（無快取時）
- 有快取時可大幅減少 API 使用量

### 建議
- 開發環境：快取時間設短一點（1-2 分鐘）
- 正式環境：快取時間設長一點（5-10 分鐘）
- 高流量情況：考慮使用資料庫

---

## 🐛 常見問題

### Q: API 回應很慢？
**A:** 第一次請求會從 Google Sheets 讀取資料，可能需要 1-2 秒。之後的請求會使用快取，速度會快很多。

### Q: 資料沒有更新？
**A:** 使用 `?refresh=true` 強制刷新快取，或等待快取過期（5 分鐘）。

### Q: CORS 錯誤？
**A:** API 已經啟用 CORS，允許所有來源的請求。如果仍有問題，檢查前端是否使用 HTTPS。

### Q: 部署到 Zeabur 後無法連線？
**A:** 
1. 檢查環境變數是否正確設定
2. 確認 `GOOGLE_CREDENTIALS_JSON` 是完整的 JSON 字串
3. 檢查 Google Sheets 權限

---

## 🎯 後續優化建議

1. **資料庫整合** - 如果流量變大，考慮加入 PostgreSQL 或 MongoDB
2. **分頁功能** - 支援 `?page=1&limit=20` 的分頁查詢
3. **搜尋功能** - 支援標題或描述的關鍵字搜尋
4. **排序功能** - 支援按發布時間、標題等排序
5. **錯誤處理** - 更詳細的錯誤訊息和狀態碼
6. **API 版本控制** - 使用 `/v1/api/podcasts` 的版本路徑
7. **速率限制** - 防止 API 濫用

---

**Made with ❤️ for 大人學社群**

