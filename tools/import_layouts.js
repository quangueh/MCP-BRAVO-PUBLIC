/* import_layouts.js - import layout/datasource XML files into B00Layout/B00LayoutData.
 *
 * NOTE: many teams prefer importing XML via Bravo UI. If you use this script:
 *   - BACK UP the existing rows first (it keeps the previous blob in LastLayoutData on update).
 *   - Files must be UTF-8 WITHOUT BOM (this script warns if BOM is detected).
 *   - It scans files directly in the given folder (not recursive), skipping names starting with '_'.
 *   - Naming: <Form>_Layout1.xml -> LayoutName 'Layout1'
 *             <Form>_Layout.xml  -> LayoutName 'Layout'
 *             <Form>__DataSource_.xml -> LayoutName '<DataSource>' (IsTemplate=3)
 *   - Put backups/rollback files in a subfolder, NOT next to importable files.
 *
 * Usage: node import_layouts.js <folder>
 */
const sql = require('mssql');
const AdmZip = require('adm-zip');
const fs = require('fs');
const path = require('path');
const cfg = require('./db');

function parseFileName(file) {
  const base = file.replace(/\.xml$/i, '');
  let m = base.match(/^(.+)__DataSource_$/);
  if (m) return { form: m[1], layout: '<DataSource>', isTemplate: 3 };
  m = base.match(/^(.+)_(Layout\d*)$/);
  if (m) return { form: m[1], layout: m[2], isTemplate: 0 };
  return null;
}

async function main() {
  const folder = process.argv[2];
  if (!folder || !fs.existsSync(folder)) {
    console.error('Usage: node import_layouts.js <folder>');
    process.exit(1);
  }
  const files = fs.readdirSync(folder)
    .filter(f => f.toLowerCase().endsWith('.xml') && !f.startsWith('_'))
    .map(f => ({ file: f, parsed: parseFileName(f) }))
    .filter(x => x.parsed);
  if (!files.length) { console.log('No *_Layout*.xml / *__DataSource_.xml files found.'); return; }

  const dbs = cfg.getDatabases();
  const pool = await sql.connect({ ...cfg.getBaseConfig(), database: dbs.config });
  try {
    for (const { file, parsed } of files) {
      const raw = fs.readFileSync(path.join(folder, file));
      if (raw.length >= 3 && raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) {
        console.warn(`WARNING: ${file} has UTF-8 BOM; Bravo may fail to parse it. Save as UTF-8 without BOM.`);
      }
      const zip = new AdmZip();
      zip.addFile('Xml', raw);
      const zipBuf = zip.toBuffer();

      const existing = await pool.request()
        .input('form', sql.NVarChar(64), parsed.form)
        .input('layout', sql.NVarChar(64), parsed.layout)
        .query(`SELECT l.Id FROM dbo.B00Layout l WHERE l.FormName=@form AND l.LayoutName=@layout`);
      if (existing.recordset.length) {
        const id = existing.recordset[0].Id;
        await pool.request().input('id', sql.Int, id).input('buf', sql.VarBinary(sql.MAX), zipBuf)
          .query(`UPDATE dbo.B00LayoutData SET LastLayoutData = LayoutData, LayoutData=@buf WHERE Id=@id`);
        await pool.request().input('id', sql.Int, id)
          .query(`UPDATE dbo.B00Layout SET IsActive=1, ModifiedBy=-1, ModifiedAt=GETUTCDATE() WHERE Id=@id`);
        console.log(`[UPDATE] ${parsed.form}/${parsed.layout} (Id=${id})`);
      } else {
        const isIdentity = (await pool.request().query(
          `SELECT COLUMNPROPERTY(OBJECT_ID('dbo.B00Layout'),'Id','IsIdentity') AS v`)).recordset[0].v === 1;
        let id;
        if (isIdentity) {
          const r = await pool.request()
            .input('isTemplate', sql.Int, parsed.isTemplate)
            .input('form', sql.NVarChar(64), parsed.form)
            .input('layout', sql.NVarChar(64), parsed.layout)
            .query(`INSERT INTO dbo.B00Layout (IsTemplate, FormName, LayoutName, IsActive, CreatedBy, CreatedAt, ModifiedBy, ModifiedAt)
                    OUTPUT INSERTED.Id
                    VALUES (@isTemplate, @form, @layout, 1, -1, GETUTCDATE(), -1, GETUTCDATE())`);
          id = r.recordset[0].Id;
        } else {
          const r = await pool.request()
            .input('isTemplate', sql.Int, parsed.isTemplate)
            .input('form', sql.NVarChar(64), parsed.form)
            .input('layout', sql.NVarChar(64), parsed.layout)
            .query(`DECLARE @nid INT; SELECT @nid = ISNULL(MAX(Id),0)+1 FROM dbo.B00Layout;
                    INSERT INTO dbo.B00Layout (Id, IsTemplate, FormName, LayoutName, IsActive, CreatedBy, CreatedAt, ModifiedBy, ModifiedAt)
                    VALUES (@nid, @isTemplate, @form, @layout, 1, -1, GETUTCDATE(), -1, GETUTCDATE());
                    SELECT @nid AS Id`);
          id = r.recordset[0].Id;
        }
        await pool.request().input('id', sql.Int, id).input('buf', sql.VarBinary(sql.MAX), zipBuf)
          .query(`INSERT INTO dbo.B00LayoutData (Id, LayoutData) VALUES (@id, @buf)`);
        console.log(`[INSERT] ${parsed.form}/${parsed.layout} (Id=${id})`);
      }
    }
    console.log('Done. Restart Bravo completely to reload layouts/datasources.');
  } finally { await pool.close(); }
}

main().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
