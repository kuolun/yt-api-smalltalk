// test-classification.js - 測試 Gemini 分類準確度的腳本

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
 */
function extractInstructor(description) {
  if (!description) return '';
  
  const instructors = [];
  
  if (description.includes('#Bryan')) {
    instructors.push('Bryan');
  }
  
  if (description.includes('#Joe')) {
    instructors.push('Joe');
  }
  
  return instructors.join(', ');
}

/**
 * 從 YouTube 播放清單抓取影片
 */
async function getPlaylistVideos(playlistId, maxResults = 5) {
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
          return;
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
 * 用 Gemini 分類（使用 JSON 格式輸出）
 */
async function classifyWithGemini(title, description) {
  try {
    const model = genAI.getGenerativeModel({ 
      model: 'gemini-2.0-flash-exp', // 實驗版模型
      generationConfig: {
        temperature: 0.1,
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
 * 將測試結果寫入 Google Sheet 的 test_results 工作表
 * 如果工作表為空或只有表頭，則清空重建；否則保留現有資料
 */
async function writeTestResults(results) {
  try {
    // 檢查工作表內容
    const checkResponse = await sheets.spreadsheets.values.get(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: 'test_results!A:I',
      },
      { auth }
    );

    const existingRows = checkResponse.data.values || [];

    // 準備表頭
    const headerRow = [
      ['發布時間', '講師', '標題', '描述', 'YouTube連結', '主分類', '關鍵思維模型', '信心度', '處理時間(秒)']
    ];

    // 準備資料行
    const dataRows = results.map(result => [
      formatDateTime(result.publishedAt),
      result.instructor,
      result.title,
      result.description.substring(0, 200),
      result.videoUrl,
      result.classification.main_category,
      result.classification.mental_models.join(', '),
      result.classification.confidence,
      result.processingTime.toFixed(2)
    ]);

    let response;

    // 如果工作表為空，或只有表頭（1 行），則清空重建
    if (existingRows.length <= 1) {
      console.log('\n📝 test_results 工作表為空或只有表頭，清空並重建...');
      
      // 清空整個工作表
      await sheets.spreadsheets.values.clear(
        {
          spreadsheetId: process.env.GOOGLE_SHEETS_ID,
          range: 'test_results!A:Z',
        },
        { auth }
      );

      // 合併表頭和資料
      const allRows = [...headerRow, ...dataRows];

      // 寫入 Google Sheet
      response = await sheets.spreadsheets.values.update(
        {
          spreadsheetId: process.env.GOOGLE_SHEETS_ID,
          range: 'test_results!A1',
          valueInputOption: 'RAW',
          resource: {
            values: allRows,
          },
        },
        { auth }
      );

      console.log(`✅ 測試結果已寫入 Google Sheets (test_results 工作表)`);
      console.log(`   更新了 ${response.data.updatedRows} 行（已清空舊資料）`);
    } else {
      console.log(`\n📊 test_results 工作表已有 ${existingRows.length - 1} 筆資料，將 append 新資料`);
      
      // Append 新資料
      response = await sheets.spreadsheets.values.append(
        {
          spreadsheetId: process.env.GOOGLE_SHEETS_ID,
          range: 'test_results!A:I',
          valueInputOption: 'RAW',
          resource: {
            values: dataRows,
          },
        },
        { auth }
      );

      console.log(`✅ 測試結果已追加到 Google Sheets (test_results 工作表)`);
      console.log(`   新增了 ${response.data.updates.updatedRows} 行`);
    }

    return response;
  } catch (error) {
    console.error('❌ 寫入 Google Sheet 失敗:', error.message);
    console.log('💡 提示：請確認 Google Sheets 中已建立 "test_results" 工作表');
    throw error;
  }
}

/**
 * 顯示美觀的測試結果
 */
function displayResults(results) {
  console.log('\n' + '='.repeat(80));
  console.log('📊 測試結果總覽');
  console.log('='.repeat(80));

  results.forEach((result, index) => {
    console.log(`\n【第 ${index + 1} 筆】`);
    console.log(`📺 標題: ${result.title}`);
    console.log(`👤 講師: ${result.instructor || '未標註'}`);
    console.log(`📅 發布: ${formatDateTime(result.publishedAt)}`);
    console.log(`🏷️  主分類: ${result.classification.main_category}`);
    console.log(`🧠 思維模型: ${result.classification.mental_models.join(', ') || '無'}`);
    console.log(`📈 信心度: ${result.classification.confidence}`);
    console.log(`⏱️  處理時間: ${result.processingTime.toFixed(2)} 秒`);
    console.log(`🔗 連結: ${result.videoUrl}`);
  });

  // 統計資訊
  console.log('\n' + '='.repeat(80));
  console.log('📈 統計資訊');
  console.log('='.repeat(80));

  const categoryCount = {};
  results.forEach(result => {
    const cat = result.classification.main_category;
    categoryCount[cat] = (categoryCount[cat] || 0) + 1;
  });

  console.log('\n分類分布:');
  Object.entries(categoryCount).forEach(([category, count]) => {
    console.log(`  ${category}: ${count} 筆`);
  });

  const avgTime = results.reduce((sum, r) => sum + r.processingTime, 0) / results.length;
  console.log(`\n平均處理時間: ${avgTime.toFixed(2)} 秒`);

  const highConfidence = results.filter(r => r.classification.confidence === 'high').length;
  console.log(`高信心度分類: ${highConfidence}/${results.length} 筆 (${(highConfidence/results.length*100).toFixed(1)}%)`);
}

/**
 * 主流程
 */
async function main() {
  console.log('🧪 開始測試 Gemini 分類功能...\n');
  console.log('📋 測試設定:');
  console.log(`   - 測試數量: 5 筆`);
  console.log(`   - 播放清單: ${process.env.PLAYLIST_ID}`);
  console.log(`   - Gemini 模型: gemini-2.0-flash-exp`);
  console.log(`   - Temperature: 0.1\n`);

  try {
    // 階段 1：抓取影片
    console.log('📥 階段 1：從 YouTube 抓取影片...');
    const videos = await getPlaylistVideos(process.env.PLAYLIST_ID, 5);
    console.log(`   找到 ${videos.length} 個影片\n`);

    // 階段 2：逐一分類並記錄結果
    console.log('🤖 階段 2：用 Gemini AI 分類...\n');
    const results = [];

    for (let i = 0; i < videos.length; i++) {
      const video = videos[i];
      console.log(`⏳ [${i + 1}/${videos.length}] 正在分類: ${video.title.substring(0, 50)}...`);

      const startTime = Date.now();
      const classification = await classifyWithGemini(video.title, video.description);
      const processingTime = (Date.now() - startTime) / 1000;

      console.log(`   ✅ 分類: ${classification.main_category}`);
      console.log(`   🧠 思維模型: ${classification.mental_models.join(', ') || '無'}`);
      console.log(`   📈 信心度: ${classification.confidence}`);
      console.log(`   ⏱️  耗時: ${processingTime.toFixed(2)} 秒\n`);

      results.push({
        ...video,
        instructor: extractInstructor(video.description),
        classification,
        processingTime,
      });

      // 避免 API 限制，每個請求之間加入延遲（10 秒確保不超過配額）
      if (i < videos.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 10000));
      }
    }

    // 階段 3：顯示結果
    displayResults(results);

    // 階段 4：寫入 Google Sheets
    console.log('\n📝 階段 3：寫入 Google Sheets...');
    await writeTestResults(results);

    console.log('\n✨ 測試完成！請檢查:');
    console.log('   1. 上方的終端機輸出結果');
    console.log('   2. Google Sheets 的 test_results 工作表');
    console.log('   3. 評估分類準確度是否符合預期\n');
    console.log('💡 如果準確度不佳，可以調整 Prompt 後重新測試');
  } catch (error) {
    console.error('\n❌ 測試失敗:', error);
    process.exit(1);
  }
}

// ==================== 運行 ====================

main();

