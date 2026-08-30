require('dotenv').config();
const mysql = require('mysql2/promise');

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

  console.log('Running database migrations for Uniform statistics...');

  // 1. Add height, weight, shirt_size to user table
  try {
    await pool.query(`
      ALTER TABLE \`user\` 
        ADD COLUMN \`height\` INT UNSIGNED DEFAULT NULL COMMENT 'Height in cm' AFTER \`jersey_number\`,
        ADD COLUMN \`weight\` DECIMAL(5,2) DEFAULT NULL COMMENT 'Weight in kg' AFTER \`height\`,
        ADD COLUMN \`shirt_size\` VARCHAR(10) DEFAULT NULL COMMENT 'Shirt size' AFTER \`weight\`,
        ADD INDEX \`idx_jersey_number\` (\`jersey_number\`)
    `);
    console.log('[Success] Added height, weight, shirt_size and idx_jersey_number index to user table.');
  } catch (err) {
    if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_DUP_KEYNAME') {
      console.log('[Skip] User table columns/index already exist.');
    } else {
      console.error('[Error] Failed to alter user table:', err.message);
    }
  }

  // 2. Add composite index on attendance table
  try {
    await pool.query(`
      ALTER TABLE \`attendance\`
        ADD INDEX \`idx_user_status\` (\`user_id\`, \`status\`)
    `);
    console.log('[Success] Added idx_user_status index to attendance table.');
  } catch (err) {
    if (err.code === 'ER_DUP_KEYNAME') {
      console.log('[Skip] Attendance table index already exists.');
    } else {
      console.error('[Error] Failed to alter attendance table:', err.message);
    }
  }

  await pool.end();
  console.log('Migration complete!');
}

run().catch(console.error);
