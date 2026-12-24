// sync_all.js - READ-ONLY snapshot: schema + definitions (+ optional small data dump)
// Usage: node sync_all.js [maxDumpRows=2000] [--no-data]
// Output: ./knowledge/<db>/... and ./knowledge/{procs,views_dump}/<db>/*
// WARNING: data dumps may contain personal/business data. Keep local; never commit.
const sql = require('mssql');
const fs = require('fs');
const path = require('path');
const cfg = require('./db');

const KNOWLEDGE_DIR = path.join(__dirname, 'knowledge');
const NO_DATA = process.argv.includes('--no-data');
const MAX_DUMP_ROWS = parseInt(process.argv.find(a => /^\d+$/.test(a)) || '2000', 10);
const BINARY_TYPES = new Set(['varbinary', 'binary', 'image', 'timestamp', 'rowversion']);
const safe = s => String(s).replace(/[<>:"/\\|?*.\s]/g, '_');

async function q(pool, text) {
  return (await pool.request().query(text)).recordset;
}

async function syncSchema(pool, dbName, dbDir) {
  const tables = await q(pool, `
    SELECT TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_TYPE='BASE TABLE' ORDER BY TABLE_SCHEMA, TABLE_NAME`);
  const tableNames = tables.map(t => `${t.TABLE_SCHEMA}.${t.TABLE_NAME}`);
  fs.writeFileSync(path.join(dbDir, '_tables.json'), JSON.stringify(tableNames, null, 2));

  const fks = await q(pool, `
    SELECT fk.name AS FK_NAME, tp.name AS PARENT_TABLE, cp.name AS PARENT_COLUMN,
           tr.name AS REFERENCE_TABLE, cr.name AS REFERENCE_COLUMN
    FROM sys.foreign_keys fk
    INNER JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
    INNER JOIN sys.tables tp ON fkc.parent_object_id = tp.object_id
    INNER JOIN sys.columns cp ON fkc.parent_object_id = cp.object_id AND fkc.parent_column_id = cp.column_id
    INNER JOIN sys.tables tr ON fkc.referenced_object_id = tr.object_id
    INNER JOIN sys.columns cr ON fkc.referenced_object_id = cr.object_id AND fkc.referenced_column_id = cr.column_id
    ORDER BY tp.name`);
  fs.writeFileSync(path.join(dbDir, '_foreign_keys.json'), JSON.stringify(fks, null, 2));

  const idx = await q(pool, `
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
  fs.writeFileSync(path.join(dbDir, '_indexes.json'), JSON.stringify(idx, null, 2));

  const views = await q(pool, `SELECT TABLE_SCHEMA, TABLE_NAME FROM INFORMATION_SCHEMA.VIEWS ORDER BY 1,2`);
  fs.writeFileSync(path.join(dbDir, '_views.json'), JSON.stringify(views, null, 2));

  const routines = await q(pool, `
    SELECT SCHEMA_NAME(o.schema_id) AS sch, o.name AS name, o.type AS otype, m.definition AS def
    FROM sys.objects o LEFT JOIN sys.sql_modules m ON o.object_id = m.object_id
    WHERE o.type IN ('P','FN','IF','TF','FS','FT') AND o.is_ms_shipped = 0
    ORDER BY 1,2`);
  const isProc = r => String(r.otype).trim() === 'P';
  fs.writeFileSync(path.join(dbDir, '_procedures.json'), JSON.stringify(
    routines.filter(isProc).map(r => ({ ROUTINE_SCHEMA: r.sch, ROUTINE_NAME: r.name, ROUTINE_TYPE: 'PROCEDURE', ROUTINE_DEFINITION: r.def })), null, 2));
  fs.writeFileSync(path.join(dbDir, '_functions.json'), JSON.stringify(
    routines.filter(r => !isProc(r)).map(r => ({ ROUTINE_SCHEMA: r.sch, ROUTINE_NAME: r.name, ROUTINE_TYPE: r.otype, ROUTINE_DEFINITION: r.def })), null, 2));

  const procDir = path.join(KNOWLEDGE_DIR, 'procs', dbName);
  fs.mkdirSync(procDir, { recursive: true });
  for (const r of routines) if (r.def) fs.writeFileSync(path.join(procDir, safe(r.name) + '.sql'), r.def, 'utf8');

  const viewDir = path.join(KNOWLEDGE_DIR, 'views_dump', dbName);
  fs.mkdirSync(viewDir, { recursive: true });
  const viewDefs = await q(pool, `
    SELECT SCHEMA_NAME(o.schema_id) AS sch, o.name AS name, m.definition AS def
    FROM sys.objects o JOIN sys.sql_modules m ON o.object_id = m.object_id
    WHERE o.type='V' AND o.is_ms_shipped=0 ORDER BY 1,2`);
  for (const v of viewDefs) if (v.def) fs.writeFileSync(path.join(viewDir, safe(v.name) + '.sql'), v.def, 'utf8');

  for (const t of tableNames) {
    const [sch, tbl] = t.split('.');
    try {
      const cols = await q(pool, `
        SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, NUMERIC_PRECISION,
               NUMERIC_SCALE, IS_NULLABLE, COLUMN_DEFAULT, ORDINAL_POSITION
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_CATALOG='${dbName.replace(/'/g, "''")}' AND TABLE_SCHEMA='${sch}' AND TABLE_NAME='${tbl}'
        ORDER BY ORDINAL_POSITION`);
      fs.writeFileSync(path.join(dbDir, `${sch}_${tbl}.json`), JSON.stringify({
        table: t,
        columns: cols.map(c => ({
          name: c.COLUMN_NAME, type: c.DATA_TYPE, maxLength: c.CHARACTER_MAXIMUM_LENGTH,
          precision: c.NUMERIC_PRECISION, scale: c.NUMERIC_SCALE,
          nullable: c.IS_NULLABLE === 'YES', default: c.COLUMN_DEFAULT
        }))
      }, null, 2));
    } catch (e) { console.error(`[schema] ${t}: ${e.message}`); }
  }
  return { tables: tableNames, views: views.length, procs: routines.filter(isProc).length, functions: routines.filter(r => !isProc(r)).length, fks: fks.length, indexes: idx.length };
}

async function syncData(pool, dbName, dbDir, tableNames) {
  if (NO_DATA) return { dumped: 0, skipped: 0, errors: 0 };
  const rc = await q(pool, `
    SELECT s.name AS sch, t.name AS tbl, SUM(p.row_count) AS cnt
    FROM sys.tables t JOIN sys.schemas s ON s.schema_id = t.schema_id
    JOIN sys.dm_db_partition_stats p ON p.object_id = t.object_id AND p.index_id IN (0,1)
    GROUP BY s.name, t.name`);
  const counts = Object.fromEntries(rc.map(r => [`${r.sch}.${r.tbl}`, Number(r.cnt)]));
  const dataDir = path.join(dbDir, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const manifest = []; let dumped = 0, skipped = 0, errors = 0;
  for (const t of tableNames) {
    const [sch, tbl] = t.split('.');
    const n = counts[t] ?? null;
    const entry = { table: t, rows: n };
    try {
      if (n === null || n > MAX_DUMP_ROWS) { entry.skipped = n === null ? 'no stats' : `>${MAX_DUMP_ROWS}`; skipped++; manifest.push(entry); continue; }
      const cols = await q(pool, `
        SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_CATALOG='${dbName.replace(/'/g, "''")}' AND TABLE_SCHEMA='${sch}' AND TABLE_NAME='${tbl}'
        ORDER BY ORDINAL_POSITION`);
      const select = cols.map(c => {
        const ty = String(c.DATA_TYPE).toLowerCase();
        if (BINARY_TYPES.has(ty)) return `DATALENGTH([${c.COLUMN_NAME}]) AS [${c.COLUMN_NAME}__bytes]`;
        if (ty === 'xml') return `CAST([${c.COLUMN_NAME}] AS nvarchar(max)) AS [${c.COLUMN_NAME}]`;
        return `[${c.COLUMN_NAME}]`;
      }).join(', ');
      const rows = await q(pool, `SELECT ${select} FROM [${sch}].[${tbl}]`);
      entry.rows_actual = rows.length;
      fs.writeFileSync(path.join(dataDir, `${safe(sch)}_${safe(tbl)}.json`), JSON.stringify({ table: t, rowCount: rows.length, rows }, null, 2));
      dumped++;
    } catch (e) { entry.error = e.message; errors++; }
    manifest.push(entry);
  }
  fs.writeFileSync(path.join(dbDir, '_rowcounts.json'), JSON.stringify(manifest, null, 2));
  return { dumped, skipped, errors };
}

async function main() {
  const t0 = Date.now();
  const dbs = cfg.getDatabases();
  const summary = {};
  for (const dbName of dbs.all) {
    console.log(`\n===== ${dbName} =====`);
    const dbDir = path.join(KNOWLEDGE_DIR, dbName);
    fs.mkdirSync(dbDir, { recursive: true });
    let pool;
    try { pool = await sql.connect({ ...cfg.getBaseConfig(), database: dbName }); }
    catch (e) { console.error(`CONNECT FAIL ${dbName}: ${e.message}`); summary[dbName] = { error: e.message }; continue; }
    try {
      const s = await syncSchema(pool, dbName, dbDir);
      const d = await syncData(pool, dbName, dbDir, s.tables);
      summary[dbName] = { ...s, tables: s.tables.length, dataDumped: d.dumped, dataSkipped: d.skipped, dataErrors: d.errors };
    } catch (e) { console.error(`FAIL ${dbName}: ${e.message}`); summary[dbName] = { error: e.message }; }
    finally { try { await pool.close(); } catch { } }
  }
  summary._meta = { syncedAt: new Date().toISOString(), maxDumpRows: MAX_DUMP_ROWS, noData: NO_DATA, elapsedSec: Math.round((Date.now() - t0) / 1000) };
  fs.writeFileSync(path.join(KNOWLEDGE_DIR, '_summary.json'), JSON.stringify(summary, null, 2));
  console.log('\n=== SUMMARY ===\n' + JSON.stringify(summary, null, 2));
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
