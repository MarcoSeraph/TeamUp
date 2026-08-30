require('dotenv').config();
const mysql = require('mysql2/promise');

async function run() {
  const pool = mysql.createPool({
    socketPath: '/tmp/mysql.sock',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'teamup',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 1
  });

  console.log('Adding nickname column to lineup_player table...');

  try {
    await pool.query(
      `ALTER TABLE \`lineup_player\` 
       ADD COLUMN \`nickname\` VARCHAR(50) DEFAULT NULL COMMENT 'External player nickname' 
       AFTER \`jersey_number\``
    );
    console.log('✓ Success: Column nickname added to lineup_player.');
  } catch (err) {
    if (err.code === 'ER_DUP_COLUMN' || err.message.includes('Multiple columns')) {
      console.log('⚠ Column nickname already exists, skipped.');
    } else {
      console.error('✗ Failed to alter table:', err);
      process.exit(1);
    }
  }

  await pool.end();
}

run().catch(console.error);
