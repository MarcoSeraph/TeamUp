require('dotenv').config();
const pool = require('../src/db/pool');

async function main() {
  try {
    const [rows] = await pool.query('SELECT id, username, nickname, role FROM `user`;');
    console.log(JSON.stringify(rows, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}
main();
