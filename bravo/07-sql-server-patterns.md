# 07 — SQL Server scripting patterns for Bravo

These are rules and hard-won pitfalls from maintaining Bravo databases. They apply to deployment/migration scripts,
stored procedures, views and data fixes.

## 1. Safety rules

1. **Never insert explicit values into `Id` identity columns** (`SET IDENTITY_INSERT` should not be needed in normal
   operations). Insert business columns and let SQL Server generate `Id`. For business row keys, use `RowId` or the
   document number.
2. **No long transactions.** Commit per statement or small logical batch. Do not leave `BEGIN TRAN`/`COMMIT`
   commented out or open across large updates — it blocks other users.
3. **Idempotent scripts.** Guard every DDL/DML with existence checks (`IF COL_LENGTH(...) IS NULL`,
   `IF OBJECT_ID(...,'U') IS NULL`, `IF NOT EXISTS (SELECT 1 FROM ...)`), so re-running after a partial failure is
   safe. End the script with a `SELECT`/verification block showing the final state.
4. **Script header + README** for every change package: objective, scope (which DB), status, run order, verification,
   rollback. Back up production object definitions (views/procs) into a `rollback/` folder before altering them.
5. **Data fixes**: preview before apply (e.g. `@Apply BIT = 0` default, print affected rows, run `@Apply=1` only after
   review). Take a backup/CSV snapshot of affected rows before destructive fixes; don't assume you can replay from
   logs.
6. **Don't insert values into standard columns with a new meaning.** Add new columns/tables instead. For new columns
   on existing tables, use `ALTER TABLE ... ADD`, default NULL or a sensible default; never change existing column
   types/constraints without a full backup and verifying dependencies.

## 2. DDL / SQL Server error traps

| Trap | Symptom | Fix |
|---|---|---|
| Asterisks inside block comments | `/* ... B20* / B00* ... */` → `*/` closes comment early; code after becomes syntax error, `Msg 102`, batch aborted (including `USE` changes context for following batches) | Never write `B20*/B00*` inside `/* */`; write `B20* / B00*` with spaces or use `--` comments |
| `PROC` as alias/column | `Incorrect syntax near the keyword 'Proc'` | Use alias `ProcName`/`TenProc`, bracket if unavoidable |
| `ALTER TABLE ... ALTER COLUMN` with indexes/stats/constraints | `Msg 5074 The index 'IX_...' is dependent on column 'X'`, `Msg 4922 ... failed because one or more objects access this column` | Order: drop dependent indexes → drop auto statistics (`NOT EXISTS` in `sys.indexes` filter) → drop default constraint → alter column → recreate default + indexes. Guard with `IF` table empty check before changing type on data. |
| `DROP TRIGGER/PROCEDURE/SYNONYM` with DB prefix | `Msg 166 ... does not allow specifying the database name as a prefix` | Run dynamic DDL in target DB context: `DECLARE @e NVARCHAR(400)=N'<Db>.sys.sp_executesql'; EXEC @e N'DROP TRIGGER dbo.X';` |
| `PRINT 'done'` right after dynamic error | Batch continues after severity-15 error, script lies "done" while object still exists | Record success flag in temp table inside dynamic SQL, print conditionally, verify with `SELECT COUNT(*) FROM sys.triggers/procedures`, `RAISERROR` if leftover |
| `CREATE OR ALTER PROCEDURE` on a synonym | `Msg 2010 ... incompatible object type` | Object exists as synonym in current DB. Create proc in config DB only; script should detect/remove wrong synonym/object by querying `sys.objects`/`sys.synonyms` before CREATE |
| Creating `B00*` table in data DB | DDL trigger rejects `Create table X in database Y is not valid!!!` and aborts | `B00*` tables belong to config DB; custom business tables in data DB must use business prefix (`B20*`, `B30*`, …) |
| `OBJECT_ID('dbo.X','U')` returns NULL for a synonym | `IF OBJECT_ID(...) IS NULL CREATE TABLE` throws Msg 2714 (already exists) | Guard additionally `AND NOT EXISTS (SELECT 1 FROM sys.synonyms WHERE name='X')`, or check object type explicitly |
| `ALTER TABLE dbo.X` when `dbo.X` is only a synonym in this DB | `Msg 4909 ... is not a table` | Resolve the physical DB via `sys.tables` in each DB and run `EXEC('ALTER TABLE '+@db+'.dbo.X ...')` (see `01-platform-architecture.md`) |
| Functions and deferred name resolution | Proc created before function fails at runtime or compile | `CREATE OR ALTER FUNCTION` needs `GO` after; define functions **before** procs that call them (functions are resolved at create time, unlike tables) |
| `SQL_VARIANT_PROPERTY` in variable/comparison | `Msg 257 Implicit conversion from data type sql_variant to nvarchar is not allowed` | Wrap: `CONVERT(NVARCHAR(50), SQL_VARIANT_PROPERTY(...))` |
| `LineNo` column/alias | `Incorrect syntax near the keyword 'LINENO'` (reserved word in some contexts) | Use `LineNumber` / `[LineNo]` |
| Join on VARCHAR keys with different collations | collation conflict when joining temp table to `#...ProductId` varchar | Use an `INT` key temp table or explicit `COLLATE`; joining by varchar across DBs/collations can fail |
| Numeric/string concatenation in style expression | `Conversion failed when converting the nvarchar value ' · ' to data type tinyint` | Often a sign of a stale `SELECT ct.*` view (see §4) returning wrong column types, not a data issue |

## 3. Stored procedure conventions

- Bravo procedures often take:
  - `@_Id INT = NULL` / XML list `@_IdList XML = NULL` (for multi-select grids / custom buttons),
  - `@_DataMember VARCHAR(64) = '...' OUTPUT` for form data member,
  - `@_BranchCode`, `@_UserId`, `@_FromDate`, `@_ToDate`, `@_GetDocStatus...`, etc.,
  - or an XML payload from client (`@_HeaderXml NVARCHAR(MAX) = NULL`), etc.
- For custom dialog commands ("UspCaller"): first param `@_IdList XML = NULL`, input params, last
  `@_DataMember VARCHAR(64)='...'`; parse with
  `@_IdList.nodes('NewDataSet/Ct')` and `n.value('@ColName','VARCHAR(16)')`.
- Clone the original production proc's **final SELECT shape** when replacing one attached to a form
  (`BravoServerConstraint`/`mergingData=Reset`). Include `_ParentIdentityKey` = parent identity in every resultset used
  to populate child grids; do not invent extra physical-only columns.
- **Server constraint parameter types must match** what the datasource sends (`@_Id INT` vs `@_IdLine XML`). Add new
  parameters at the end with defaults; never reorder/remove original params.
- `usp_sys_*` system procedures provide helpers: `usp_sys_CreateSttBySeq` (RowId/doc numbers from sequences),
  `usp_sys_DefaultDocNoByFormatStyle` (next doc no; wrap it because it has a required OUTPUT param),
  `usp_sys_MergeCode` (merge category/master codes — see §6), `usp_sys_CreateSynonym` (restore synonyms from
  `B00ConfigSynonym`), etc.
- When returning data to a grid from a proc, return the right resultset columns/types; the client merges by column
  names, not positions necessarily, but matching the schema is safest.
- Use `SET NOCOUNT ON` normally; `IF ... RAISERROR` messages are surfaced by client as error text.
- Avoid SQL functions inside Bravo filters (those are parsed by BravoExpression, not SQL Server — see
  `03-datasource-engine.md`), and vice versa don't rely on client expression syntax in stored procs.

## 4. Views: explicit columns, write-path, metadata refresh

- Views must be created in `<ConfigDb>` referencing `<DataDb>` tables via synonyms (or 3-part names).
- A view used by an editable form is named `v<Table>_Edit` / `v<Table>_Explore` (or `v<Table>`). Write-path target
  table = name after stripping `v` up to the first `_`. Custom tables must therefore avoid `_` before the custom
  suffix (`B20MyTableEXT` / `vB20MyTableEXT`).
- **Prefer explicit column lists over `SELECT ct.*`** on any table that receives new columns over time. SQL Server
  does not update view metadata after `ALTER TABLE ADD`; at query time `ct.*` expands to the new column count while
  the view's stored metadata still has old positions → every column defined after `ct.*` shifts and returns values of
  the wrong column (e.g. `tinyint` 0/1 where metadata says `nvarchar`). Diagnosis:
  `SQL_VARIANT_PROPERTY(CAST(col AS SQL_VARIANT),'BaseType')` vs `sys.columns`/true table columns.
  Fix: recreate view with explicit columns; `sp_refreshview` works temporarily but bug recurs.
- Adding columns to an existing shared view: **append at the end** (preserve existing columns/joins order).
  Avoid wrapping an existing view (`SELECT * FROM existing_view JOIN ...`) as the form's write target: write-path
  picks the first table in the definition; a wrapped view may not be writable.
- **Views for writable grids must select `[timestamp]`** (rowversion) from base table, else save reports concurrent
  modification and rolls back.
- **Do not update parent rows via triggers inside a Bravo save transaction** — rowversion changes after Bravo reads
  it → same concurrency error. Compose parent columns via client-side evaluators; keep DB triggers only for
  independent housekeeping if unavoidable.
- Views for list screens/templates: if the screen template reads a **table** directly (common for global HR/doc
  list templates), adding columns to a view has no effect. New visible columns must be physical columns on the table
  (or added to the template's explicit column list). Conversely don't assume a template selects columns you didn't
  add; verify with real grid data.
- Views for lookups: expose the columns lookup engine needs (`Id`, display, `IsActive`, `IsGroup`, `BranchCode`, and
  usually doc metadata columns). Safest: wrap standard lookup view with `SELECT * ... WHERE <extra filter>`.

## 5. Data types and conventions

- Amounts/quantities: `DECIMAL(18,N)` (never `FLOAT`); currency amounts often `DECIMAL(18,2)`/`(18,4)`.
- Text: `NVARCHAR` (Vietnamese). Codes: `VARCHAR` where appropriate. Booleans: `BIT NOT NULL DEFAULT 0`.
- Dates: `DATE`/`DATETIME`; when comparing only dates use `GETDATE(col)`/`CAST(... AS DATE)`.
- Audit: `CreatedBy`, `CreatedAt` (UTC), `ModifiedBy`, `ModifiedAt` (UTC) — mirror Bravo conventions.
- `ApprovalStatus` is `VARCHAR(16)` string (`'0'..'5'`).
- Full-row soft delete: `IsActive=0`; don't hard delete.
- `BuiltinOrder` used to keep grid/print row order.
- `RowId VARCHAR(24)` unique business row key on detail rows; generated by sequence evaluator.

## 6. Master data merges / code synchronization (lessons)

- `usp_sys_MergeCode` cascades only columns registered in `B00FieldList` (filters to columns that physically exist in
  DB). Before merging a master entity, compare `B00FieldList` entries for that master table with real
  `<Master>Id`-like columns across the schema. Columns not registered remain pointing to the old (now inactive) code.
- Merge does not de-duplicate rows (except a few hard-coded tables). After merge, check duplicates with
  `GROUP BY ... HAVING COUNT(*) > 1`; don't delete automatically — rows may differ in other attributes.
- Merge doesn't keep per-row history; after a real merge (`Processed=1`) you cannot exactly reconstruct which doc
  pointed where without a full backup before merge. Old master rows are usually just `IsActive=0`, not deleted.
- **Never synchronize names between two different catalogs by matching `Code` alone** when codes can collide between
  catalogs (product codes vs department codes, etc.) — update by actual FK (`Product.DeptId = Dept.Id`), and take a
  snapshot CSV of before-values before any bulk name fix. Matching by name also needs care with duplicated names:
  use `OUTER APPLY (SELECT TOP 1 ...)` instead of a plain join to avoid multiplying rows/unique-index violations.

## 7. Performance / correctness hints

- Use `EXISTS` over `IN (SELECT ...)` for large sets; avoid scalar UDFs in large row-by-row updates.
- Check indexes for FK/filter columns; avoid indexing low-selectivity `IsActive` alone.
- When debugging slow reports: inspect actual execution plan, temp table indexing, `OPTION (RECOMPILE)` for parameter
  sniffing, ensure filter predicates are sargable.
- Always test scripts on a copy/staging DB; verify counts before/after and confirm no orphan rows.
