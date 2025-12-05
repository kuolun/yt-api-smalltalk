// auth.js - Google Service Account 認證模組
// 支援從檔案或環境變數讀取認證資訊

const { google } = require('googleapis');
const fs = require('fs');

/**
 * 取得 Google Service Account 認證
 * 優先使用環境變數 GOOGLE_CREDENTIALS_JSON，若無則從檔案讀取
 * @returns {Object} credentials - Service Account 認證物件
 */
function getCredentials() {
  // 方案 A：從環境變數讀取 JSON 字串
  if (process.env.GOOGLE_CREDENTIALS_JSON) {
    console.log('✅ 使用環境變數 GOOGLE_CREDENTIALS_JSON 進行認證');
    try {
      return JSON.parse(process.env.GOOGLE_CREDENTIALS_JSON);
    } catch (error) {
      console.error('❌ 解析 GOOGLE_CREDENTIALS_JSON 失敗:', error.message);
      throw new Error('環境變數 GOOGLE_CREDENTIALS_JSON 格式錯誤');
    }
  }

  // 方案 B：從檔案讀取（本地開發用）
  if (process.env.GOOGLE_CREDENTIALS_PATH) {
    console.log('✅ 使用檔案路徑 GOOGLE_CREDENTIALS_PATH 進行認證');
    try {
      return JSON.parse(
        fs.readFileSync(process.env.GOOGLE_CREDENTIALS_PATH, 'utf-8')
      );
    } catch (error) {
      console.error('❌ 讀取認證檔案失敗:', error.message);
      throw new Error(`無法讀取檔案: ${process.env.GOOGLE_CREDENTIALS_PATH}`);
    }
  }

  // 都沒有設定
  throw new Error(
    '請設定環境變數 GOOGLE_CREDENTIALS_JSON 或 GOOGLE_CREDENTIALS_PATH'
  );
}

/**
 * 建立 Google Sheets 認證
 * @returns {JWT} auth - Google JWT 認證物件
 */
function createSheetsAuth() {
  const credentials = getCredentials();

  return new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
}

module.exports = {
  getCredentials,
  createSheetsAuth,
};

