# 01 — Platform architecture and database conventions

## 1. Runtime architecture

Bravo is a WinForms/.NET desktop client (plus web/mobile portals) that renders screens dynamically from database
metadata. There is no compiled screen per form; the UI and binding are data-driven:

| Layer | Stored in | Notes |
|---|---|---|
| Commands / menus | `B00Command` | `CommandKey` (max 24 chars) identifies a form or action. `DLLName`, `ClassName`, `CtorArgs`, `MethodName`, `CommandType`, `CustomFlags`. |
| Layout | `B00Layout` + `B00LayoutData` | Rows keyed by `(FormName, LayoutName, IsTemplate)`. `LayoutData` is a ZIP (entry named `Xml`) containing UTF-8 XML; `LastLayoutData` keeps previous blob. `IsTemplate`: 0 = normal layout, 2 = system template, 3 = data source (`LayoutName='<DataSource>'`). |
| Layout per-user state | `B00LayoutDataEdit` | User column arrangement/state (can override what you see until reset). |
| Lookups | `B00Lookup` | `LookupKey` (max 24), lookup source table/view, `LookupMode`, `ValueMember`, `DisplayMember`, `HiddenValueMember`, `ExtraMemberList`. |
| Report templates | `B00ReportTemplate` | `TemplateKey` (max 24) maps to a Word template used by Reporter. |
| Business logic | SQL Server views/procs/functions | Views feed datasources/grids; procedures are called by server evaluators/validators/commands/reports. |
| Workflow | `B20DocProcess*`, `B30DocProcess*` (or equivalent module tables) | Approval process definitions, step definitions, runtime process rows. See `05-approval-workflow.md`. |

### Screen kinds

- **Explorer**: `Assembly=Bravo.DataExplorer`, `ClassName=BravoExplorerControl`. Grid/list with search/filter.
  Declares `<Cols>` directly under the control (wrap `<Items><Item_x>` only when there are multiple grids).
- **Editor (DataEditor)**: `Assembly=Bravo.DataEditor`; root usually has `panelEditor` (inputs), optional
  `panelCommand`, grids (`BravoGridContainer`), toolstrip, menu, validators, evaluators in datasource.
- **Lookup**: small explorer/dialog opened by `BravoLookupBox`/`B00Lookup`.
- **Reporter**: print preview from a Word template + stored-procedure results (`06-reporting-print.md`).
- **Dashboard**: `BravoTabWidget`, widgets, filters (`B00DashboardFilter`) — see vendor text docs.

## 2. Two-database architecture (critical)

Most Bravo installations separate:

### `<DataDb>` — the database the Bravo app connects to
- Holds real business tables (`B20*` master data, `B30*` transactions, module tables, customer custom tables).
- Has **synonyms** for objects living in `<ConfigDb>` (views, procs, functions, some tables).
- Bravo resolves an entity/view name against this database first.

### `<ConfigDb>` — the system/configuration database
- Holds `B00*` configuration/metadata tables, layout/command/definition data.
- Holds **all views, stored procedures, functions** — including custom ones.
- Views here reference `<DataDb>` tables through synonyms.

**Key consequences when writing SQL / deploying objects**

1. **Views/procs/functions are created in `<ConfigDb>`**, even if they query business tables in `<DataDb>`.
   Use synonyms (or 3-part names) to reach data tables.
2. **Tables live in `<DataDb>`** (except system `B00*` tables which belong to `<ConfigDb>`).
   A database-level DDL trigger enforces naming: creating a `B00*` table inside `<DataDb>` is rejected
   ("Create table X in database Y is not valid!!!" then batch abort). Custom business tables in `<DataDb>` must use
   a normal module prefix (`B10*`, `B20*`, `B30*`, …).
3. **`ALTER TABLE` does not work through a synonym.** To alter a table, target the database that physically holds the
   table. Make upgrade scripts DB-agnostic:
   ```sql
   DECLARE @db SYSNAME = CASE WHEN EXISTS (
       SELECT 1 FROM [<ConfigDb>].sys.tables WHERE name = 'B20MyTableEXT')
     THEN '<ConfigDb>' ELSE '<DataDb>' END;
   EXEC ('IF COL_LENGTH(''' + @db + '.dbo.B20MyTableEXT'',''MyCol'') IS NULL
          ALTER TABLE ' + @db + '.dbo.B20MyTableEXT ADD MyCol NVARCHAR(200) NULL');
   ```
4. **Custom procs/views/functions in `<ConfigDb>` need a synonym in `<DataDb>`** and a registration row in
   `B00ConfigSynonym` so Bravo's `usp_sys_CreateSynonym` can recreate/repair synonyms automatically:
   - `CREATE SYNONYM dbo.MyProc FOR [<ConfigDb>].dbo.MyProc` (in `<DataDb>`)
   - insert into `B00ConfigSynonym` with `DBType='DATA'`, `ObjType='USP'|'UFN'|'VIEW'|'TABLE'`,
     `SynonymObjName=<object name>` (do not insert `Id` identity).
   - For a custom table physically in `<DataDb>` referenced by views in `<ConfigDb>`: synonym in `<ConfigDb>`
     pointing down to `<DataDb>`, and `B00ConfigSynonym` with `DBType='SYS'`, `ObjType='TABLE'`.
5. **`CREATE OR ALTER PROCEDURE` / `CREATE OR ALTER FUNCTION` can fail with Msg 2010 "incompatible object type"**
   if a synonym (or object of another type) with the same name exists in the current DB. Typical cause: the object
   exists as a synonym in `<DataDb>` and the script runs there. Fix: create it only in `<ConfigDb>`; if re-running a
   cleanup script, drop the wrongly-typed object first, and guard by inspecting `sys.objects`/`sys.synonyms`.
6. **DDL `DROP` statements do not accept a 3-part database-qualified target**:
   `DROP TRIGGER [<DataDb>].dbo.X` → Msg 166 ("does not allow specifying the database name as a prefix").
   Run DDL in the target DB's context instead:
   ```sql
   DECLARE @exec NVARCHAR(400) = N'<DataDb>.sys.sp_executesql';
   EXEC @exec N'DROP TRIGGER dbo.MyTrigger';
   ```
   (`CREATE`/`ALTER TABLE` do accept 3-part names; only `DROP`-family DDL rejects database prefixes.)
   Also: never `PRINT 'dropped'` immediately after such a dynamic statement — Msg 166 is severity 15 and the batch
   continues, so confirm via `sys.triggers`/`sys.procedures` counts and raise an error if the object still exists.

## 3. Naming conventions

| Object | Convention | Example |
|---|---|---|
| Table | `B{ModulePrefix}{PascalCaseName}` | `B20Customer`, `B30MyDoc`, `B00Config` |
| View | `v` + base table/entity + purpose suffix | `vB30MyDoc_Edit`, `vB30MyDoc_Explore`, `vB20Dept_Lookup` |
| Stored procedure | `usp_{Module}_{Object}_{Action}` | `usp_B30MyDoc_GetData`, `usp_B00Config_Save` |
| Scalar function | `ufn_{Module}_{Object}_{Purpose}` | `ufn_sys_GetValueFromAppName` |
| Index | `IX_{Table}_{Column}` | `IX_B30MyDoc_DocDate` |
| FK | `FK_{Child}_{Parent}` | `FK_B30MyDoc_Customer` |
| Custom object suffix | your organisation suffix, e.g. `_EXT` | `usp_B30MyDoc_GetData_EXT`, `vB20Dept_Edit_EXT` |
| Custom **table** name | **no underscore before the suffix** (suffix attached) | `B20MyMapEXT`, `B20DocProcessFormulaEXT` |

Why table names have no underscore before suffix: Bravo derives the writable table from a view name by stripping the
leading `v` and **cutting at the first underscore**. So `vB20MyMap_EXT` → Bravo looks for table
`B20MyMap` (wrong → "Invalid object name" on save). Use `vB20MyMapEXT` → table
`B20MyMapEXT`. Views/procs/commands may still use the `_EXT` suffix style (procs don't go through write-path).

### Standard column patterns
- Primary key: `Id INT IDENTITY` (most tables; some master tables use `DEFAULT (NEXT VALUE FOR dbo.CAT_Seq)` instead).
- `RowId VARCHAR(24)` — business row key shown/used in Bravo grids and foreign references (created via sequence).
- Audit: `CreatedBy`, `CreatedAt`, `ModifiedBy`, `ModifiedAt` (`GETUTCDATE()` used by Bravo services), `IsActive`.
- Branch scoping: `BranchCode VARCHAR(3)` (empty/`''` or branch code; `Branch()` function in expressions).
- Concurrency: `[timestamp] ROWVERSION` on tables edited through Bravo grids/DefEditor.
- Grouping/hierarchy: `ParentId`, `IsGroup`, `BuiltinOrder`.
- Document tables: `DocCode`, `DocNo`, `DocDate`, `DocStatus`, `ApprovalStatus` (`varchar(16)`, string values
  `'0'..'5'`), `IsCancelled`.
- Booleans: `BIT` (non-null with default 0 to avoid 3-state checkboxes); money/quantity: `DECIMAL(18,N)`
  (never `FLOAT`); text: `NVARCHAR` to support Vietnamese diacritics.

### Metadata table column limits
- `B00Command.CommandKey`, `B00Lookup.LookupKey`, `B00ReportTemplate.TemplateKey`: **VARCHAR(24)**.
- `B00Layout.FormName` / `B00Lookup.LookupTable`: **64**.
- Tables/views/procs/functions: up to 128 (stay short anyway).
- Truncation errors abort only the offending statement; earlier statements in the batch still commit → DB halfway.
  Always check lengths before inserting metadata rows.

## 4. Standard functional table groups

| Prefix | Domain |
|---|---|
| `B00*` | System configuration/metadata: commands, layouts, lookups, users, branches, config, email/sms queues, e-invoice/e-banking/CRM provider config, API config, dashboards |
| `B08*`, `B09*` | Web portal configuration/tables |
| `B10*` | Accounting/financial configuration and reports (chart of accounts, fiscal year, ledger config, financial reports) |
| `20*` (`B20*`) | Master data: customers, vendors, products, employees, departments, warehouses, currencies, taxes, assets, banks, etc. |
| `B30*` | Transactions/documents: business docs, accounting docs, inventory docs, HR docs, payroll, POS, etc. |
| `B20DocProcess*` / `B30*Process*` | Workflow definitions and runtime process rows |

## 5. Lookup infrastructure requirements

A lookup view registered in `B00Lookup` must expose the columns the lookup engine expects, at minimum
`Id` (key), display column, `IsActive`, `IsGroup`, `BranchCode`; typical extra columns include `DocStatus`,
`ParentBizDocId`, `Code`, `Name`. A hand-written minimal view (`SELECT Id, DocNo, DocInfo`) causes
`WsLookupClient_FillDataAsync` to return HTTP 500 when opening the dropdown. Safest approach: wrap an existing
standard lookup view and only add a `WHERE` condition:

```sql
CREATE VIEW vMyEntity_Lookup_EXT AS
SELECT * FROM dbo.vExisting_Lookup
WHERE DocCode IN ('X') AND IsActive = 1;
```

Use the same `LookupMode`/`ValueMember`/`DisplayMember`/`HiddenValueMember`/`ExtraMemberList` values as the
standard lookup of the same entity type.

## 6. Background workers / queues (email etc.)

- Bravo has background workers consuming queue tables, e.g. `B00EmailQueue`. The email worker selects rows where
  `(RetryNumber IS NULL OR RetryNumber < 3)` and `(SendAtTime IS NULL OR SendAtTime <= now)`, ordered by
  `Priority, CreatedAt`. On success it deletes the row; on failure it increments `RetryNumber`. Rows with
  `RetryNumber = 3` are never retried. When inserting a test row use `RetryNumber = 0`, `SendAtTime = NULL`,
  `Priority = 1`, and never specify `Id`.
- Config table `B00EmailConfig`: `SourceConfigType` 0 = Backend/standard config, 1 = Database config;
  `ServerEmailPassword` stores an RSA-encrypted string (cannot be decrypted from SQL). Standard flows often
  hardcode `MailConfigId = 1`; to use another config the flow/proc must be changed or a screen with an
  `EmailConfig` lookup must be used.
- Mail logging tables (e.g. `B30EmailCloudLog`/`Detail`) are only populated by notification/approval flows, not by
  direct inserts into the queue. Common "Failed" cause is empty recipient email in `B00UserList`.
- `B00EmailSampleParam`-style mapping tables (`ColName` in SQL ↔ multilingual `Text`) are the standard pattern
  for user-friendly dropdowns that map a label to an SQL expression/column.

## 7. Sequences and document numbers

- Document number sequences live in `<DataDb>` (created with `CREATE SEQUENCE`); Bravo looks up the sequence for a
  table by `B00FileList(TableName, SequenceName)` mapping.
- `usp_sys_CreateSttBySeq` generates row codes/numbers by sequence; it can take `SeqName` directly (preferred) or
  `TableName`. Use `Branch()`, `Parent.DocCode`, etc. as parameters from evaluators.
- New document types need a `B00DmCt` row (`Ma_Ct`, `TableHeader`, `Ct0_TableName`, `DocNoFormatStyle`,
  `KeyColumnName`, `DocDateColumnName`, `DocNoColumnName`, `ExplorerCommandKey`, `EditorCommandKey`,
  `AutoNumbering`), a sequence + `B00FileList` row, `B00Logging` rows for command log wiring, and default document
  number wrapper proc (see `07-sql-server-patterns.md`).
- `usp_sys_DefaultDocNoByFormatStyle` computes the next document number but has an `OUTPUT` parameter without a
  default; `BravoServerConstraint` cannot call it directly. Wrap it in a simple proc that declares a local variable,
  calls it with `OUTPUT`, and `SELECT`s the value back.

## 8. Offline knowledge workflow (recommended)

In production-constrained environments, extract a **read-only offline snapshot** once and let AI/dev work from it:

- Table columns, FKs, indexes, views, procedures definitions, row counts → JSON/SQL text files.
- Layout/datasource XML exported from `B00Layout`/`B00LayoutData` → `.xml` files.
- Never store real customer data dumps in git. Keep snapshots local or sanitize them.
- Before any deployment, re-check the target schema (column existence/types) with a query against the target DB;
  the snapshot may be older than the last change.
