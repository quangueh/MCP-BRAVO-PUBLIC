// extract_schema.js - READ-ONLY schema snapshot to knowledge/<db>/*.json
// Usage: node extract_schema.js
// Reads connection + database names from db.config.local.json (never hardcoded).
const sql = require('mssql');
const fs = require('fs');
const path = require('path');
const cfg = require('./db');

const KNOWLEDGE_DIR = path.join(__dirname, 'knowledge');

async function getTableColumns(pool, dbName, tableName) {
  const r = await pool.request()
    .input('db', sql.NVarChar(128), dbName)
    .input('tbl', sql.NVarChar(128), tableName)
    .query(`
      SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, NUMERIC_PRECISION,
             NUMERIC_SCALE, IS_NULLABLE, COLUMN_DEFAULT, ORDINAL_POSITION
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_CATALOG = @db AND TABLE_NAME = @tbl
      ORDER BY ORDINAL_POSITION`);
  return r.recordset;
}

async function getForeignKeys(pool) {
  const r = await pool.request().query(`
    SELECT fk.name AS FK_NAME, tp.name AS PARENT_TABLE, cp.name AS PARENT_COLUMN,
           tr.name AS REFERENCE_TABLE, cr.name AS REFERENCE_COLUMN
    FROM sys.foreign_keys fk
    INNER JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
    INNER JOIN sys.tables tp ON fkc.parent_object_id = tp.object_id
    INNER JOIN sys.columns cp ON fkc.parent_object_id = cp.object_id AND fkc.parent_column_id = cp.column_id
    INNER JOIN sys.tables tr ON fkc.referenced_object_id = tr.object_id
    INNER JOIN sys.columns cr ON fkc.referenced_object_id = cr.object_id AND fkc.referenced_column_id = cr.column_id
    ORDER BY tp.name`);
  return r.recordset;
}

async function getIndexes(pool) {
  const r = await pool.request().query(`
    SELECT t.name AS TableName, i.name AS IndexName, i.type_desc AS IndexType,
           i.is_primary_key, i.is_unique,
           STRING_AGG(c.name, ', ') WITHIN GROUP (ORDER BY ic.key_ordinal) AS Columns
    FROM sys.indexes i
    INNER JOIN sys.index_columns ic ON i.object_id = ic.object_id AND i.index_id = ic.index_id
    INNER JOIN sys.columns c ON ic.object_id = c.object_id AND ic.column_id = c.column_id
    INNER JOIN sys.tables t ON i.object_id = t.object_id
    WHERE i.name IS NOT NULL AND t.is_ms_shipped = 0
    GROUP BY t.name, i.name, i.type_desc, i.is_primary_key, i.is_unique
    ORDER BY t.name, i.name`);
  return r.recordset;
}

async function getViews(pool) {
  const r = await pool.request().query(`
    SELECT TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.VIEWS
    ORDER BY TABLE_SCHEMA, TABLE_NAME`);
  return r.recordset;
}

async function getStoredProcs(pool) {
  const r = await pool.request().query(`
    SELECT SCHEMA_NAME(o.schema_id) AS ROUTINE_SCHEMA, o.name AS ROUTINE_NAME,
           'PROCEDURE' AS ROUTINE_TYPE, m.definition AS ROUTINE_DEFINITION
    FROM sys.procedures o
    LEFT JOIN sys.sql_modules m ON o.object_id = m.object_id
    ORDER BY SCHEMA_NAME(o.schema_id), o.name`);
  return r.recordset;
}

async function extractDatabase(dbName) {
  const dbDir = path.join(KNOWLEDGE_DIR, dbName);
  fs.mkdirSync(dbDir, { recursive: true });
  const pool = await sql.connect({ ...cfg.getBaseConfig(), database: dbName });
  try {
    console.log(`\nExtracting: ${dbName}`);
    const tables = (await pool.request().query(`
      SELECT TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_SCHEMA, TABLE_NAME`)).recordset;
    const tableNames = tables.map(t => `${t.TABLE_SCHEMA}.${t.TABLE_NAME}`);

    const fks = await getForeignKeys(pool);
    const indexes = await getIndexes(pool);
    const views = await getViews(pool);
    const procs = await getStoredProcs(pool);

    fs.writeFileSync(path.join(dbDir, '_tables.json'), JSON.stringify(tableNames, null, 2));
    fs.writeFileSync(path.join(dbDir, '_foreign_keys.json'), JSON.stringify(fks, null, 2));
    fs.writeFileSync(path.join(dbDir, '_indexes.json'), JSON.stringify(indexes, null, 2));
    fs.writeFileSync(path.join(dbDir, '_views.json'), JSON.stringify(views, null, 2));
    fs.writeFileSync(path.join(dbDir, '_procedures.json'), JSON.stringify(procs, null, 2));

    let processed = 0;
    for (const tableName of tableNames) {
      try {
        const [schema, tbl] = tableName.split('.');
        const columns = await getTableColumns(pool, dbName, tbl);
        fs.writeFileSync(path.join(dbDir, `${schema}_${tbl}.json`), JSON.stringify({
          table: tableName,
          columns: columns.map(c => ({
            name: c.COLUMN_NAME, type: c.DATA_TYPE, maxLength: c.CHARACTER_MAXIMUM_LENGTH,
            precision: c.NUMERIC_PRECISION, scale: c.NUMERIC_SCALE,
            nullable: c.IS_NULLABLE === 'YES', default: c.COLUMN_DEFAULT
          }))
        }, null, 2));
        processed++;
      } catch (e) {
        console.error(`Error on ${tableName}: ${e.message}`);
      }
    }
    console.log(`  tables=${tableNames.length} fks=${fks.length} indexes=${indexes.length} views=${views.length} procs=${procs.length} columnsDone=${processed}`);
    return { tables: tableNames.length, foreignKeys: fks.length, indexes: indexes.length, views: views.length, procedures: procs.length };
  } finally {
    await pool.close();
  }
}

async function main() {
  const dbs = cfg.getDatabases();
  const summary = {};
  for (const db of dbs.all) {
    try { summary[db] = await extractDatabase(db); }
    catch (e) { console.error(`Error in ${db}: ${e.message}`); summary[db] = { error: e.message }; }
  }
  fs.writeFileSync(path.join(KNOWLEDGE_DIR, '_summary.json'), JSON.stringify(summary, null, 2));
  console.log('\n=== SUMMARY ===\n' + JSON.stringify(summary, null, 2));
}

main().catch(e => { console.error(e); process.exit(1); });
