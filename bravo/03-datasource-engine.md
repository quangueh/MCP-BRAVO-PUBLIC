# 03 — DataSource engine (datasource XML)

For every form `FormName`, Bravo also loads a layout row with `LayoutName='<DataSource>'` (`IsTemplate=3`).
Its XML describes the data tables/views, joins, filters, commands, evaluators and validators used by the screen.
It is stored in `B00LayoutData` like any layout (zipped XML) and is named `<Form>__DataSource_.xml` on disk.

> Property-by-property reference (Vietnamese): `reference/bravo10-docs-text/NB_TaiLieuKyThuatBravo10_Datasource.txt`.

## 1. Skeleton

```xml
<root>
  <TableCollection>
    <ParentTable>
      <Name>vB30MyDoc_Edit</Name>       <!-- base view/table alias target -->
      <Alias>Ct</Alias>                  <!-- alias used in expressions: Ct.Col -->
      ...
      <SourceCollection>...</SourceCollection>
      <ChildCollection>
        <ChildTable_Ct0>
          <Name>vB30MyDocDetail_Edit</Name>
          <Alias>Ct0</Alias>
          <ParentKey>RowId</ParentKey>   <!-- parent column -->
          <ChildKey>ParentRowId</ChildKey> <!-- child column -->
          ...
        </ChildTable_Ct0>
      </ChildCollection>
    </ParentTable>
    <!-- GroupTable is a sibling of ParentTable -->
    <!-- Read-only binding collections can be siblings at end of TableCollection -->
  </TableCollection>
  <DefaultValues>...</DefaultValues>
  <Commands>...</Commands>              <!-- evaluators/events on parent/child tables -->
  <Validators>...</Validators>
</root>
```

### TableCollection basics
- **`ParentTable`**: the main table/view of the form. When a form saves, Bravo writes to the **first table in the
  view definition** (the "write-path" object), so be careful when wrapping views (see §4).
- **`ChildCollection` / `ChildTable_*`**: detail tables. Place a new child under the **correct** parent's
  `ChildCollection` — never anchor at the first `</ChildCollection>` in a string patch (it may be the deepest nested
  collection). A child without `<ParentTable>` inherits the nearest enclosing table as parent. Wrong placement →
  wrong `ParentKey` → `Invalid column name 'RowId'` when opening the screen. Always print/verify the child tree after
  patching.
- **`GroupTable`**: grouping/navigator collection; sibling of `ParentTable`; usually holds a view returning nodes.
- **Read-only binding collections** (`Type=Binding` navigator) can be declared as siblings at the end of
  `<TableCollection>` (not inside `ChildCollection`): e.g. a department tree collection with `Alias=Dept`, `Id`,
  `ParentId`, etc.
- **`Alias`** is referenced by expressions (`Parent.Col`, `Ct0.Col`, `GETXMLDATA('Alias')`).
- `Columns`: explicit/select list, can merge with template:
  `<Columns merge="Union">Ct.*, Ct.ExtraCol</Columns>`.
  A datasource `<Ct template="SomeTemplate">` inherits the template's columns/joins. **Never merge a column the
  template already lists** (duplicate column errors), and conversely **never assume a template auto-includes new
  view columns** — templates with explicit column lists (common for "Explore" screens) do not see columns added to a
  view unless explicitly merged. Screens using `merge="Union"` should merge only columns that are truly new or
  aliased (e.g. `Ct.StartDate AS DocDateTmp`); merging base columns again causes duplicate column errors after save.
- `SourceCollection` + `Source` + `JoinCollection`/`JoinType`: joins between staged tables/views. `FilterKey` on a
  stage is **inherited** when that stage is used as `<Source>` for a later table. Do not put user/role filters too
  early on a shared base stage if branches later need to widen the set (classic bug: navigator counts 12 rows but
  grid shows 1 because a middle stage inherited `UserId = current user` and the group/role branches stayed empty).
  Put user filters at each leaf branch (direct user, group membership, role) instead.
- `Limit`: top N. `SelectType`, `Order` etc. per docs.

### `TempColumns` (very important)
The writable data table `Ct` in an editor only contains **physical table columns** plus columns declared in
`<TempColumns>`. View-only/joined/computed columns are not known to the client unless declared. If a layout or
evaluator references a joined column (`ProductCode`, `DeptName`, `VatRate`, …) and it is not a physical column of
the base table/view write-path, declare it in `<TempColumns>` (e.g. `<ProductCode><DataType>System.String</DataType></ProductCode>`).
Symptoms of missing declaration: `Column 'X' does not exist in table 'Ct'` even though the SQL view has the column.

Rules learned the hard way:
- **`<TempColumns>` never contain data**; they only let the client build its schema. If a column already exists in the
  base table/view (or is provided by a template/merge), **do not declare it again** in `TempColumns`; duplicates can
  produce blank columns or `Msg 2705` (see §3).
- New custom columns that are actually stored should exist physically (ALTER TABLE / view) and be exposed in the
  view; if you still add a fallback TempColumn for deployment safety, its `<DataType>` must match the real SQL type
  (see §3).
- Temp column names beginning with `_` (e.g. `_TotalAmount`, `_ManualCond`) are ideal for UI-only values; grid
  columns can display them without an editor (read-only).

## 2. Filters, keys and expressions

### `FilterKey` / `SelectKey`
Parsed by **BravoExpression** (not raw SQL). Rules:
- Allowed: comparisons, logical operators, `GETDATE()`, dotted columns, subqueries like `NOT IN` in some contexts?
  (see below), parentheses, scalar UDF calls (`dbo.ufn_X(...) = 1`).
- **`ISNULL()` is NOT supported inside the filter body** (`System.NotSupportedException: ISNULL` when opening the
  search/filter). Rewrite as `(x = 1 OR x IS NULL)`.
- **Raw SQL subqueries (`NOT IN (SELECT ...)`)** get mangled when the engine parses and regenerates SQL → client
  error `Incorrect syntax near`. Put complex filtering in a scalar UDF (`dbo.ufn_xxx(...) = 1`) and call that from the
  filter. Production precedent: employee-by-department filters delegate to a UDF.
- **Substitutions `{=...}`** are resolved before parsing:
  - Always wrap in a function form: `{=ISNULL(Parent.Col, '')}`, `{=ISNULL(Ct.Col, '')}`. A bare `{=Parent.Col}` or
    `{=Col}` is not substituted and yields `Value cannot be null. Parameter name: Parent.X`.
  - `ISNULL(...)` is allowed **inside** `{=...}` substitutions (and inside `Vlookup(Ct,Col)` wrappers) because they
    resolve before the expression parser sees them.
  - In navigation/filter keys for binding collections, reference columns with unique aliases from that collection
    (e.g. `<Columns>..., Id AS DeptNodeId, ...</Columns>` then `{=ISNULL(DeptNodeId,-1)}`) to avoid ambiguity with
    `ParentTable` columns that also have `Id`/`DeptId`.
  - Parent references: depth 1 (direct child) → `Parent.Col`; depth ≥ 3 → `Vlookup(Ct, Col)` (there is no
    `Parent.Parent` in production). Eval fetch blocks (`AutoSearch=True`) belong at root/near child and need
    `zTargetValueMember` / `zSourceValueMember`.
- Bypass pattern for navigator root: `('<selected>'='-1' OR dbo.ufn_X(...) = 1)` — when no node is selected the
  literal comparison folds to TRUE and the expensive UDF branch is skipped. Root-id normalization in the node view:
  `IIF(ISNULL(ParentId,0) <= 0, -1, ParentId) AS ParentId` to match `RootValue=-1`.
- `CountMember` badges on navigator nodes must be computed with **the same semantics as the grid's `FilterKey`**
  (including branch/active filtering). A view cannot take parameters, so put branch conditions in the collection's
  `FilterKey`. Display name often `ISNULL(NULLIF(ShortName,''), Name)`; node count column carries the count.
- Do not reuse a standard column for a new meaning ("borrow" a standard column's caption/semantics). Standard columns
  have standard business meaning; changing them breaks standard flows. Add a new column (stored in DB) instead.

## 3. Write-path, views and schema pitfalls

### View → writable table naming (write-path)
Bravo derives the target table from the view name: strip leading `v`, then **cut from the first underscore**:
`vB30MyDoc_Edit` → `B30MyDoc`; `vB30MyDoc_Explore` → `B30MyDoc`. A custom table named
`B20MyThing_EXT` accessed through view `vB20MyThing_EXT` resolves to table `B20MyThing` → `Invalid object name`.
Therefore:
- Custom table name: attach suffix **without underscore** (`B20MyThingEXT`), view = `vB20MyThingEXT`.
- Custom proc/function/command names may use an underscore suffix (`usp_MyThing_EXT`), because they don't use
  write-path.

### Shared views (Edit/Explore) — adding columns safely
- When a shared view (`vXxx_Edit`, `vXxx_Explore`) needs new columns for a template form, **ALTER it in place by
  appending columns at the END of the SELECT** — keep existing columns/joins order intact.
- Do NOT wrap the view (`SELECT * FROM vXxx_Edit JOIN ...`) and override `<Name>` in the datasource: the form saves
  through the **first table in the view definition**, so a wrapped view may not be writable. Also grant rollback copies
  of the original view definition in your delivery package.
- For generic `SELECT ct.*` views on tables that are frequently `ALTER TABLE ADD`-ed: **avoid `ct.*`** in long-lived
  views. SQL Server does not refresh view metadata when the base table gains columns; a later query expands `ct.*`
  to the current column count while the view's stored metadata still reflects the old layout, shifting every column
  declared after `ct.*` by the number of added columns. Result: view columns declared as `nvarchar` actually return
  `tinyint`/`0/1`, string concatenation fails with `Conversion failed when converting the nvarchar value ... to data
  type tinyint`, `Invalid cast from 'Int64' to 'DateTime'`, wrong names/departments, etc. This is **not** a lookup/data
  bug.
  - Diagnose: `SELECT * FROM view`, compare `SQL_VARIANT_PROPERTY(CAST(col AS SQL_VARIANT),'BaseType')` with
    `sys.columns` of the view / true columns of table. (Wrap `SQL_VARIANT_PROPERTY` result in `CONVERT(NVARCHAR(50), ...)`
    before assigning/comparing to NVARCHAR — otherwise Msg 257.)
  - Permanent fix: recreate the view with an **explicit column list** (no `ct.*`), then `CREATE OR ALTER` dependent
    views. `sp_refreshview` is a quick band-aid but the bug returns at the next `ALTER TABLE`.
- Views used by Bravo **writable grids** must select `[timestamp]` (rowversion) from the base table at the end of the
  select. Without it, saving reports *"Dữ liệu đang cập nhật đã bị thay đổi bởi người dùng khác"* ("data has been
  changed by another user") and the save rolls back (table stays empty). Precedents: detail and header edit views
  select `ct.timestamp`.
- If a view with `timestamp` exists but header/detail saves still fail with the same message, suspect a **SQL
  trigger updating the parent row in the same transaction** (Bravo reads rowversion OUTPUT before the AFTER trigger
  modifies the row). Do not use server triggers to compose parent columns; compose client-side with standard
  evaluators. Remove/disable the trigger to confirm.

### `Msg 2705`: duplicate column in temp table
Symptom when saving an edit form:
`Column names in each table must be unique. Column name 'ProductId' in table '#_tbl_Ct_CtB30MyDoc_...' is specified more than once.`
- This is **not** a proc/view returning duplicate columns (SQL views forbid duplicate names). It means the column list
  sent by the client contains two definitions with the same name.
- Usual cause: `<TempColumns>` declares a column that **already exists in the base table/view** with a **different
  .NET type**. Bravo merges columns by name **and** type: `int` ↔ `System.Int32`, `bit` ↔ `System.Boolean`,
  `datetime` ↔ `System.DateTime`, `varchar/nvarchar` ↔ `System.String`, `decimal/numeric` ↔ `System.Decimal`.
  A `ProductId` declared `System.String` vs real `int` → both definitions survive → duplicate.
- Fix: remove the TempColumn for real columns (preferred). If a fallback is needed, set `<DataType>` to match the real
  SQL type exactly. View-only columns still need TempColumns with matching types.
- There can be a second duplicate source: merging columns into a templated datasource (`merge="Union"`) that the
  template already selects. Do not merge those again. Verify empirically: a column is provided only if it shows
  data on the grid (don't infer template content just from errors).

### Lookup editor inside grid vs `bindingMembers`
- `bindingMembers` maps lookup source columns to target columns: `<SourceColumn>TargetColumn</SourceColumn>`.
  In a grid column `<Editor>`, if the binding targets the lookup's `ValueMember` or `DisplayMember`, the engine
  **replaces the cell display with the target column's value** instead of resolving via lookup. If that target column
  is an empty temp column, the cell renders **blank** even though the FK id is valid. Asymmetric: only columns bound to
  ValueMember/DisplayMember are affected.
- Valid production use requires the target display column to be filled by SQL JOIN in the datasource `<Columns>`
  (`Dept.Name AS DeptName`); then `bindingMembers` only syncs on user edit.
- If no SQL-joined display column exists, **do not declare `bindingMembers`** on the grid editor. Scalar FK lookups use
  `BravoLookupBox` + `LookupKey` + `SelectKey`, no `lookupMode`, no `bindingMembers`.
- `lookupMode=2` = **ChecklistValueMember** (multi-select, CSV string in an `nvarchar` column). Never use it for a
  scalar `INT` FK.

### Custom tables edited through a DataEditor (DefEditor / multi-value)
A custom table in `<DataDb>` used by a Bravo editor should follow the standard edit-table shape:
- `Id` identity PK, `ParentId` (if multi-value/child), `RowId VARCHAR(24)` for node rows when applicable,
  `IsGroup`, `BranchCode` (if branch-scoped), audit columns, and **`[timestamp] ROWVERSION`**.
- Create a synonym in `<ConfigDb>` pointing to the table and register `B00ConfigSynonym`
  (`DBType='SYS'`, `ObjType='TABLE'`). Without the synonym, creating views/procs in `<ConfigDb>` may still succeed
  due to deferred name resolution, but runtime calls fail.
- `SelectDataMode=MultiValues;TemplateName=DefEditor;` is the simple multi-value editor pattern.
- All tables have `IsActive` soft-delete semantics; never hard-delete business rows.

## 4. Read-only/typed collections, computed display columns

- A TINYINT status computed in a view + `<Styles>` row coloring + group filter is a clean pattern for "calendar"
  lists: e.g. `1 = happening today`, `2 = within next 7 days`, `3 = past` computed with `GETDATE()` in SQL; hide the
  status column (`Width 0`, `Visible False`) and put a group filter `Ct.IsActive=1 AND Ct.StatusCol=1` on the left
  panel.
- For list screens reading a **table** via a template (instead of a view), new computed columns must be physical
  computed columns on the table (or real columns). Use non-persisted computed columns calling scalar UDFs in the same
  data DB for logic needing `GETDATE()`/subqueries; wrap each `ALTER TABLE … ADD … AS (dbo.ufn_...)` in its own
  `IF COL_LENGTH(...) IS NULL BEGIN TRY ... END TRY BEGIN CATCH ... END CATCH` block so one failure doesn't block
  other columns. Bravo never writes computed columns on insert/update.
- HTML/long text fields, images, etc. — follow vendor datasource docs for exact tags.

## 5. Generic-looking snippets (schematic — adapt to real XML in your DB)

```xml
<!-- Scalar lookup in a grid column -->
<Cols>
  <Col_DeptId>
    <Text>Department</Text>
    <Width>140</Width>
    <Style>TextAlign:LeftTop;Font:Segoe UI,8.25pt;</Style>
    <Editor>
      <ClassName>BravoLookupBox</ClassName>
      <LookupKey>Dept</LookupKey>
      <SelectKey>IsGroup=0</SelectKey>
    </Editor>
  </Col_DeptId>
</Cols>
```

```xml
<!-- FilterKey: parent substitution must use ISNULL(...) -->
<FilterKey>Ct.IsActive=1 AND Ct.DocDate &gt;= {=ISNULL(Parent.FromDate,'1900-01-01')}</FilterKey>
```

```xml
<!-- Temp column example -->
<TempColumns>
  <ProductCode><DataType>System.String</DataType></ProductCode>
  <_RowTotal><DataType>System.Decimal</DataType></_RowTotal>
</TempColumns>
```

(Always compare against existing working datasource XML in the target system; wrapper tags vary by Bravo version.)
