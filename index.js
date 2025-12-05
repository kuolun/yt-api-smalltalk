// index.js - 完整的 YouTube → Google Sheets + Gemini 分類系統

const { google } = require('googleapis');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { createSheetsAuth } = require('./auth');
require('dotenv').config();

// ==================== 初始化 ====================

const youtube = google.youtube({
  version: 'v3',
  auth: process.env.YOUTUBE_API_KEY,
});

const sheets = google.sheets('v4');
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// 使用統一的認證模組（支援環境變數或檔案）
const auth = createSheetsAuth();

// 固定分類列表（基於大人學 Podcast 的核心主題）
const CATEGORIES = [
  '職涯發展',
  '人際與溝通',
  '兩性與家庭',
  '管理與商業',
  '自我成長',
  '理財與人生',
  '其他',
];

// 分類定義（對應大人學的內容框架）
const CATEGORY_DEFINITIONS = `# 分類定義

1. **職涯發展** (Career Development)
   - 涉及求職、轉職、履歷面試、升遷薪資、辦公室政治、職場生存法則、選擇工作賽道等議題

2. **人際與溝通** (Interpersonal & Communication)
   - 涉及談判、協商、說話藝術、拒絕的勇氣、如何與難搞的人相處、社交技巧、建立人脈

3. **兩性與家庭** (Relationships & Family)
   - 涉及戀愛策略、市場價值理論、長期伴侶選擇、婚姻經營、失戀療癒、兩性相處差異、親子教養、婆媳關係

4. **管理與商業** (Management & Business)
   - 涉及創業心得、一人公司、團隊領導、商業模式、行銷策略、專案管理手法、風險控管、給老闆或管理者的建議

5. **自我成長** (Personal Growth)
   - 涉及時間管理、學習方法、建立習慣、邏輯思考、心智強度、面對焦慮、情緒管理、人生哲學與價值觀

6. **理財與人生** (Finance & Life Philosophy)
   - 涉及金錢觀、投資心法（非報明牌）、買房買車決策、資產配置概念、經濟學基礎、退休規劃、人生選擇

7. **其他** (Others)
   - 無法歸類於上述項目，或僅為閒聊、公告、單純的書籍摘要（若無明確主題傾向）`;

// ==================== 工具函數 ====================

/**
 * 時間格式轉換函數 - 轉換為台灣時間 (UTC+8)
 * @param {string} isoString - ISO 時間字符串 (e.g., 2025-12-04T08:05:50.802Z)
 * @returns {string} 格式化時間 (e.g., 2025-12-04 16:05:50)
 */
function formatDateTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  
  // 轉換為台灣時間 (UTC+8)
  const taiwanDate = new Date(date.getTime() + (8 * 60 * 60 * 1000));
  
  const year = taiwanDate.getUTCFullYear();
  const month = String(taiwanDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(taiwanDate.getUTCDate()).padStart(2, '0');
  const hours = String(taiwanDate.getUTCHours()).padStart(2, '0');
  const minutes = String(taiwanDate.getUTCMinutes()).padStart(2, '0');
  const seconds = String(taiwanDate.getUTCSeconds()).padStart(2, '0');
  
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * 從 description 中判斷講師
 * @param {string} description - 影片描述
 * @returns {string} 講師名稱 (e.g., "Bryan", "Joe", "")
 */
function extractInstructor(description) {
  if (!description) return '';
  
  const instructors = [];
  
  // 檢查是否包含 #Bryan
  if (description.includes('#Bryan')) {
    instructors.push('Bryan');
  }
  
  // 檢查是否包含 #Joe
  if (description.includes('#Joe')) {
    instructors.push('Joe');
  }
  
  return instructors.join(', ');
}

/**
 * 將數字編號轉換為分類名稱
 * @param {string} response - Gemini 回應 (e.g., "1, 5" 或 "職涯發展, 個人成長")
 * @returns {string} 分類名稱 (e.g., "職涯發展, 個人成長")
 */
function convertNumbersToCategories(response) {
  // 移除多餘的空格
  const trimmedResponse = response.trim();
  
  // 檢查是否是數字格式 (e.g., "1, 5" 或 "1,5")
  const numbers = trimmedResponse.split(',').map(n => n.trim());
  
  // 嘗試將數字轉換為分類名稱
  const converted = numbers.map(num => {
    const index = parseInt(num) - 1; // 因為編號是從 1 開始
    if (!isNaN(index) && index >= 0 && index < CATEGORIES.length) {
      return CATEGORIES[index];
    }
    return num; // 如果不是有效的數字，返回原始值
  });
  
  // 檢查是否都成功轉換了
  const allConverted = converted.every(cat => CATEGORIES.includes(cat));
  
  if (allConverted) {
    return converted.join(', ');
  }
  
  // 如果轉換失敗，直接返回原始回應
  return trimmedResponse;
}

/**
 * 0. 初始化 Google Sheet 格式（自動換行、欄寬設定）
 */
async function initializeSheetFormat() {
  try {
    const requests = [
      // 1. 設定欄位寬度
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 0,
            endIndex: 1,
          },
          properties: {
            pixelSize: 120, // 發布時間欄寬
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 1,
            endIndex: 2,
          },
          properties: {
            pixelSize: 80, // 講師欄寬
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 2,
            endIndex: 3,
          },
          properties: {
            pixelSize: 250, // 標題欄寬
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 3,
            endIndex: 4,
          },
          properties: {
            pixelSize: 350, // 描述欄寬（需要換行）
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 4,
            endIndex: 5,
          },
          properties: {
            pixelSize: 300, // YouTube連結欄寬
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 5,
            endIndex: 6,
          },
          properties: {
            pixelSize: 120, // 主分類欄寬
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 6,
            endIndex: 7,
          },
          properties: {
            pixelSize: 250, // 關鍵思維模型欄寬
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 7,
            endIndex: 8,
          },
          properties: {
            pixelSize: 100, // 處理狀態欄寬
          },
          fields: 'pixelSize',
        },
      },
      {
        updateDimensionProperties: {
          range: {
            sheetId: 0,
            dimension: 'COLUMNS',
            startIndex: 8,
            endIndex: 9,
          },
          properties: {
            pixelSize: 120, // 時間戳欄寬
          },
          fields: 'pixelSize',
        },
      },
      // 2. 設定描述欄位的換行
      {
        repeatCell: {
          range: {
            sheetId: 0,
            startRowIndex: 0,
            endRowIndex: 1000,
            startColumnIndex: 3,
            endColumnIndex: 4,
          },
          cell: {
            userEnteredFormat: {
              wrapStrategy: 'WRAP', // 自動換行
              verticalAlignment: 'TOP', // 靠上對齐
              textFormat: {
                fontSize: 10,
              },
            },
          },
          fields: 'userEnteredFormat',
        },
      },
      // 3. 設定標題列格式（加粗、背景色）
      {
        repeatCell: {
          range: {
            sheetId: 0,
            startRowIndex: 0,
            endRowIndex: 1,
            startColumnIndex: 0,
            endColumnIndex: 9, // 更新為 9 欄
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: {
                red: 0.2,
                green: 0.2,
                blue: 0.8,
                alpha: 1,
              },
              textFormat: {
                bold: true,
                fontSize: 12,
                foregroundColor: {
                  red: 1,
                  green: 1,
                  blue: 1,
                },
              },
              horizontalAlignment: 'CENTER',
              verticalAlignment: 'MIDDLE',
            },
          },
          fields: 'userEnteredFormat',
        },
      },
    ];

    const response = await sheets.spreadsheets.batchUpdate(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        requestBody: {
          requests: requests,
        },
      },
      { auth }
    );

    console.log('✅ Google Sheet 格式設定完成');
    return response;
  } catch (error) {
    console.error('❌ 格式設定失敗:', error.message);
    throw error;
  }
}

/**
 * 1. 從 YouTube 播放清單抓取影片
 */
async function getPlaylistVideos(playlistId, maxResults = 20) {
  const videos = [];
  let pageToken = undefined;
  let skippedCount = 0;

  try {
    while (videos.length < maxResults) {
      const response = await youtube.playlistItems.list({
        part: 'snippet,contentDetails',
        playlistId: playlistId,
        maxResults: Math.min(50, maxResults - videos.length),
        pageToken: pageToken,
        fields: 'items(snippet(title,description,publishedAt,thumbnails),contentDetails(videoId)),nextPageToken',
      });

      response.data.items?.forEach((item) => {
        // 跳過 "Private video" 的影片
        if (item.snippet.title === 'Private video') {
          console.log('⏭️  跳過 Private video');
          skippedCount++;
          return; // 繼續下一筆
        }

        videos.push({
          publishedAt: item.snippet.publishedAt,
          title: item.snippet.title,
          description: item.snippet.description,
          videoId: item.contentDetails.videoId,
          videoUrl: `https://www.youtube.com/watch?v=${item.contentDetails.videoId}`,
        });
      });

      pageToken = response.data.nextPageToken;
      if (!pageToken || videos.length >= maxResults) break;
    }

    if (skippedCount > 0) {
      console.log(`⏭️  已跳過 ${skippedCount} 個 Private video`);
    }

    return videos.slice(0, maxResults);
  } catch (error) {
    console.error('❌ 抓取 YouTube 播放清單失敗:', error.message);
    throw error;
  }
}

/**
 * 2. 初始化表頭（更新為新的欄位結構）
 * 每次執行都清空工作表重新開始
 */
async function initializeHeader() {
  try {
    const headerRow = [
      ['發布時間', '講師', '標題', '描述', 'YouTube連結', '主分類', '關鍵思維模型', '處理狀態', '時間戳'],
    ];

    console.log('🗑️  清空 podcasts 工作表...');
    
    // 清空整個工作表
    await sheets.spreadsheets.values.clear(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: 'podcasts!A:Z',
      },
      { auth }
    );

    // 寫入表頭
    await sheets.spreadsheets.values.update(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: 'podcasts!A1:I1',
        valueInputOption: 'RAW',
        resource: {
          values: headerRow,
        },
      },
      { auth }
    );

    console.log('✅ 表頭已建立（工作表已清空）');
  } catch (error) {
    console.error('❌ 表頭初始化失敗:', error.message);
    throw error;
  }
}

/**
 * 3. 將影片寫入 Google Sheet（從第二列開始，更新為新的欄位結構）
 */
async function appendToSheet(videos) {
  try {
    const rows = videos.map((video) => [
      formatDateTime(video.publishedAt), // A: 發布時間（台灣時間）
      extractInstructor(video.description), // B: 講師
      video.title, // C: 標題
      video.description.substring(0, 200), // D: 描述（限制前 200 個字元）
      video.videoUrl, // E: YouTube連結
      '', // F: 主分類（初始空白）
      '', // G: 關鍵思維模型（初始空白）
      '未分類', // H: 處理狀態
      formatDateTime(new Date().toISOString()), // I: 時間戳（台灣時間）
    ]);

    const request = {
      spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      range: 'podcasts!A2:I', // 從第二列開始
      valueInputOption: 'RAW',
      resource: {
        values: rows,
      },
    };

    const response = await sheets.spreadsheets.values.append(request, { auth });
    console.log(`✅ 成功新增 ${response.data.updates.updatedRows} 行`);
    return response;
  } catch (error) {
    console.error('❌ 寫入 Google Sheet 失敗:', error.message);
    throw error;
  }
}

/**
 * 4. 從 Google Sheet 讀取未分類的行（更新欄位索引）
 */
async function getUnclassifiedRows() {
  try {
    const response = await sheets.spreadsheets.values.get(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: 'podcasts!A:I',
      },
      { auth }
    );

    const rows = response.data.values || [];
    // 跳過標題行，找出「處理狀態」為「未分類」的行
    const unclassifiedRows = rows
      .map((row, index) => ({ row, rowIndex: index + 1 }))
      .filter((item) => item.row[7] === '未分類' && item.rowIndex > 1); // 處理狀態改到第 8 列 (索引 7)

    console.log(`📊 找到 ${unclassifiedRows.length} 筆未分類資料`);
    return unclassifiedRows;
  } catch (error) {
    console.error('❌ 讀取 Google Sheet 失敗:', error.message);
    throw error;
  }
}

/**
 * 5. 用 Gemini 從固定分類中選擇最適合的分類（使用 JSON 格式輸出）
 */
async function classifyWithGemini(title, description) {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-exp', // 實驗版模型
      generationConfig: {
        temperature: 0.1, // 降低隨機性，提高一致性
        responseMimeType: 'application/json',
      }
    });

    const prompt = `# Role (角色設定)
你是一位資深的內容分類專家，非常熟悉「大人學 (Daren Academy)」Podcast 的核心理念。你的專長是透過理性分析、賽局理論與專案管理的視角，將內容進行結構化分類。

# Goal (任務目標)
請閱讀我提供的 Podcast【標題】與【簡介】，根據下方的【分類規則】進行分析，並以 JSON 格式輸出結果。

# Taxonomy Rules (分類規則)

${CATEGORY_DEFINITIONS}

# 關鍵思維模型 (Mental Models)
請提取該集提到的核心邏輯工具，例如：
- 沉沒成本、機會成本、槓桿原理、MVP (最小可行性產品)
- 不對稱風險、有限/無限賽局、局的觀點
- 利害關係人分析、權力維度、帕累托法則
- 若無特定專有名詞，請總結其「底層邏輯」

# Input Data (輸入資料)
影片標題: ${title}

影片描述: ${description}

# Output Format (輸出格式)
請以 JSON 格式回應，結構如下：
{
  "main_category": "職涯發展",
  "mental_models": ["沉沒成本", "機會成本"],
  "confidence": "high"
}

注意事項：
1. main_category 必須從上述 7 個分類中選擇一個最核心的
2. mental_models 是陣列，列出 1-3 個關鍵思維模型或底層邏輯
3. confidence 表示分類信心度: high/medium/low
4. 只回應 JSON，不要其他說明文字`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text().trim();
    
    // 解析 JSON
    let classification;
    try {
      classification = JSON.parse(responseText);
    } catch (parseError) {
      console.error('   ⚠️  JSON 解析失敗，嘗試提取內容:', responseText);
      // 如果解析失敗，返回預設值
      classification = {
        main_category: '其他',
        mental_models: [],
        confidence: 'low'
      };
    }
    
    // 驗證分類是否在允許的清單中
    if (!CATEGORIES.includes(classification.main_category)) {
      console.log(`   ⚠️  分類 "${classification.main_category}" 不在允許清單中，改為「其他」`);
      classification.main_category = '其他';
    }
    
    console.log(`   分類結果: ${classification.main_category}`);
    console.log(`   思維模型: ${classification.mental_models.join(', ') || '無'}`);
    console.log(`   信心度: ${classification.confidence}`);
    
    return classification;
  } catch (error) {
    console.error('❌ Gemini 分類失敗:', error.message);
    return {
      main_category: '其他',
      mental_models: [],
      confidence: 'low'
    };
  }
}

/**
 * 6. 批量更新 Google Sheet 分類欄位（支援 JSON 格式）
 */
async function updateClassifications(unclassifiedRows) {
  try {
    const requests = [];

    for (const item of unclassifiedRows) {
      const row = item.row;
      const rowIndex = item.rowIndex;
      const title = row[2]; // 標題欄位改到第 3 列 (索引 2)
      const description = row[3]; // 描述欄位改到第 4 列 (索引 3)

      if (!title) continue; // 跳過空行

      console.log(`\n⏳ 正在分類: ${title.substring(0, 50)}...`);

      // 調用 Gemini 分類（返回 JSON 物件）
      const classification = await classifyWithGemini(title, description);

      // 記錄更新請求
      requests.push({
        range: `podcasts!F${rowIndex}`, // 主分類欄位
        values: [[classification.main_category]],
      });

      requests.push({
        range: `podcasts!G${rowIndex}`, // 關鍵思維模型欄位
        values: [[classification.mental_models.join(', ')]],
      });

      requests.push({
        range: `podcasts!H${rowIndex}`, // 處理狀態欄位
        values: [['已分類']],
      });

      // 為了避免 API 限制，每個請求之間加入延遲（10 秒確保不超過配額）
      await new Promise((resolve) => setTimeout(resolve, 10000));
    }

    // 批量更新
    if (requests.length > 0) {
      const batchUpdateRequest = {
        data: requests,
        valueInputOption: 'RAW',
      };

      const response = await sheets.spreadsheets.values.batchUpdate(
        {
          spreadsheetId: process.env.GOOGLE_SHEETS_ID,
          requestBody: batchUpdateRequest,
        },
        { auth }
      );

      console.log(`\n✅ 成功更新 ${response.data.totalUpdatedCells} 個儲存格`);
      return response;
    }
  } catch (error) {
    console.error('❌ 批量更新失敗:', error.message);
    throw error;
  }
}

/**
 * 7. 主流程協調
 */
async function main() {
  console.log('🚀 開始執行 YouTube 播放清單同步...\n');

  try {
    // 階段 0：初始化格式
    console.log('⚙️  第 0 階段：初始化 Google Sheet 格式...');
    await initializeSheetFormat();

    // 階段 0.5：初始化表頭
    console.log('\n📋 第 0.5 階段：初始化表頭...');
    await initializeHeader();

    // 階段 1：抓取影片
    console.log('\n📥 第 1 階段：從 YouTube 抓取影片...');
    const videos = await getPlaylistVideos(process.env.PLAYLIST_ID, 10); // 改為 10 筆避免超過配額
    console.log(`   找到 ${videos.length} 個影片\n`);

    // 階段 2：寫入 Google Sheet
    console.log('📝 第 2 階段：寫入 Google Sheet...');
    await appendToSheet(videos);

    // 階段 3：讀取未分類的行
    console.log('\n🔍 第 3 階段：讀取未分類的資料...');
    const unclassifiedRows = await getUnclassifiedRows();

    // 階段 4：用 Gemini 分類
    console.log('\n🤖 第 4 階段：用 Gemini AI 分類...');
    if (unclassifiedRows.length > 0) {
      await updateClassifications(unclassifiedRows);
    } else {
      console.log('   沒有未分類的資料');
    }

    console.log('\n✨ 完成！所有影片已同步和分類');
  } catch (error) {
    console.error('\n❌ 執行失敗:', error);
    process.exit(1);
  }
}

// ==================== 運行 ====================

main();
