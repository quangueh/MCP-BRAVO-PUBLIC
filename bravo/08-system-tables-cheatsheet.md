# 08 — Standard tables / columns cheat-sheet

This is a map of commonly used Bravo standard objects. Names are platform-standard; exact columns can differ by
version, so always inspect the target schema (`sys.columns`, `INFORMATION_SCHEMA`) before writing scripts.

## 1. Layout / command / lookup metadata

| Table | Key columns (typical) | Purpose / notes |
|---|---|---|
| `B00Command` | `Id`, `CommandKey VARCHAR(24)`, `Caption`, `DLLName`, `ClassName`, `CtorArgs`, `MethodName`, `CommandType`, `ParentId`, `CustomFlags`, `IsActive`, `BuiltinOrder` | Registers a form/command. Explorer commands typically `ClassName='DataEditor'`? (Explorer uses `DataExplorer`/`DataEditor` classes — inspect existing neighbors). `CtorArgs` holds `TemplateName=...;StartupCommandKey=New;` etc. **Never put a template name** if the layout/datasource are self-contained. `CustomFlags=32769` for `Reporter` `Mode=UspCaller;` dialog commands. |
| `B00Layout` | `Id`, `FormName VARCHAR(64)`, `LayoutName`, `IsTemplate TINYINT`, `IsActive`, `CreatedAt/By`, `ModifiedAt/By` | Row header for each layout. `IsTemplate`: 0 layout, 2 system template, 3 datasource (`LayoutName='<DataSource>'`). |
| `B00LayoutData` | `Id` (FK to B00Layout.Id), `LayoutData VARBINARY(MAX)` (zip containing XML entry), `LastLayoutData VARBINARY(MAX)` | Previous blob kept in `LastLayoutData` on update. File XML must be UTF-8 **no BOM** before zipping. |
| `B00LayoutDataEdit` | user-specific layout state/column arrangement | Users can override grid column arrangement; advise resetting personalization when column order must change. |
| `B00Lookup` | `LookupKey VARCHAR(24)`, `LookupTable` (64), `LookupMode`, `ValueMember`, `DisplayMember`, `HiddenValueMember`, `ExtraMemberList`, filters | Lookup registry. Lookup views need engine infrastructure columns. |
| `B00ReportTemplate` | `TemplateKey VARCHAR(24)`, template blob/name | Maps to Word templates used by Reporter. |
| `B00ConfigSynonym` | `DBType` (`'SYS'`/`'DATA'`), `ObjType` (`'VIEW'`/`'USP'`/`'UFN'`/`'TABLE'`), `SynonymObjName`, etc. | Lets Bravo's `usp_sys_CreateSynonym` recreate missing synonyms after DB restore/deploy. Do not insert `Id` identity. |
| `B00Logging` | `CommandKey`, `TableName`, … | Registers command/table logging → feeds `B00CommandLog`. Each `(CommandKey, TableName)` row plus a `CommandKey=NULL` base row. |
| `B00DmCt` | `Ma_Ct VARCHAR(4)` (voucher type code), `Ma_Nvu`, `Nh_Ct`, `TableHeader`, `Ct0_TableName`, `DocNoFormatStyle`, `KeyColumnName` (`Stt`), `DocDateColumnName`, `DocNoColumnName`, `ExplorerCommandKey`, `EditorCommandKey`, `AutoNumbering` | Defines a document/voucher type. Only `Ma_Ct/Ma_Nvu/Nh_Ct/timestamp` are mandatory without defaults → minimal insert possible. |
| `B00FileList` | `TableName`, `SequenceName` | Maps a table to its number sequence. `usp_sys_CreateSttBySeq` looks up by `TableName` (or direct `SeqName` parameter). |
| `B00FieldList` | `MasterTable`, `FieldName`/column names | Columns cascaded by `usp_sys_MergeCode`; only needed for category/master merges, not for documents. |
| `B00Config` | config key/value pairs | Application configuration; helper `ufn_vB00Config_GetValue` / `ufn_sys_GetValueFromAppName` (function, not usp!). |
| `B00UserList` | `Id`, `UserName`, `FullName`, `Email`, `EmployeeId`, `IsActive`, `IsDataAdmin`, `ProductId_List` (some sites), … | Users. Views like `vB00UserList` may add `EmployeeId`/`DeptId`. |
| `B00Branch` | `Code`, `Name`, `Address`, … | Branches; expression `BRANCH()` returns current branch code. |
| `B00Module`/`B00Permission*`/`B00RoleList`/`B00UserRole` | module/permission/role mappings | Access control & navigation. |
| `B00Process` / `B00ProcessDetail` | generic process config steps | Used by some subsystems (not the document workflow necessarily). |
| `B00EmailConfig`, `B00EmailQueue`, `B00EmailSms`, `B00EmailSMSParam` | mail/SMS config & queues | See `01-platform-architecture.md` §6. |
| `B00EmailSampleParam` | `ColName`, `Text` (multilingual) | Standard pattern: maps SQL column/expr ↔ user-friendly label for formula/column pickers. |
| `B00DataFormat` / `B00FiscalYear` / `B00Holiday` | formatting, fiscal year, holidays | Helper config tables. |

## 2. Accounting / master / transaction naming

| Group | Examples |
|---|---|
| Accounting config (B10) | `B20ChartOfAccount` / `B10ChartOfAcc`, fiscal year/period, currency, tax, ledger config |
| Master data (B20) | `B20Customer`, `B20Vendor`, `B20Product`/`B20Item`, `B20Employee`, `B20Dept`, `B20Warehouse`, `B20Location`, `B20Bank`, `B20BankAccount`, `B20Currency`, `B20Tax`, `B20Asset`, `B20Class`/`B20ClassInfo` (generic code/category class tables) |
| Business docs (B30) | `B30MyDoc` (generic business document header), `B30MyDoc<Type>` (e.g. sales/purchase/transfer/…), detail tables `B30...Detail` |
| Accounting docs (B30) | `B30AccDoc`, journal entries, general ledger (`B30GeneralLedger`: `DebitAmount`/`CreditAmount` real values; `OriginalDebitAmount`/`OriginalCreditAmount` often 0 — reports must handle), stock ledger (`B30StockLedger`), inventory docs, open balance |
| HR module (B20Hrm* / B30Hrm* tables) | `B20Employee`/`B20Dept`, HR master tables, `B30MyDoc` (HR document header), `B30MyDocDetail`, process tables, timesheets/attendance/payroll |
| Generic doc detail shape | `ParentId`/`ParentRowId`, `RowId`, `BuiltinOrder`, `IsActive`, `Note`, audit columns, `[timestamp]` |
| Process runtime (per doc module) | `B30<Module>DocProcess` / `...ProcessResult` / `...ProcessUser`, `B30<Module>DocProcess` runtime rows |

Column names for approval status on documents: `ApprovalStatus` (`varchar(16)`, `'4'` approved, `'5'` cancelled,
`'0'` no approval, `'1'/'2'/'3'` in-transit/returned), `IsCancelled`, `DocStatus` (numeric; 4 usually = posted/approved).
`RowId_DocProcess` sometimes stores current approval row id on documents.

## 3. Useful system functions/procs (names may vary by version)

| Object | Role |
|---|---|
| `ufn_sys_GetValueFromAppName` | Read a value from app config by name (it's a **ufn**, not usp) |
| `ufn_vB00Config_GetValue` | Read config value from a view |
| `usp_sys_CreateSttBySeq` | Generate RowId / doc number from sequence (`@SeqName` or `@TableName`, `@BranchCode`, `@Ext`) |
| `usp_sys_DefaultDocNoByFormatStyle` | Compute next DocNo from `B00DmCt.DocNoFormatStyle` (has required OUTPUT param — wrap it) |
| `usp_sys_CreateSynonym` | Recreate synonyms from `B00ConfigSynonym` |
| `usp_sys_MergeCode` | Merge one category/master code into another; cascades only `B00FieldList` columns |
| `ufn_sys_CheckInputSyntax` | Basic SQL-injection guard for formula builder (blocks `;`, `--`, DML keywords; not SELECT subqueries) |
| `ufn_sys_DataDbName()` | Returns the data DB name (useful when sequences/tables must be created in data DB) |
| `SpellNumber(value, 'VND', LangId, Round)` | **Client BravoExpression function** only, not SQL |

## 4. Standard document flow (conceptual)

```
Business document (BizDoc / PO / SO / …)  →  accounting document (AccDoc) / ledger
        │                                           │
        └── detail lines → inventory/stock ledger   └── journal entries → general ledger
```

Reports frequently join from document header → details → ledgers and aggregate `DebitAmount/CreditAmount` or
quantity. When a "report missing rows" diagnosis appears, check the **driving table of the proc** first: many summary
procs build their project/row list from documents actually entered (e.g. `SELECT DISTINCT ProjectId FROM #Claim`)
rather than the master list — a master with no documents legitimately produces no rows. Document that behaviour
before assuming a bug/merge issue.

## 5. Health checks / useful queries

```sql
-- Objects depending on a column (SQL Server 2016+)
SELECT OBJECT_NAME(referencing_id) AS Obj, referencing_minor_id
FROM sys.sql_expression_dependencies
WHERE referenced_id = OBJECT_ID('dbo.MyTable');

-- Check synonyms pointing to a DB
SELECT name, base_object_name FROM sys.synonyms WHERE base_object_name LIKE '%MyDb%';

-- View columns / types
SELECT c.name, t.name AS type_name, c.max_length, c.is_nullable
FROM sys.columns c JOIN sys.types t ON c.user_type_id = t.user_type_id
WHERE c.object_id = OBJECT_ID('dbo.vMyView');

-- Find identity column property
SELECT COLUMNPROPERTY(OBJECT_ID('dbo.MyTable'),'Id','IsIdentity');

-- Table row counts (no full scan)
SELECT t.name, SUM(p.rows) AS RowCnt
FROM sys.dm_db_partition_stats p JOIN sys.tables t ON p.object_id=t.object_id
WHERE p.index_id IN (0,1) GROUP BY t.name ORDER BY RowCnt DESC;
```
