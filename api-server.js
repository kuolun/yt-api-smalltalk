// api-server.js - API 後端伺服器
const express = require('express');
const cors = require('cors');
const { google } = require('googleapis');
const { createSheetsAuth } = require('./auth');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 中介軟體
app.use(cors());
app.use(express.json());

// Google Sheets 初始化
const sheets = google.sheets('v4');
const auth = createSheetsAuth();

// 簡單的記憶體快取
let cachedData = null;
let lastFetchTime = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 分鐘快取

/**
 * 從 Google Sheets 讀取所有 Podcast 資料
 */
async function fetchFromSheets() {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      range: 'podcasts!A2:I', // 從第二行開始（跳過表頭）
      auth,
    });

    const rows = response.data.values || [];
    
    // 轉換為 JSON 格式
    const podcasts = rows.map((row, index) => ({
      id: index + 1,
      publishedAt: row[0] || '',
      instructor: row[1] || '',
      title: row[2] || '',
      description: row[3] || '',
      youtubeUrl: row[4] || '',
      mainCategory: row[5] || '',
      mentalModels: row[6] || '',
      status: row[7] || '',
      timestamp: row[8] || '',
    }));

    return podcasts;
  } catch (error) {
    console.error('❌ 讀取 Google Sheets 失敗:', error.message);
    throw error;
  }
}

/**
 * 取得所有 Podcasts（帶快取）
 */
async function getAllPodcasts(forceRefresh = false) {
  const now = Date.now();
  
  // 如果快取有效且不強制刷新，直接返回
  if (!forceRefresh && cachedData && (now - lastFetchTime) < CACHE_DURATION) {
    console.log('📦 使用快取資料');
    return cachedData;
  }
  
  // 否則重新抓取
  console.log('🔄 從 Google Sheets 抓取資料...');
  const podcasts = await fetchFromSheets();
  
  cachedData = podcasts;
  lastFetchTime = now;
  
  console.log(`✅ 成功載入 ${podcasts.length} 筆 Podcast 資料`);
  return podcasts;
}

/**
 * API 路由：取得所有 Podcasts
 * GET /api/podcasts
 * 
 * Query 參數：
 * - instructor: 講師篩選 (Bryan, Joe)
 * - category: 分類篩選 (職涯發展, 人際與溝通, 兩性與家庭, 管理與商業, 自我成長, 理財與人生)
 * - refresh: 強制刷新快取 (true/false)
 */
app.get('/api/podcasts', async (req, res) => {
  try {
    const { instructor, category, refresh } = req.query;
    const forceRefresh = refresh === 'true';
    
    let podcasts = await getAllPodcasts(forceRefresh);

    // 篩選：講師
    if (instructor) {
      podcasts = podcasts.filter(p => 
        p.instructor.includes(instructor)
      );
    }

    // 篩選：分類
    if (category) {
      podcasts = podcasts.filter(p => 
        p.mainCategory === category
      );
    }

    res.json({
      success: true,
      count: podcasts.length,
      cached: !forceRefresh && cachedData !== null,
      data: podcasts,
    });
  } catch (error) {
    console.error('❌ API 錯誤:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * API 路由：取得單一 Podcast
 * GET /api/podcasts/:id
 */
app.get('/api/podcasts/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const podcasts = await getAllPodcasts();
    const podcast = podcasts.find(p => p.id === id);

    if (!podcast) {
      return res.status(404).json({
        success: false,
        error: 'Podcast not found',
      });
    }

    res.json({
      success: true,
      data: podcast,
    });
  } catch (error) {
    console.error('❌ API 錯誤:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * API 路由：取得所有講師列表
 * GET /api/instructors
 */
app.get('/api/instructors', async (req, res) => {
  try {
    const podcasts = await getAllPodcasts();
    const instructors = [...new Set(
      podcasts
        .map(p => p.instructor)
        .filter(i => i) // 移除空值
        .flatMap(i => i.split(', ')) // 處理 "Bryan, Joe" 的情況
    )].sort();

    res.json({
      success: true,
      data: instructors,
    });
  } catch (error) {
    console.error('❌ API 錯誤:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * API 路由：取得所有分類列表
 * GET /api/categories
 */
app.get('/api/categories', async (req, res) => {
  try {
    const podcasts = await getAllPodcasts();
    const categories = [...new Set(
      podcasts
        .map(p => p.mainCategory)
        .filter(c => c) // 移除空值
    )].sort();

    res.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    console.error('❌ API 錯誤:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * API 路由：取得統計資料
 * GET /api/stats
 */
app.get('/api/stats', async (req, res) => {
  try {
    const podcasts = await getAllPodcasts();
    
    // 計算各分類的數量
    const categoryStats = {};
    podcasts.forEach(p => {
      if (p.mainCategory) {
        categoryStats[p.mainCategory] = (categoryStats[p.mainCategory] || 0) + 1;
      }
    });

    // 計算各講師的數量
    const instructorStats = {};
    podcasts.forEach(p => {
      if (p.instructor) {
        const instructors = p.instructor.split(', ');
        instructors.forEach(i => {
          instructorStats[i] = (instructorStats[i] || 0) + 1;
        });
      }
    });

    res.json({
      success: true,
      data: {
        total: podcasts.length,
        categories: categoryStats,
        instructors: instructorStats,
      },
    });
  } catch (error) {
    console.error('❌ API 錯誤:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * 健康檢查路由
 * GET /health
 */
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: '大人學 Podcast API is running',
    timestamp: new Date().toISOString(),
    cache: {
      enabled: true,
      duration: `${CACHE_DURATION / 1000} 秒`,
      lastUpdate: lastFetchTime ? new Date(lastFetchTime).toISOString() : null,
    },
  });
});

/**
 * 根路由 - API 文件
 */
app.get('/', (req, res) => {
  res.json({
    message: '🎓 大人學 Podcast API',
    version: '1.0.0',
    endpoints: {
      podcasts: {
        url: '/api/podcasts',
        method: 'GET',
        description: '取得所有 Podcast 列表',
        queryParams: {
          instructor: '講師篩選 (Bryan, Joe)',
          category: '分類篩選 (職涯發展, 人際與溝通, 兩性與家庭, 管理與商業, 自我成長, 理財與人生)',
          refresh: '強制刷新快取 (true/false)',
        },
      },
      podcastById: {
        url: '/api/podcasts/:id',
        method: 'GET',
        description: '取得單一 Podcast',
      },
      instructors: {
        url: '/api/instructors',
        method: 'GET',
        description: '取得所有講師列表',
      },
      categories: {
        url: '/api/categories',
        method: 'GET',
        description: '取得所有分類列表',
      },
      stats: {
        url: '/api/stats',
        method: 'GET',
        description: '取得統計資料',
      },
      health: {
        url: '/health',
        method: 'GET',
        description: '健康檢查',
      },
    },
    examples: {
      getAllPodcasts: '/api/podcasts',
      filterByInstructor: '/api/podcasts?instructor=Bryan',
      filterByCategory: '/api/podcasts?category=職涯發展',
      filterBoth: '/api/podcasts?instructor=Bryan&category=職涯發展',
      refreshCache: '/api/podcasts?refresh=true',
    },
  });
});

// 啟動伺服器
app.listen(PORT, () => {
  console.log('\n' + '='.repeat(80));
  console.log('🚀 大人學 Podcast API Server 已啟動');
  console.log('='.repeat(80));
  console.log(`📡 伺服器位址: http://localhost:${PORT}`);
  console.log(`📊 Podcast 列表: http://localhost:${PORT}/api/podcasts`);
  console.log(`👥 講師列表: http://localhost:${PORT}/api/instructors`);
  console.log(`🏷️  分類列表: http://localhost:${PORT}/api/categories`);
  console.log(`📈 統計資料: http://localhost:${PORT}/api/stats`);
  console.log(`💚 健康檢查: http://localhost:${PORT}/health`);
  console.log('='.repeat(80));
  console.log('\n💡 提示：API 回應會快取 5 分鐘，使用 ?refresh=true 可強制刷新\n');
});

module.exports = app;

