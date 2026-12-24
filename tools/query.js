// Tiny read-only query helper. Usage: node query.js <databaseKey> "SELECT ..."
// databaseKey: "config" | "data" | a raw database name.
const sql = require('mssql');
const cfg = require('./db');

async function runQuery(database, query) {
  const dbs = cfg.getDatabases();
  const dbName = database === 'config' ? dbs.config : database === 'data' ? dbs.data : database;
  const pool = await sql.connect({ ...cfg.getBaseConfig(), database: dbName });
  try {
    const result = await pool.request().query(query);
    return result;
  } finally {
    await pool.close();
  }
}

if (require.main === module) {
  const [dbKey, ...rest] = process.argv.slice(2);
  const query = rest.join(' ');
  if (!dbKey || !query) {
    console.error('Usage: node query.js <config|data|DbName> "SELECT ..."');
    process.exit(1);
  }
  runQuery(dbKey, query)
    .then(r => console.log(JSON.stringify(r.recordset, null, 2)))
    .catch(e => { console.error(e.message); process.exit(1); });
}

module.exports = { runQuery };
