/**
 * MySQL connection pool using mysql2/promise.
 * Reads configuration from environment variables loaded by dotenv.
 */
const mysql = require('mysql2/promise');

let pool;

if (process.env.NODE_ENV === 'test' && globalThis.__TEST_POOL__) {
  pool = globalThis.__TEST_POOL__;
} else {
  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'teamup',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    // Return DATETIME / TIMESTAMP as strings instead of JS Date objects
    dateStrings: true,
  });
}

module.exports = pool;
