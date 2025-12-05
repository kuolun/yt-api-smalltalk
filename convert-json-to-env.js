// convert-json-to-env.js - 將 Service Account JSON 檔案轉為環境變數格式
// 使用方式: node convert-json-to-env.js

const fs = require('fs');
require('dotenv').config();

console.log('🔧 Service Account JSON 轉環境變數工具\n');

try {
  // 讀取 JSON 檔案
  const filePath = process.env.GOOGLE_CREDENTIALS_PATH || './youtube-small-talk-83fc8f2f0ec3.json';
  
  if (!fs.existsSync(filePath)) {
    console.error(`❌ 找不到檔案: ${filePath}`);
    console.log('\n請確認：');
    console.log('1. JSON 檔案存在');
    console.log('2. 或在 .env 中設定 GOOGLE_CREDENTIALS_PATH');
    process.exit(1);
  }

  console.log(`📂 讀取檔案: ${filePath}`);
  
  const jsonContent = fs.readFileSync(filePath, 'utf-8');
  const jsonObject = JSON.parse(jsonContent);
  
  // 轉為單行字串
  const singleLineJson = JSON.stringify(jsonObject);
  
  console.log('\n✅ 轉換成功！\n');
  console.log('=' .repeat(80));
  console.log('📋 請複製以下內容到 Zeabur 的環境變數設定：');
  console.log('=' .repeat(80));
  console.log('\n變數名稱: GOOGLE_CREDENTIALS_JSON');
  console.log('\n變數值:');
  console.log(singleLineJson);
  console.log('\n' + '=' .repeat(80));
  
  console.log('\n💡 提示：');
  console.log('1. 在 Zeabur 控制台新增環境變數');
  console.log('2. 變數名稱填入: GOOGLE_CREDENTIALS_JSON');
  console.log('3. 變數值貼上上方的 JSON 字串');
  console.log('4. 儲存並重新部署');
  
  console.log('\n📊 JSON 資訊：');
  console.log(`   - Project ID: ${jsonObject.project_id}`);
  console.log(`   - Client Email: ${jsonObject.client_email}`);
  console.log(`   - 字串長度: ${singleLineJson.length} 字元`);
  
} catch (error) {
  console.error('\n❌ 轉換失敗:', error.message);
  process.exit(1);
}

