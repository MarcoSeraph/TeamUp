require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const players = [
  { jersey_number: 1, username: 'Frank（林赞）', role: 'member', ability_tier: 'A', position: 'GK' },
  { jersey_number: 2, username: '桂武斌', role: 'member', ability_tier: 'B', position: 'LB,CB,RB' },
  { jersey_number: 3, username: '陈科荣', role: 'member', ability_tier: 'B', position: 'RB,LB,LM,RM' },
  { jersey_number: 5, username: '候作韩', role: 'member', ability_tier: 'C', position: 'CM,CDM' },
  { jersey_number: 6, username: '柳志海', role: 'member', ability_tier: 'B', position: 'LB,CB,RB' },
  { jersey_number: 7, username: '毛杨挺', role: 'member', ability_tier: 'A', position: 'CM,CDM,LB' },
  { jersey_number: 10, username: '王洋', role: 'member', ability_tier: 'A', position: 'CM,CDM,ST,RM,LM' },
  { jersey_number: 13, username: '马志成', role: 'member', ability_tier: 'A', position: 'GK,ST' },
  { jersey_number: 14, username: '陈轩', role: 'member', ability_tier: 'B', position: 'ST,CB,CDM,CM' },
  { jersey_number: 15, username: '高李', role: 'editor', ability_tier: 'A', position: 'LM,RM,LB,RB' },
  { jersey_number: 16, username: '倪力', role: 'member', ability_tier: 'B', position: 'CM,CDM,ST' },
  { jersey_number: 18, username: '王小川', role: 'captain', ability_tier: 'A', position: 'CM,CDM,ST' },
  { jersey_number: 20, username: '杨光伟', role: 'member', ability_tier: 'C', position: 'ST' },
  { jersey_number: 21, username: '陈力博', role: 'admin', ability_tier: 'A', position: 'LM,RM,LB,RB,CAM' },
  { jersey_number: 25, username: '余晨轩', role: 'member', ability_tier: 'A', position: 'LM,RM,CAM' },
  { jersey_number: 26, username: '毛益航', role: 'member', ability_tier: 'D', position: 'RM,LM,LB,RB' },
  { jersey_number: 34, username: '陈逸', role: 'member', ability_tier: 'D', position: 'CB' },
  { jersey_number: 56, username: '申屠晓东', role: 'member', ability_tier: 'C', position: 'ST,LM,RM' },
  { jersey_number: 79, username: '张驰', role: 'captain', ability_tier: 'C', position: 'CM,ST' },
  { jersey_number: 83, username: '卢彪', role: 'member', ability_tier: 'B', position: 'LM,RM,LB,RB' },
  { jersey_number: 91, username: '肖忠炳', role: 'member', ability_tier: 'C', position: 'ST,LM,RM' },
  { jersey_number: 97, username: '沈之瑞', role: 'member', ability_tier: 'B', position: 'GK,ST' },
  { jersey_number: 11, username: '汪本健', role: 'member', ability_tier: 'B', position: 'ST,LM,RM' },
  { jersey_number: 98, username: '林彬祥', role: 'member', ability_tier: 'D', position: 'ST' },
  { jersey_number: 77, username: '孙李助', role: 'member', ability_tier: 'B', position: 'LB,LM' },
  { jersey_number: 19, username: '郦丁浩', role: 'member', ability_tier: 'B', position: 'ST,CDM,CB' },
  { jersey_number: 66, username: '胡激东', role: 'member', ability_tier: 'C', position: 'ST,LM,RM' },
  { jersey_number: 22, username: '徐岚', role: 'member', ability_tier: 'B', position: 'CB,ST' }
];

const DEFAULT_PASSWORD = '123456';
const SALT_ROUNDS = 10;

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

  console.log(`Starting import of ${players.length} players...`);

  // Hash password once to save CPU cycles
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

  let successCount = 0;
  let failCount = 0;

  for (const p of players) {
    try {
      // Check if user already exists
      const [existing] = await pool.query('SELECT id FROM `user` WHERE username = ?', [p.username]);
      if (existing.length > 0) {
        console.log(`[Skip] User "${p.username}" already exists.`);
        continue;
      }

      await pool.query(
        `INSERT INTO \`user\` (username, nickname, password_hash, jersey_number, role, ability_tier, position)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [p.username, p.username, passwordHash, p.jersey_number, p.role, p.ability_tier, p.position]
      );
      console.log(`[Success] Imported "${p.username}" (Jersey #${p.jersey_number}, Role: ${p.role})`);
      successCount++;
    } catch (err) {
      console.error(`[Error] Failed to import "${p.username}":`);
      console.error(err);
      failCount++;
    }
  }

  console.log(`\nImport complete! Success: ${successCount}, Failed: ${failCount}`);
  await pool.end();
}

run().catch(console.error);
