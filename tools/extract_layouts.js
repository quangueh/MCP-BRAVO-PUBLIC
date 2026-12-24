// extract_layouts.js - READ-ONLY export of B00Layout/B00LayoutData XML into ./knowledge/layouts
// Usage: node extract_layouts.js
const sql = require('mssql');
const AdmZip = require('adm-zip');
const fs = require('fs');
const path = require('path');
const cfg = require('./db');

const OUTPUT_DIR = path.join(__dirname, 'knowledge', 'layouts');

function extractXmlFromZip(buffer) {
  try {
    const zip = new AdmZip(buffer);
    const entry = zip.getEntry('Xml');
    if (entry) return entry.getData().toString('utf8');
  } catch { /* ignore non-zip */ }
  return null;
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const dbs = cfg.getDatabases();
  const pool = await sql.connect({ ...cfg.getBaseConfig(), database: dbs.config });
  try {
    const layouts = await pool.request().query(`
      SELECT l.Id, l.FormName, l.LayoutName, l.IsTemplate, l.IsActive, d.LayoutData
      FROM dbo.B00Layout l
      INNER JOIN dbo.B00LayoutData d ON l.Id = d.Id
      WHERE l.FormName NOT LIKE '<%'
      ORDER BY l.FormName, l.LayoutName`);
    let extracted = 0;
    const summary = [];
    for (const row of layouts.recordset) {
      const xml = extractXmlFromZip(row.LayoutData);
      if (!xml) continue;
      const safeName = row.LayoutName.replace(/[<>:"/\\|?*]/g, '_');
      const fileName = `${row.FormName}_${safeName}.xml`;
      fs.writeFileSync(path.join(OUTPUT_DIR, fileName), xml, 'utf8');
      summary.push({ form: row.FormName, layout: row.LayoutName, isTemplate: row.IsTemplate, isActive: row.IsActive, bytes: xml.length, file: fileName });
      extracted++;
    }
    fs.writeFileSync(path.join(OUTPUT_DIR, '_layout_summary.json'), JSON.stringify(summary, null, 2));
    console.log(`Extracted ${extracted}/${layouts.recordset.length} layouts to ${OUTPUT_DIR}`);
  } finally { await pool.close(); }
}

main().catch(e => { console.error(e.message); process.exit(1); });
