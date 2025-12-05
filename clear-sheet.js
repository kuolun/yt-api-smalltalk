// clear-sheet.js - 清空指定的 Google Sheets 工作表

const { google } = require('googleapis');
const readline = require('readline');
const { createSheetsAuth } = require('./auth');
require('dotenv').config();

// ==================== 初始化 ====================

const sheets = google.sheets('v4');

// 使用統一的認證模組（支援環境變數或檔案）
const auth = createSheetsAuth();

// ==================== 工具函數 ====================

/**
 * 創建 readline 介面用於互動式輸入
 */
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

/**
 * 詢問使用者問題
 */
function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

/**
 * 清空指定的工作表
 */
async function clearSheet(sheetName) {
  try {
    console.log(`\n🔍 檢查工作表 "${sheetName}" 的內容...`);

    // 先檢查工作表是否有資料
    const response = await sheets.spreadsheets.values.get(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: `${sheetName}!A:Z`,
      },
      { auth }
    );

    const existingRows = response.data.values || [];

    if (existingRows.length === 0) {
      console.log(`✅ 工作表 "${sheetName}" 已經是空的，無需清空`);
      return;
    }

    console.log(`📊 工作表 "${sheetName}" 目前有 ${existingRows.length} 行資料`);

    // 詢問確認
    const confirm = await question(`\n⚠️  確定要清空工作表 "${sheetName}" 嗎？(y/n): `);

    if (confirm.toLowerCase() !== 'y' && confirm.toLowerCase() !== 'yes') {
      console.log('❌ 已取消清空操作');
      return;
    }

    // 清空工作表
    console.log(`\n🗑️  正在清空工作表 "${sheetName}"...`);
    
    await sheets.spreadsheets.values.clear(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
        range: `${sheetName}!A:Z`,
      },
      { auth }
    );

    console.log(`✅ 成功清空工作表 "${sheetName}"！`);
    console.log(`   已刪除 ${existingRows.length} 行資料`);
  } catch (error) {
    if (error.message.includes('Unable to parse range')) {
      console.error(`❌ 找不到工作表 "${sheetName}"，請確認名稱是否正確`);
    } else {
      console.error('❌ 清空失敗:', error.message);
    }
    throw error;
  }
}

/**
 * 列出所有可用的工作表
 */
async function listSheets() {
  try {
    const response = await sheets.spreadsheets.get(
      {
        spreadsheetId: process.env.GOOGLE_SHEETS_ID,
      },
      { auth }
    );

    const sheetsList = response.data.sheets || [];
    
    console.log('\n📋 可用的工作表：');
    sheetsList.forEach((sheet, index) => {
      const title = sheet.properties.title;
      const rowCount = sheet.properties.gridProperties?.rowCount || 0;
      console.log(`   ${index + 1}. ${title} (${rowCount} 行)`);
    });

    return sheetsList.map(sheet => sheet.properties.title);
  } catch (error) {
    console.error('❌ 無法列出工作表:', error.message);
    throw error;
  }
}

/**
 * 主流程
 */
async function main() {
  console.log('🧹 Google Sheets 工作表清空工具\n');

  try {
    // 檢查命令行參數
    const args = process.argv.slice(2);
    
    if (args.includes('-h') || args.includes('--help')) {
      console.log('使用方式:');
      console.log('  node clear-sheet.js [工作表名稱]');
      console.log('  node clear-sheet.js -l, --list     # 列出所有工作表');
      console.log('  node clear-sheet.js -h, --help     # 顯示說明');
      console.log('\n範例:');
      console.log('  node clear-sheet.js podcasts       # 清空 podcasts 工作表');
      console.log('  node clear-sheet.js test_results   # 清空 test_results 工作表');
      console.log('  node clear-sheet.js -l             # 列出所有工作表');
      rl.close();
      return;
    }

    if (args.includes('-l') || args.includes('--list')) {
      await listSheets();
      rl.close();
      return;
    }

    let sheetName;

    // 如果有提供工作表名稱，直接使用
    if (args.length > 0) {
      sheetName = args[0];
    } else {
      // 否則列出所有工作表並讓使用者選擇
      const availableSheets = await listSheets();
      
      if (availableSheets.length === 0) {
        console.log('\n❌ 沒有可用的工作表');
        rl.close();
        return;
      }

      sheetName = await question('\n請輸入要清空的工作表名稱: ');
      
      if (!sheetName) {
        console.log('❌ 未提供工作表名稱');
        rl.close();
        return;
      }
    }

    // 清空工作表
    await clearSheet(sheetName);

  } catch (error) {
    console.error('\n❌ 執行失敗:', error.message);
    process.exit(1);
  } finally {
    rl.close();
  }
}

// ==================== 運行 ====================

main();

