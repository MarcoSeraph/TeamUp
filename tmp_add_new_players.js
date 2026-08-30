require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const newPlayers = [
  {
    jersey_number: 74,
    username: '颜扬祎',
    role: 'member',
    ability_tier: 'B',
    position: 'CM,CDM,CB,ST',
    age: 26
  },
  {
    jersey_number: 24,
    username: '王天旭',
    role: 'member',
    ability_tier: 'B',
    position: 'RB,CDM,RM',
    age: 22
  }
];

const DEFAULT_PASSWORD = '123456';
const SALT_ROUNDS = 10;

async function run() {
  const pool = mysql.createPool({
    socketPath: '/tmp/mysql.sock',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'teamup',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 5
  });

  console.log(`Starting insertion of ${newPlayers.length} players...`);

  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

  let successCount = 0;
  let failCount = 0;

  for (const p of newPlayers) {
    try {
      // Check if user already exists
      const [existing] = await pool.query('SELECT id FROM `user` WHERE username = ?', [p.username]);
      if (existing.length > 0) {
        console.log(`[Skip] User "${p.username}" already exists.`);
        continue;
      }

      await pool.query(
        `INSERT INTO \`user\` (username, nickname, password_hash, jersey_number, role, ability_tier, position, age)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [p.username, p.username, passwordHash, p.jersey_number, p.role, p.ability_tier, p.position, p.age]
      );
      console.log(`[Success] Imported "${p.username}" (Jersey #${p.jersey_number}, Role: ${p.role}, Age: ${p.age})`);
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
