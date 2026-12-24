# 10 — Errors & troubleshooting catalog

Symptom → likely cause → fix. Grouped by layer.

## A. Opening / rendering a screen

| Symptom | Cause | Fix |
|---|---|---|
| `Data at the root level is invalid. Line 1, position 1.` | Layout XML stored with UTF-8 BOM (U+FEFF) | Save XML as UTF-8 **without** BOM; re-import. Check old import scripts don't strip BOM. |
| `Could not load type 'Bravo.DataExplorer.BravoGridContainer'` | Used `BravoGridContainer` (DataEditor class) in a `Bravo.DataExplorer` screen | Use `BravoExplorerControl` for explorer screens; `BravoGridContainer` only in editor screens/child grids. |
| Explorer shows large empty grid + real grid squeezed at bottom | Single grid wrapped in `<Items><Item_x>` | Declare `<Rows>/<Cols>` directly under `BravoExplorerControl` for single-grid explorer. |
| `Error occurs while writing value ('Left') for property 'TextAlign' of object 'Bravo.UI.BravoDataLabel'` | Set `<TextAlign>Left|Center|Right</TextAlign>` on `BravoDataLabel` (or `BravoLabel`) | Omit TextAlign on BravoDataLabel; labels only accept 9 directions. Align via AutoSize+Anchor. |
| `Requested value 'RightTop' was not found` on input control | Put `TextAlign:RightTop;` in `<Style>` of a `BravoTextBox`/input | Use `<TextAlign>Left|Center|Right</TextAlign>` property for input controls; 9-direction only in grid column `<Style>`. |
| `Column 'X' does not exist in table 'Ct'` on open/create form | Layout/evaluator references a column not declared on client table: joined/computed view column not in `<TempColumns>`, or view not actually deployed, or script ran in wrong DB/failed silently | Check view really has column on target DB; add `<TempColumns>` for view-only columns; ensure SQL script actually ran (idempotent + verify SELECT). |
| `Invalid column name 'X'` immediately on opening list | Layout/datasource references view/table column not present (e.g. old snapshot, wrong template merge, or template list includes column not yet ALTERed) | Deploy column to base table/view first; or remove reference; for templates, remember they have explicit column lists. |
| `Invalid column name 'IsGroup'` | Explorer command `CtorArgs` still has `RootValue=` (tree-group mode) but list view lacks `IsGroup` | Remove tree args from CtorArgs or add `CAST(0 AS BIT) AS IsGroup, CAST(-1 AS INT) AS ParentId` to list view. |
| Evaluator/type name error contains newline/space (e.g. `Bravo.LayoutEngine.BravoCommandKey` split) | Leaf text node in XML has surrounding whitespace from pretty-printing | Trim all leaf text nodes; minify XML; validate. |
| Screen dies/blank in print form | Reporter datasource `<Command>` points to wrong/missing proc or uses DataEditor-style `<TableCollection>` instead of `<Tables><ParametersTable>` | Fix command/proc name; use Reporter datasource shape; check template exists. |
| `Dữ liệu đang cập nhật đã bị thay đổi bởi người dùng khác` (data changed by another user) | 1) View lacks `[timestamp]`; 2) AFTER trigger on table updates row inside Bravo save transaction changing rowversion | 1) Add `[timestamp]` to view; 2) remove trigger update on parent rows / compose client-side. |
| Save works but child grid immediately empty (no rows visible) | Server evaluator proc result lacks `_ParentIdentityKey` (parent identity) | Return exact shape of standard proc including `_ParentIdentityKey = @_Id`. |
| Grid shows only 1 row despite navigator badge = 12 | Shared datasource filter inherited from intermediate stage (user/role filter applied too early) | Move user/group/role filters to each leaf branch; don't filter base stage by current user if branches need to widen. |
| Child grid rows duplicate/extra on screen | Wrong placement in `ChildCollection` (inserted under nested collection) or missing `ParentTable` | Inspect child tree in XML; anchor under intended parent's `ChildCollection`. |

## B. Saving / data binding

| Symptom | Cause | Fix |
|---|---|---|
| `Column names in each table must be unique. Column name 'X' in table '#_tbl_Ct_Ct<Table>_...' is specified more than once.` (Msg 2705) | `<TempColumns>` declares a real base column with a different .NET type (e.g. String vs Int32), or datasource merge duplicates a template column | Remove TempColumn for real columns; match .NET types exactly if kept; don't merge columns template already selects. |
| Lookup cell in grid blank despite valid id | `bindingMembers` in `<Editor>` targets ValueMember/DisplayMember but target display column is empty temp column | Remove bindingMembers, or fill display column via SQL JOIN in datasource `<Columns>`. |
| Checkbox shows dash/tristate after uncheck | `BravoCheckBox` without `ThreeState=False` / `DataType` and nullable bit column | Add `<ThreeState>False</ThreeState>` + `<Style>DataType:System.Boolean;</Style>`; normalize NULL to 0 in BeforeTransaction. |
| Field doesn't update from server constraint | Column marked `<ReadOnly>True</ReadOnly>` | Remove ReadOnly; emulate read-only with grey style + TextAlign:Center. |
| `Operand type clash: int is incompatible with xml` | Cloned proc declares `@_IdList XML` but datasource evaluator passes scalar `<Id>Id</Id>` (INT) | Match signature to original datasource; keep both params with defaults and add custom params last. |
| `Procedure or function 'X' expects parameter '@_Param', which was not supplied` from server constraint | Proc has OUTPUT param without default (e.g. doc-number proc) called directly from evaluator | Write wrapper proc with simple input params: DECLARE, EXEC ... OUTPUT, SELECT result. |
| Save blocked with "please enter at least one..." even though rows exist | Validator uses `Exists(Ct0, condition)` 2-arg (unsupported in validators) or server validator parsed GETXMLDATA into empty set | Use 1-arg `Exists(Ct0)` / client-side temp flag; server validator must not block when XML couldn't be parsed; XPath `//*[Col]`. |
| Save blocked saying document was deleted on new doc | Server validator queries by client-generated code (DocNoClient/DocNo) before row exists | Pass `Id`; only treat as deleted if `Id > 0`. |
| "Evaluator not defined" / client error mentioning missing Eval_X | Layout or datasource event references `<Eval_X/>` but definition removed/missing in that table's `<Evaluators>` | Add definition in declaring table (DataMember resolved against declaring table). |
| Button visible but does nothing; server log `Result:FalseCondition` | Action evaluator `Expr` condition differs from visibility condition | Keep same condition in both; check Id>0 / type field. |
| Server constraint message pops every action | Repeated evaluator without `<showMessage>Never</showMessage>` | Add Never for pure fill/merge evaluators (not for validation/default procs that need messages). |
| List template ignores new columns / shows old columns blank | Template reads base table with explicit column list; view columns not visible | Add physical column to base table and/or merge in datasource `<Columns merge="Union">` appropriately. Don't declare TempColumns that duplicate provided columns. |
| Duplicate values/aggregates multiplied after data merge | Merge left old detail rows (e.g. multiple revision/detail rows) included in SUM; or new master list built with JOIN on duplicate names | Filter out obsolete child/revision rows from driving view; use `OUTER APPLY TOP 1` for name matching; create INT-key temp tables. |

## C. SQL deployment / DDL

| Symptom | Cause | Fix |
|---|---|---|
| `Msg 166 ... does not allow specifying the database name as a prefix` | `DROP TRIGGER/PROC/SYNONYM [Db].dbo.X` | Execute DDL in target DB context via `EXEC [Db].sys.sp_executesql`; verify via catalog after (severity 15 continues batch). |
| `Msg 2010 ... incompatible object type` on CREATE OR ALTER PROC | Object same name exists as synonym (in Data DB) or other type | Create object in config DB; drop wrong synonym/object first if cleanup needed. |
| `Msg 5074 The index ... is dependent on column ...` / `Msg 4922` on ALTER COLUMN | Index/statistics/default constraint on column | Drop index/statistics/constraint in right order; alter; recreate. |
| `Msg 102 Incorrect syntax near '*'` | `*/` closing block comment early due to `B20*/B00*` text inside comment | Avoid `*/` sequence in comments (put space between * and /). |
| `Msg 4909 ... is not a table` on ALTER TABLE | Table physically in other DB; current DB only has synonym | Resolve physical DB and run dynamic `ALTER TABLE <db>.dbo.X`. |
| `Msg 257 Implicit conversion from data type sql_variant to nvarchar` | Passing `SQL_VARIANT_PROPERTY(...)` directly to NVARCHAR var/compare | `CONVERT(NVARCHAR(50), SQL_VARIANT_PROPERTY(...))`. |
| `Incorrect syntax near the keyword 'LINENO'` | Alias/column named LineNo | Rename / bracket. |
| `String or binary data would be truncated` on metadata insert | CommandKey/LookupKey/TemplateKey > 24 chars | Shorten names ≤ 24 chars; batch partially applied → verify rows. |
| `Conversion failed when converting the nvarchar value ' · ' to data type tinyint` / weird 0/1 strings in text fields | View with `SELECT ct.*` created before later `ALTER TABLE ADD` columns — metadata misalignment | Recreate view with explicit column list; check view column types vs base table. |
| `Invalid cast from 'Int64' to 'DateTime'` / wrong names from a view | Same stale `SELECT *` view metadata issue | Same fix: explicit column list. |
| Proc compiles but runtime "Invalid object name" for a new function | Function defined after proc / no `GO` | Define function first with `GO`, then procs. |
| Creating table inside data DB blocked by DDL trigger | Used `B00*` prefix in data DB | `B00*` only in config DB; use business prefix in data DB. |
| Custom table not writable through view / "Invalid object name" on save | Table name has underscore before custom suffix (write-path strips at first `_`) | Rename table/view so suffix attaches without underscore (`B20MapEXT` / `vB20MapEXT`). |
| Trigger/proc update causes concurrency save error | SQL trigger on table modifies row after Bravo reads rowversion | Remove server trigger composing parent data; do client-side. |

## D. Filters / navigator / evaluator

| Symptom | Cause | Fix |
|---|---|---|
| `System.NotSupportedException: ISNULL` when opening search | `ISNULL()` used inside FilterKey/SelectKey body | Rewrite `(x = 1 OR x IS NULL)`; ISNULL only inside `{=...}` substitution. |
| Client error `Incorrect syntax near` after applying filter | Raw SQL subquery `NOT IN (SELECT...)` in FilterKey | Move logic into scalar UDF `dbo.ufn_...(...) = 1`. |
| `Value cannot be null. Parameter name: Parent.X` | Bare `{=Parent.X}` or `{=Col}` substitution without function wrapper | Use `{=ISNULL(Parent.X,'')}` / `{=ISNULL(Col,'')}`. |
| Navigator badge N but grid shows fewer rows | Early inherited user filter, permission list on node view, or group count mismatch | Audit FilterKey inheritance + `B00UserList` permission columns; align count with grid filter. |
| Filter root shows nothing until a node is clicked | Root-bypass condition missing | Use `('<lit>'='-1' OR ufn(...)=1)` pattern; root server UDF call fails/returns empty for literal `-1`. |
| Double-counted results in a report after a data merge | Report driving view includes obsolete child rows/revisions | Exclude superseded rows at the shared view; verify quantities use cumulative column correctly (not subtract cumulative columns incorrectly). |

## E. Email / background processes

| Symptom | Cause | Fix |
|---|---|---|
| Test email queue row never sent | `RetryNumber = 3` (worker requires `< 3`), `SendAtTime` in future, wrong MailConfig | Insert `RetryNumber=0`, `SendAtTime=NULL`, `Priority=1`, valid `MailConfigId`; do not specify Id. |
| Mail log says Failed despite SMTP working | Recipient user email empty in `B00UserList` | Populate email / use real recipient. |
| Direct queue insert produces no log rows | `B30EmailCloudLog` only written by notification/approval flows, not queue worker | Verify by queue row disappearing (sent) or RetryNumber incrementing (failed). |
| Email config password cannot be reused from SQL | Stored RSA-encrypted (long string) | Use UI/config, not SQL decrypt. |

## F. Debugging tips

- When facing client-side errors, inspect the Bravo request/response logs if available (e.g. base64 layout XML from
  `WsLayoutClient_InitSourceAsync`).
- After changing datasource/layout XML, fully exit and restart Bravo (layout cache).
- For blank/missing data: verify SQL view returns rows first, then check datasource filters/substitutions with real
  parameter values, then template inheritance/merge.
- Always capture the exact error text/column/table names in diagnosis; many symptoms map to one of the catalog rows
  above.
- Use `SELECT` verification queries at the end of scripts and run them; don't trust `PRINT` statements after
  dynamic DDL.
