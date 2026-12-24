# 04 — Events, evaluators, validators and commands

Bravo screens react to user actions via **evaluators** and check data via **validators**, declared in the datasource
XML and referenced from layout/datasource events. All examples here are schematic; check real XML in your database for
exact wrapper structure of your Bravo version.

## 1. Evaluators (client and server)

### Client evaluators
Common evaluator types:
- **BravoCopyValue** — copy values between columns/tables, e.g.
  `<CopyValues>` supports `Exists(ChildAlias, !Empty(Col))` conditions
  (note: 2-argument `Exists(collection, condition)` works in operators like BravoCopyValue/evaluator expressions).
- **Value/Set evaluators** — set column values with `<Value>` or `<Expr>`.
- **Controls evaluators** — change control properties (Visible, Enabled, BackColor, Style) at runtime:
  ```xml
  <Eval_ShowBtn>
    <DataMember>DocCategory</DataMember>
    <Controls>
      <Name>btnPrintA</Name>
      <Visible>Id &gt; 0 AND UPPER(ISNULL(DocCategory,''))='A'</Visible>
    </Controls>
  </Eval_ShowBtn>
  ```
  `<Name>` may contain comma-separated layout element names. `DataMember` is resolved against the table that
  **declares** the evaluator, not the target table of `scopeType`.
- **BravoServerConstraint** — calls a stored procedure on the server, takes the last scalar `SELECT` and assigns it
  to a column (including a temp column):
  ```xml
  <Eval_LoadSomething>
    <Command>usp_MyProc_EXT</Command>
    <Parameters>
      <Id>Id</Id>
      <Branch>BRANCH()</Branch>
      <UserId>USER('Id')</UserId>
      <Flag>1</Flag>
      <SomeNullable>NULL</SomeNullable>
    </Parameters>
    <DataMember>SomeCol</DataMember>
    <showMessage>Never</showMessage>
  </Eval_LoadSomething>
  ```
  Parameter forms supported: `Parent.Col`, constants (`NULL`, `1`), functions (`BRANCH()`, `USER('Id')`). Place
  evaluator definitions inside the `<Evaluators>` block of the table that owns the affected column, then reference
  them from events. When cloning a server constraint proc, **the parameter signature must match what the datasource
  passes exactly**: e.g. if the datasource passes scalar `<Id>Id</Id>` an `@_Id XML` param produces
  `Operand type clash: int is incompatible with xml`. Keep original signature parameters and add new ones with
  defaults only at the end.
- **BravoDeleteRowEvaluator** — removes child rows; `<scopeType>Relation</scopeType>` = only current row,
  `<scopeType>Table</scopeType>` = all rows of the table. Call a delete evaluator **before** a server evaluator that
  returns 0 rows with `mergingData=Reset` when you want to guarantee the grid is cleared; don't rely on Reset alone.
- **Events** where evaluators are hooked:
  - Parent: `RowAdded`, `ServerLoaded`, `ColumnChanged/<Column>` (use `<Eval_X />` self-closing references),
    `BeforeTransaction`, `DeleteRowEvent`, etc.
  - Child table: `ServerLoaded`, `RowAdded`, `RowCopied`, `TableMerged` (fires after grid merges rows from a server
    evaluator/user edit — 220 production files use it), `BeforeTransaction`.
  - A `<Eval_X />` reference in a layout/datasource **must** have a matching evaluator definition in the same
    datasource; deleting a definition while references remain produces "evaluator not defined".

### Calling a stored procedure that generates/merges rows
When a server evaluator returns a resultset and `mergingData=Reset`, the proc must return the **exact shape of the
original production proc**, including `_ParentIdentityKey = @_Id` (identity of the parent row). Without
`_ParentIdentityKey`, rows still merge into the child data table (so `SUM(Ct0.Col)` may be correct) but are not linked
to the parent row, and the filtered child grid shows **empty**. Do not invent a physical-table shape
(`Id`, `RowId`, `BuiltinOrder`, `timestamp`...); clone the original final SELECT of the standard proc and only change
filter/calculation logic.

If the proc returns 0 rows in some branch (e.g. open-ended document before start date), return an empty resultset
with the same columns (do not force a fake row just to satisfy "at least 1 row"). If the form has a validator
`Exists(Ct0)`, relax it for that special case, otherwise users cannot save.

Other server-constraint notes:
- Add `<showMessage>Never</showMessage>` for evaluators attached to repeated UI actions (checkbox toggle, date change)
  whose purpose is only to fill/merge data; otherwise client may show a message every time. Do not make Never the
  default for all server constraints, because validation/default procs may need to report errors.
- `<bSuppressChangeEvents>True</bSuppressChangeEvents>` on an evaluator that sets/clears a column when the parent
  event already regenerates data; prevents nested cascade `ColumnChanged` calls with intermediate state.
- A `ReadOnly=True` column refuses values set by a server constraint (see `02-layout-engine.md`).
- `BravoServerConstraint` cannot call a proc with an `OUTPUT` parameter that has no default. Wrap it in a proc with
  simple input params, local variable, `EXEC ... @out = @v OUTPUT`, then `SELECT ISNULL(@v,'')` at the end.
- Server constraint works on scalar INT/date/etc.; for XML-select data (UspCaller dialogs) see below.

### Syncing checkboxes / flags across parent and child tables
- To sync "process-level flag → every step row": define a client evaluator in the **child** table's `<Evaluators>`:
  ```xml
  <Eval_SyncFlag>
    <DataMember>ChildFlagCol</DataMember>
    <Value>Parent.ParentFlagCol</Value>
    <Expr>!Empty(Parent.ParentFlagCol)</Expr>
    <scopeType>Table</scopeType>
  </Eval_SyncFlag>
  ```
  `scopeType=Table` = all rows of the table; `scopeType=Relation` = only current row (if a "select all" button should
  affect all rows, use `Table`). Call it from parent `ColumnChanged/<ParentFlag>` or child `ServerLoaded`, **not** from
  child `ServerLoaded`/`TableMerged` as a re-imposed default on reopen (otherwise users can't uncheck a row and save).
- Do not try writing from child to parent via `<DataMember>Parent.X</DataMember>` — Bravo does not support it;
  create a separate evaluator.
- Checkbox `bit` columns: normalize NULL to 0 in child `BeforeTransaction`; always set
  `ThreeState=False` + `DataType:System.Boolean` (otherwise unchecking renders indeterminate `-`).
- Do not keep a redundant "process-level checkbox" duplicating per-row values; users can't see that state is stale.
  Prefer two `BravoLinkCommand` buttons ("Select all"/"Clear all") running an evaluator with `scopeType=Table`, no
  persisted state to get out of sync.

### UspCaller pattern (custom button opening a dialog / executing a stored proc)
Confirmed production pattern:
1. Stored proc signature: first parameter `@_IdList XML = NULL OUTPUT`? (in practice first param `@_IdList XML = NULL`),
   input parameters, last `@_DataMember VARCHAR(64)='...'`. Parse `@_IdList.nodes('NewDataSet/Ct')` and read
   attributes: `Col.value('@SomeCol','VARCHAR(16)')`. The XML comes from the grid selection.
2. `B00Command` row:
   `DLLName='...'`, `ClassName='Reporter'`, `CtorArgs='Mode=UspCaller;'`, `MethodName='Show'`,
   `CommandType='IBravoFormContainer'`, `CustomFlags=32769`. Do **not** clone from an unrelated command (wrong class
   opens the wrong screen).
3. Dialog datasource: `<root><Command>usp_MyDialogProc</Command><TableCollection><ParametersTable>` +
   `DefaultValues`; layout = `panelParameters` whose input tag names equal parameter names without the leading
   underscore.
4. Toolstrip button: `<CommandKey>` with
   `<zCtorArgs>IdList={=GETXMLSELECTEDDATA('Ct','Id,...')};AutoRun=False;</zCtorArgs>`.
   On explorer toolstrip, **copy the complete standard toolstrip set** from a production screen before inserting the
   custom button; don't ship a minimal toolstrip (missing standard buttons).

## 2. Validators

### Warning-only validators (do not block save)
```xml
<CheckSomething>
  <ClassName>BravoServerConstraintValidator</ClassName>
  <Command>usp_MyValidator_EXT</Command>
  <bValidateWarning>True</bValidateWarning>
  <bValidateIfModify>True</bValidateIfModify>
  <Text>Static message shown when violated</Text>
  ...
</CheckSomething>
```
Contract: server returns `SELECT 1` (or bit 1) = violation → show warning text; `SELECT 0` = pass.
`bValidateWarning=True` means it warns but doesn't block saving. Hundreds of production validators use warning mode;
combine with `bValidateIfModify=True` to run only when data changed.

### `Exists(...)` rule in validators
- **`Exists(<collection>)` with 1 argument** is the only form production uses in validators
  (`BravoValidator.zValidateExpr` / `CommandValidators.Expr`).
- **`Exists(<collection>, <condition>)` with 2 arguments does NOT work in validators** — it is only for evaluators
  (e.g. BravoCopyValue `<CopyValues>`). Using it in a validator evaluates false → blocks saving even when rows exist.
  To validate "must have at least 1 row", use a layout hint + client validator on a temp flag computed by an evaluator,
  or `Exists(Ct0)` alone.

### Server-side validator reading client data via GETXMLDATA
- Serialized XML shapes can vary between Bravo versions. A server validator that parses `GETXMLDATA` with rigid
  XPath (`/*/*` + `Col[1]`) can end up with **zero rows** and then report a false "please enter…" error (or delete
  all rows accidentally). Principle: **server validator must not block save when XML could not be parsed**; enforce
  "at least one row" on the client side (`CheckHasRequest`/`CommandValidators/CheckSelectedOnSave`). Only validate
  individual rows when rows really exist.
- Prefer depth-independent XPath (`//*[Col]`) over `/*/*`.
- New unsaved documents already have a client-generated code (e.g. `DocNoClient` via `usp_sys_CreateSttBySeq` in
  `RowAdded`) but no DB row yet. A server validator that looks up by code will "not find" it — never treat that as
  "document was deleted". Pass `Id` and only raise "deleted" error when `Id > 0` (already persisted).

## 3. Client command evaluators & buttons

- `BravoLinkCommand` on a form is the reliable way to run a custom action/print with dynamic visibility:
  ```xml
  <btnPrintA>
    <Assembly>Bravo.DataEditor</Assembly>
    <ClassName>BravoLinkCommand</ClassName>
    <Execute><Eval_PrintA /></Execute>
    ...
  </btnPrintA>
  ```
  Define the action as an evaluator (often `BravoCommandKey` executing a command or `BravoServerConstraint`).
  Put the **same condition inside the action evaluator `<Expr>`** as in the visibility evaluator
  (`Id > 0 AND UPPER(ISNULL(DocCategory,''))='A'`), otherwise a button may be visible but do nothing
  (`Result:FalseCondition` in logs).
- Visibility evaluators for such buttons must be called in **4 places** to stay in sync:
  `ServerLoaded` (existing record), `RowAdded` (new record), `ColumnChanged` of the **source column** (e.g. after
  autofill from a linked document), and `ColumnChanged` of the **condition column** (e.g. contract type).
- Hiding a toolstrip item via evaluator `<Controls><Name>` has no confirmed production pattern (toolstrip item names
  are command keys, not control names). If you need dynamic show/hide, move the action into the form as
  `BravoLinkCommand` and remove the old toolstrip button. Set default `<Visible>False</Visible>` on the button
  (so a fresh form shows no buttons until the evaluator enables the right one).
- Executing a form/evaluator from an action condition: an `Expr` of `False` aborts with `Result:FalseCondition` in the
  server log — check that first if a button seems dead.

## 4. Event-driven UI details worth remembering

- A "tick day" checkbox that regenerates a detail grid must call the server evaluator from `ColumnChanged` for the
  checkbox (and reset any RaiseError flag), otherwise users have to press a manual refresh link or hit a validator.
  Prefer passing direct expressions of the checkbox into proc parameters (e.g.
  `IIF(VLOOKUP(info, Saturday)=1, 0, 1)` for `ExceptSaturday`) instead of relying on intermediate `_ExceptDay` flags
  whose default/ServerLoaded/ColumnChanged order is fragile.
- `RowAdded` on invoices is a good place to call `usp_sys_CreateSttBySeq` for `RowId` on detail rows; also hook the
  same evaluator on `TableMerged` because rows merged from server procs do not pass through `RowAdded`:
  ```xml
  <Eval_Ct0_RowId_AutoValue>
    <Command>usp_sys_CreateSttBySeq</Command>
    <Parameters>
      <SeqName>'MyDocDetail_Seq'</SeqName>
      <BranchCode>Branch()</BranchCode>
      <Ext>Parent.DocCode</Ext>
    </Parameters>
    <DataMember>RowId</DataMember>
    <Expr>Empty(RowId)</Expr>
  </Eval_Ct0_RowId_AutoValue>
  ```
  Pass `SeqName` directly (proc prefers it over `TableName`).
- `DefaultValues` in datasource can set `DocCode`/`DocDate` for new rows.
- Parent-child data entry where users may enter free text should **not** auto-write to the master table; save a
  request/approval record, let a human apply it on the standard screen, and provide a "mark processed" action via a
  small proc updating status/audit columns, hidden by an evaluator condition (`Id>0 AND DocStatus=4 AND IsAuthorizedUser=1`).
  If you ever had an auto-apply trigger/proc, remove all paths (trigger + proc + synonym + `B00ConfigSynonym` row) with
  an idempotent script, not just the trigger.
- Server validators/evaluators that call `GETXMLDATA` can also receive XML directly from a command's `zCtorArgs`
  (e.g. print preview with unsaved data): see `06-reporting-print.md`.

## 5. Command / metadata registration checklist for a new form

1. Create `B00Command` row (`CommandKey` ≤ 24 chars, `DLLName`, `ClassName`, `CtorArgs`, …). Choose command class
   matching the form type; never clone from a command of a different form type.
2. Add layouts: `<Form>_Layout1.xml` + `<Form>__DataSource_.xml` (both UTF-8 no BOM), import via Bravo UI/tool.
3. Register lookups (`B00Lookup`), report templates (`B00ReportTemplate`) if needed.
4. Register new views/procs/functions: create in `<ConfigDb>`, add synonym in `<DataDb>` + `B00ConfigSynonym` row.
5. For a new document type: `B00DmCt`, sequence + `B00FileList`, `B00Logging`, default doc-no wrapper proc.
6. Add `B00Logging` rows if the command must appear in command log/history.
7. Verify by opening the form in Bravo, not just by SQL compile success.
