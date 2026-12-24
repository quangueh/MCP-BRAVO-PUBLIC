# 05 — Approval workflow / process engine

Bravo ships a generic approval/workflow subsystem used by many document types. Exact table names vary slightly by
module/version; the following standard tables and behaviours are the common core.

## 1. Core tables (typical)

| Table | Purpose |
|---|---|
| `B20DocProcess` | Process definition header: process code/name, document table (`TableHeader`), active flag, scope flags (e.g. cross-department), etc. |
| `B20DocProcessDetail` | Steps of a process: step name, order, approver selection rules, conditions (`Condition`), flags, role/user/position lists, etc. |
| `B20DocProcessCondition` (or `...Condition...`) | Group(s) of approvers/conditions attached to a step/process (user/role/position sources, condition SQL, etc.). |
| `B20DocProcessFormula_Detail0/1/2` (views) | **Typed empty views** used by the client formula builder (Logical / ColumnName / Condition / Expression). They are not physical tables; rows typed in the builder live only on the client until composed into a SQL condition string. |
| `B20EmailSampleParam` | Standard pattern table mapping `ColName` (SQL column/expression) to multilingual display `Text`; used to power user-friendly formula/column pickers. |
| Runtime process tables (e.g. `B30*DocProcess`, `B30*DocProcessResult`, `B30*DocProcessUser`, `B20DocProcess*`) | Per-document approval instances: generated steps, assigned users, results/status, notification state. Names follow the module's document tables. |
| `B00Process` / `B00ProcessDetail` | Another generic process/config table used by some subsystems (check which one your module uses before editing). |

Always verify actual table/column names against the target schema snapshot before writing SQL.

## 2. How a process step gets evaluated

1. A process definition (`B20DocProcess` + detail steps) is attached to a document type (`TableHeader`).
2. On submit (or on process generation), a resolver procedure creates runtime process rows by walking the steps in
   order and resolving approvers from rules: direct users, user groups, roles, department/position combinations,
   expressions/conditions, etc.
3. Each step may have a SQL condition evaluated against the document header row. If the condition is false, the step
   is skipped/removed from the chain.
4. Runtime rows carry the document key, user, order, status; approval actions update row/result/status, write
   approval history and send notifications/emails.

### Lessons from a resolver procedure (generic)
- **Reset loop variables before each SELECT inside a `WHILE` loop.** If a SELECT returns no rows (e.g. a placeholder
  step code that doesn't exist in step table), T-SQL variables keep the previous iteration's value → silent logic
  bugs. Put `SELECT @x = 0, @y = ''` right before the real SELECT in every loop.
- A variable like `@_Id_Sequen` that is re-assigned each loop (insert one process row, `OUTPUT INSERTED.Id`, clear
  temp table) represents "the current step's process row id". A guard
  `NOT EXISTS (SELECT 1 FROM <runtime table> WHERE ParentId = @_Id_Sequen)` means "this step already has assigned
  users" — used to skip later resolution layers once a step already materialized approvers.
- Fixed seed/placeholder rows (e.g. `'0000'`) must be excluded explicitly; don't rely on their absence in config
  tables.
- When cloning or modifying resolver logic, keep preview procedures (that show "who will approve") **in sync** with
  the actual resolver criteria; otherwise preview and runtime disagree.

## 3. Formula/condition builder (client grid → SQL condition string)

Standard behaviour:
- The grid (`Formula_Detail0/1/2` views) is a **client-side builder**: user enters logical operator, column, operator,
  value, expression. A `BravoServerConstraint` evaluator calls a proc (e.g. `usp_B20DocProcess_GetCondition`) to
  compose `Logical + ColumnName + operator + value` into a SQL predicate string, writes it into the step's
  `Condition` column (e.g. `B20DocProcessDetail.Condition`), and saving only stores that SQL string. Reopening the
  form shows an empty builder grid — data wasn't lost, it lives in the condition string. (If you need builder rows to
  persist, create a real table + view and repoint the child table's `<Name>` while keeping the same `<Alias>`, because
  evaluators use `GETXMLDATA('<Alias>')`. See §4.)
- `ufn_sys_CheckInputSyntax` blocks `;`, `--`, `INSERT/UPDATE/DELETE` etc., but does **not** block `SELECT` subqueries
  — treat the formula as potentially dangerous SQL and restrict who can edit processes.
- Pattern for a friendly "column picker": create a mapping view from physical columns to display names (standard
  `B20EmailSampleParam` pattern: `ColName`, multilingual `Text`, optionally a computed `ColumnExpr`). Point the grid
  column editor `zLookupSource` to that view with `zValueMember=ColumnExpr`, `zDisplayTextMember=DisplayName`;
  `FilterKey` can use `TableName='{=ISNULL(Parent.TableHeader,'')}'` if the view exposes `TABLE_NAME`.
- Multiple builder panels exist per screen (step level vs approver-group level, e.g. `Formula_Detail1` vs
  `Formula_Detail2`). When a user says "formula still doesn't work", verify **which grid** they edited — a fix applied
  only to the step grid will leave the approver-group grid read-only/empty.
- If the builder grid is read-only in a particular form, check the datasource child table for `<ReadOnly>True</ReadOnly>`
  and whether it points to a skeleton view with no backing table.

### Making builder rows persist (pattern)
1. Create a physical table in `<DataDb>` for builder rows (parent = step or condition group), with `ParentId` as child
   key to the parent identity, `RowId`, audit columns, and `[timestamp]`.
2. Create view `v<TableName>` selecting all business columns **including `[timestamp]`** (write-path requirement).
   Name the table/view so Bravo's view→table rule maps correctly: custom table name attached suffix, no underscore
   (e.g. `B20DocProcessFormulaEXT`, view `vB20DocProcessFormulaEXT`). Create synonyms + `B00ConfigSynonym` rows.
3. In the form datasource, repoint the child `ChildTable_*` `<Name>` to the new view; keep `<Alias>` unchanged.
4. Remove `<ReadOnly>`, add required validators for meaningful columns. **Do not require the first logical operator
   cell** (the first row must be allowed empty, otherwise generated SQL starts with `AND`).
5. Clear the parent condition string when the last builder row is deleted (DeleteRowEvent/evaluator with
   `!Exists(CHILD(alias))`), or rely on server-side evaluator composition.
6. `ParentId` which is the parent identity is auto-filled by Bravo — no evaluator needed to set parent key if child
   key is `ParentId`. For child rows whose parent key is a non-identity code (e.g. `ParentRowId`), a `RowAdded`
   evaluator may be needed.
7. **Do not use an AFTER trigger on the parent to clean up child rows** (or vice versa) for builder data: when Bravo
   saves, it may delete and re-insert all detail rows; a trigger cleaning conditions on delete wipes freshly entered
   data.
8. **Do not use a server trigger to compose the parent condition column**: the parent update inside Bravo's save
   transaction changes rowversion after Bravo already read it → save fails with "data changed by another user".
   Compose client-side with the standard evaluator/proc pattern; persisted builder rows still save normally once the
   view has `[timestamp]`.
9. Each builder grid should have its own physical table/view; do not share one builder table between two different
   grids (write-path deletes cross grid rows). If step and approver-group both need persistence, create two tables.

## 4. Per-step vs process-level flags ("cross-department" style)

Common requirement: a process-level flag plus per-step flags controlling behavior (e.g. cross-department approval).
Lessons:
- A process-level flag is only a shortcut for "select all"; the **per-step flag is the decision** used by the resolver
  and preview. Make both resolver and preview read the per-step flag.
- Do not re-impose the process-level flag onto steps on every `ServerLoaded`/`TableMerged` — users couldn't save an
  individual step unchecked. Instead provide "Select all"/"Clear all" evaluators (`scopeType=Table`) invoked by buttons
  (`BravoLinkCommand`) so there is no persisted duplicated state to drift.
- Don't keep a redundant parent checkbox duplicating the grid state (it cannot stay in sync when a row is unchecked).
- When adding a column to a detail table bound directly to a view (no explicit `<Columns>` list in datasource), just
  `ALTER TABLE` the detail table + append the column at the end of the view; no TempColumns needed.
- Watch the child table's `ParentTable` tag: when child tables are nested, Bravo treats the nearest enclosing table as
  parent even if `<ParentTable>` text is stale/wrong (e.g. an alias that doesn't exist). Read the XML tree to know
  the real parent.

## 5. Picker values vs codes

When a column stores comma-separated codes (e.g. `JobPositionList` holding position **codes**), don't bind a Bravo
lookup picker if the picker stores `RowId`/`Id` instead of `Code` — the values won't match resolver logic. Keep a text
input (or a custom lookup view whose value member is the code). Always check `RowId` vs `Code` semantics in the master
table before choosing lookup configuration.

## 6. Notifications / approval vouchers

- Standard approval screens (`AccDocApproval`, `ApprovalVouchers`, mobile equivalents) use views that join process
  rows to documents and users, often with:
  - user/role/group expansion subqueries,
  - filter `u.IsDataAdmin = 1 OR CHARINDEX(',' + ProductId + ',', ',' + u.ProductId_List + ',') > 0`
    (user's entity permission list),
  - grouping by entity/product for navigator nodes.
- If a navigator shows N pending documents but the grid shows fewer, check (a) user–role/group expansion filters,
  (b) `B00UserList`-style permission lists (`ProductId_List` etc.), (c) a filter applied too early in a shared
  datasource stage that got inherited by both user and role branches.
- Navigator nodes grouping by entity id: two visually identical nodes usually mean two different entity IDs (e.g. two
  product rows with similar names). Add the entity `Code` to `NodeName` (`ShortName + ' · ' + Code + ' (' + cnt + ')'`)
  to disambiguate.
- Group counts must use the same semantics as the grid filter; see `03-datasource-engine.md` navigator notes.
- Navigator view nodes that display products/depts can carry permission filtering; test with different users before
  concluding the data is missing.
- Process notification templates/emails often hardcode a mail config id; see `01-platform-architecture.md` §6.
