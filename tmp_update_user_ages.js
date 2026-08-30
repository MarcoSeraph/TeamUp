require('dotenv').config();
const mysql = require('mysql2/promise');

const playerAges = [
  { username: 'Frank（林赞）', age: 45 },
  { username: '桂武斌', age: 25 },
  { username: '陈科荣', age: 45 },
  { username: '候作韩', age: 46 },
  { username: '柳志海', age: 40 },
  { username: '毛杨挺', age: 39 },
  { username: '王洋', age: 37 },
  { username: '马志成', age: 31 },
  { username: '陈轩', age: 42 },
  { username: '高李', age: 33 },
  { username: '倪力', age: 41 },
  { username: '王小川', age: 42 },
  { username: '杨光伟', age: 50 },
  { username: '陈力博', age: 24 },
  { username: '余晨轩', age: 24 },
  { username: '毛益航', age: 45 },
  { username: '陈逸', age: 44 },
  { username: '申屠晓东', age: 44 },
  { username: '张驰', age: 46 },
  { username: '卢彪', age: 46 },
  { username: '肖忠炳', age: 47 },
  { username: '沈之瑞', age: 25 },
  { username: '汪本健', age: 54 },
  { username: '林彬祥', age: 53 },
  { username: '孙李助', age: 38 },
  { username: '郦丁浩', age: 33 },
  { username: '胡激东', age: 42 },
  { username: '徐岚', age: 40 }
];

async function run() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'teamup',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 5
  });

  console.log(`Starting to update age field for ${playerAges.length} players...`);

  let successCount = 0;
  let failCount = 0;

  for (const p of playerAges) {
    try {
      const [result] = await pool.query(
        'UPDATE `user` SET age = ? WHERE username = ?',
        [p.age, p.username]
      );
      if (result.affectedRows > 0) {
        console.log(`[Success] Updated "${p.username}" with age ${p.age}`);
        successCount++;
      } else {
        console.log(`[Skip] User "${p.username}" not found in database.`);
        failCount++;
      }
    } catch (err) {
      console.error(`[Error] Failed to update "${p.username}": ${err.message}`);
      failCount++;
    }
  }

  console.log(`\nAge update complete! Success: ${successCount}, Failed/Skipped: ${failCount}`);
  await pool.end();
}

run().catch(console.error);
