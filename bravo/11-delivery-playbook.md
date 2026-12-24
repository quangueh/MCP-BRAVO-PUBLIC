# 11 — Delivery playbook (safe Bravo change packages)

A repeatable way to ship Bravo changes with low risk and easy rollback.

## 1. Package layout

```
output/YYYY-MM-DD/YYYY-MM-DD_<TaskName>/
  README.md                    # objective, scope, status, run order, verify, rollback
  01_<step>.sql                # SQL scripts, run in numeric order
  02_<step>.sql
  <Form>_Layout1.xml           # layout XML (UTF-8 NO BOM) — if changed
  <Form>__DataSource_.xml      # datasource XML (UTF-8 NO BOM) — if changed
  rollback/                    # original object definitions / XML backups + instructions
  _source/                     # dumps/snapshots/reference only (never executed)
  tools/                       # optional build/validate scripts (python/js)
  preview/                     # optional screenshots / sample renders
```

Rules:
- Do **not** prefix XML files with numbers (`01_Form_Layout1.xml`) — importers derive `FormName` from the prefix before
  `_Layout1`/`__DataSource_`. Put numeric prefixes only on SQL files and folders.
- Rollback must contain the previous **full definition** of every altered/created DB object and previous XML files if UI
  changed. For layout rollback, restore original XML files (do not generate raw SQL that writes compressed XML blobs
  into `B00LayoutData` unless your team explicitly permits it).
- Keep one task per package; avoid mixing unrelated fixes.
- README must state status (`planned` / `SQL applied` / `verified` / `rolled back`) and exactly which scripts were run
  on which DB.

## 2. Standard script pattern (SQL Server)

```sql
SET NOCOUNT ON;
GO
/* ============================================================
   <Task name> - <what this script does>
   Target DB : <ConfigDb> or <DataDb> / both (db-agnostic)
   Idempotent: yes
   Run order : 01
   ============================================================ */

IF OBJECT_ID('dbo.vMyEntity_Edit', 'V') IS NULL
    EXEC('CREATE VIEW dbo.vMyEntity_Edit AS SELECT 1 AS Id');
GO

ALTER VIEW dbo.vMyEntity_Edit AS
SELECT ... -- explicit columns, include [timestamp]
FROM dbo.B30MyTable t
WHERE t.IsActive = 1;
GO

-- Verification
SELECT
    OBJECT_ID('dbo.vMyEntity_Edit') AS ViewId,
    (SELECT COUNT(*) FROM sys.columns WHERE object_id = OBJECT_ID('dbo.vMyEntity_Edit')) AS ColumnCount;
```

- Prefer `CREATE OR ALTER` for procs/functions/views/triggers where supported (but see synonym Msg 2010 trap and
  function-order rule).
- For views whose definition is long/altered repeatedly, keeping the **full current definition** in a rollback file is
  often simpler than string-surgery with `OBJECT_DEFINITION`; keep both in sync.
- Do not write `*` plus `/` adjacent inside block comments.
- For Unicode/mojibake safety when running manually through SSMS: save SQL files as **UTF-8 with BOM** (`utf-8-sig`)
  when they contain diacritics/special characters (①②, arrows, Vietnamese). Without BOM SSMS can misread them.
- For SQL files purely ASCII either encoding works; keep consistent (UTF-8 with BOM for files with diacritics).

## 3. XML validation before import

Write/run a validator on every delivered layout/datasource XML:

1. **No BOM** (`raw.startswith(b'\xef\xbb\xbf')` → error), valid UTF-8, well-formed XML after stripping comments.
2. Every leaf text node has no leading/trailing whitespace (skip tags where inner whitespace is meaningful — e.g.
   captions/expressions; simplest: trim all, catching accidental pretty-print noise).
3. For grids/explorers: `<Styles>` appears **before** `<Cols>` wherever both exist.
4. TextAlign values validated by control family:
   - `BravoDataLabel`: must not contain TextAlign/9-direction only as style? (best: no TextAlign tag at all)
   - `BravoLabel`/`BravoAutoLabel`: 9 directions only.
   - Input controls: `Left|Center|Right` only, inside `<TextAlign>` tag (not `<Style>` with 9-direction).
   - Grid columns: 9-direction in `<Style>` only.
5. Every `<Eval_X />` reference has a matching definition `<Eval_X>` in the corresponding datasource
   (layout `Execute` references map to datasource evaluators; datasource events reference datasource evaluators).
6. Every `<DataMember>` in layout refers to a column that exists in the corresponding datasource table/view schema
   (or is declared in `<TempColumns>`).
7. Controls' `Row`/`Column`/`ColumnSpan`/`RowSpan` lie inside the container's `<Rows>`/`<Cols>`; no duplicate control
   names within a container.
8. Datasource tree prints children under intended parent; no accidental nesting from string replace.
9. XML file names match `FormName_Layout1.xml` / `FormName__DataSource_.xml` (FormName matches `B00Command.CommandKey`).
10. Business/regression checks (task-specific): e.g. hidden columns remain, Items/navigator not lost, toolstrip still
    has all standard buttons, etc.

See `patterns/python/validate_bravo_xml.py` for a generic starting point.

## 4. Deployment order (typical)

1. Back up affected DB objects (definitions) and metadata rows.
2. Run Data DB structural changes (ALTER TABLE, new tables/columns/sequences) — db-agnostic if unsure which DB holds a
   custom table.
3. Run Config DB SQL (functions first, then views, then procs, then data/seeds like `B00Command`, `B00Lookup`,
   `B00DmCt`, `B00FileList`, `B00Logging`, `B00ConfigSynonym`).
4. Create synonyms in the other DB for new objects; register `B00ConfigSynonym`.
5. Validate scripts' verification queries; check expected row counts/object presence.
6. Import XML layouts/datasources (deliver files + instructions; user imports via Bravo UI or your approved importer).
   If the active layout name is `Layout` rather than `Layout1`, import/deliver the right name.
7. Exit/restart Bravo; open each screen; test create/edit/save/delete/print/approval scenarios.
8. Check logs/errors; if something fails, apply rollback files in reverse.

## 5. Testing checklist (manual)

- Open screen with existing data and with new document.
- Required-field validation messages show correct label text (document order pairs!)
- Save header + detail; reopen and verify values persisted, timestamps/concurrency OK.
- Save with duplicate/deleted edge cases; check child grid not empty after save.
- Print preview uses currently entered (unsaved) data; print output row repetition works; footers show print time/user.
- Navigator counts match grid rows per node/tab; user with restricted permissions sees expected subset.
- Excel export/import (if applicable), lookup dropdown opens without HTTP 500.
- Delete/cancel behavior and audit fields.
- Run verification SELECTs from README.

## 6. Operational rules for working with AI/dev sessions

- Start by reading `00-ai-quickstart.md` and the relevant chapter.
- Snapshot target schema/definitions offline first; don't guess table/column names from memory.
- When an error occurs, capture exact message + column/table identifiers; check `10-errors-troubleshooting.md`.
- Prefer minimal changes: if only UI changed, don't modify datasource/procs; if only data/view changed, don't touch
  layout. Smaller diff = easier rollback.
- Never leave local credential files/config in git. Use `tools/db.config.example.json` as template.
- Document what you verified and what you couldn't; note known limitations in the package README.

## 7. Reusable snippets

See `patterns/` (SQL/XML/Python) and `output/_templates/` for sanitized starting templates:
- idempotent view with explicit columns + `[timestamp]`
- synonym + `B00ConfigSynonym` registration
- db-agnostic add column
- wrapper proc for document number
- generic datasource skeletons and evaluator/validator snippets
- delivery package README template
