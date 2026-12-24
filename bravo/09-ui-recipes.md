# 09 — UI / layout recipes

Practical, low-risk recipes for making Bravo screens look modern and behave predictably.

## 1. Hero-card form header (reusable)

Layout idea for a single-document edit form:
1. `BravoPanel` background `248,250,252` (light card) containing:
   - accent bar: `BravoLabel` height ~4px with accent `BackColor` (e.g. `37,99,235`),
   - title: `BravoLabel`/`BravoDataLabel` 13pt bold,
   - subtitle: italic grey `BravoLabel` (one line description),
   - KPI chip row: several `BravoDataLabel` with `<Format>` (e.g. `N0`, `dd/MM/yyyy`), `<nFontScale>`,
     `<fontStyle>`; do not set `TextAlign`.
2. Action buttons row with `BravoLinkCommand` inside the same panel.
3. Below: `panelEditor` with fields in label-row + input-row pairs.
4. Below: grid.

This pattern is safe, uses only well-supported controls, and avoids `TextAlign` enum pitfalls.

## 2. Form field layout

- **Preferred**: label on its own row (height ~18), input on the next row (height ~27), both same `ColumnSpan`.
  This removes the engine's auto ordinal prefix and prevents label clipping.
- If you must have label and input on same row: label column should be `AutoSize`, input column `Percent` — avoid
  fixed narrow `Absolute` label columns.
- Keep XML document order as label/input pairs interleaved (required for validation error captions — see
  `02-layout-engine.md` §2.5).
- Use `BravoExpandingPanel` for optional/advanced sections; give it a full-width row so expanding doesn't get covered.
  Set `bExpanded=True` when the section should be open by default.

## 3. Buttons & commands

- In-form action button:
  ```xml
  <btnDoThing>
    <Assembly>Bravo.DataEditor</Assembly>
    <ClassName>BravoLinkCommand</ClassName>
    <Text>Do thing</Text>
    <Visible>False</Visible> <!-- default hidden, evaluator shows it -->
    <Execute><Eval_DoThing /></Execute>
  </btnDoThing>
  ```
  Define `Eval_DoThing` in the datasource (client evaluator or `BravoCommandKey`/`BravoServerConstraint`). Put the
  same guard condition in the action evaluator `Expr` as in the visibility evaluator.
- Visibility evaluator must be invoked in `ServerLoaded`, `RowAdded`, `ColumnChanged` of source/condition columns.
- Do not try to hide/show individual toolstrip items by control name; use in-form button instead.
- `BravoLinkCommand` can also execute `BravoCommandKey` with `CommandKey=CloseWindow` (close button).

## 4. Checkboxes

- Always:
  ```xml
  <Editor>
    <ClassName>BravoCheckBox</ClassName>
    <ThreeState>False</ThreeState>
  </Editor>
  <Style>DataType:System.Boolean;</Style>
  ```
  for both grid columns and panel checkboxes.
- `BravoOptionControl` sometimes fails to render; for a 3-way exclusive choice use three checkboxes bound to boolean
  temp columns + 2-way sync evaluators (see `04-events-evaluators-validators-commands.md` §1 "Syncing checkboxes").
  Keep only one checked: sync evaluator sets `_OptA/_OptB/_OptC` from a single string column; set evaluators update the
  string column when a box is ticked.

## 5. Color / state styling

- Row/column style in explorer or grid: `<Styles>` (before `<Cols>`) with `<Style_X><Name>*</Name><Expr>IIF(...)</Expr>`
  or per-column `<Name>ColName</Name>`.
- Control color state: evaluator `<Controls><Name>ctrl1,ctrl2</Name><BackColor>IIF(cond,'r,g,b','r,g,b')</BackColor>`
  (or `<Style>` with IIF), invoked in `RowAdded`/`ServerLoaded`/`ColumnChanged`.
- Outer frame color: wrap control in `BravoPanel` with `BackColor`; child control `Margin` 2px reveals border.
- Avoid `FlatBorderColor`; stick to `BackColor`.
- Don't make rows "grey" just because they're historical; grey out only truly inactive rows, keep actionable rows
  full contrast. Use subtle background tints for "active/upcoming" status.
- `ApprovalStatus` coloring: `'4'` green, `'0'` red, `'5'` grey; leave `'1'/'2'/'3'` normal. Compare as string.

## 6. Grid polish checklist

- Explicit `Font` in column styles: data `Segoe UI,8.25pt`, header `Segoe UI,8.25pt,style=Bold`.
- `TextAlign:RightTop;Format:N0;` inside `<Style>` for numeric columns.
- Header heights from Item `<Row_0><Height>`; data row height `Row_1` >= 22 or omit.
- Do not remove `<Row_1>` cell definition in a column; it's the data cell.
- Hide technical helper columns with `<Width>0</Width><Visible>False</Visible>`.
- Group filter panels/navigator: use `FilterKey` on `GroupTable`/binding collection consistent with badge counts.
- Reset user column personalization (`B00LayoutDataEdit`) when changing column order matters.

## 7. Explorer screen

- `BravoExplorerControl` with direct `<Cols>` (single grid). For multiple grids use `<Items>` + `<Item_x>` with
  `childPosition=Bottom` for child grids.
- Datasource ideally **one root table** so `New/F2` commands stay enabled; multiple root tables caused New/F2 to be
  disabled in tests. If you need tabs/status groups, use one grid + navigator `GroupFilter` (with `GroupTable`) rather
  than `BravoTabControl` inside `panelExplorer` (tab control does not load explorer data in tested layouts).
- Delete command validator on explorer may reference columns `DocDateTmp` (a copy of document date),
  `RowId_DocProcess`, `ApprovalStatus`; make sure the explorer datasource/view exposes them:
  `<Columns>Ct.*, Ct.DocDate AS DocDateTmp</Columns>` and the list view selects `RowId_DocProcess`, `ApprovalStatus`.
  Missing column → `Could not validate command 'Delete' ... Column 'DocDateTmp' does not exist in table 'Ct'`.
- If the screen template/datasource inherited from a standard explorer template, remove `TemplateName=...` from the
  `B00Command.CtorArgs` once layout/datasource are self-contained; otherwise the template injects its own navigator and
  `Ct` table (symptom: unexpected tree "My documents/Documents in year/Month 1..12" even though layout has no navigator).
- If `RootValue=`/`ExcludedCommand=MoveGroup` remain in CtorArgs, Bravo runs tree-group mode and queries `IsGroup`;
  list views should include `CAST(0 AS BIT) AS IsGroup, CAST(-1 AS INT) AS ParentId` to avoid `Invalid column name 'IsGroup'`.
- If `New/F2` is disabled, check for multiple root tables; fallback is a dedicated `StartupCommandKey=New` command
  (DataEditor `CtorArgs='TemplateName=...;StartupCommandKey=New;'`) wired to toolbar or a `BravoLinkCommand`.

## 8. Navigator (tree/filter panel)

- Dynamic navigator item type `Binding` uses a read-only collection at the **end of `<TableCollection>`** (sibling of
  `ParentTable`/`GroupTable`), not inside `ChildCollection`.
- Item config: `RootValue=-1`, `ValueMember=Id`, `ParentValueMember=ParentId`, `DisplayMember=Name`.
- `navigator` element is a sibling after `</panelExplorer>` (not inside it).
- Root normalization in node view: `IIF(ISNULL(ParentId,0) <= 0, -1, ParentId) AS ParentId`.
- Unique column aliases for the collection (`Id AS DeptNodeId`) when referenced in substitutions.
- `CountMember` count column must match grid filter semantics.
- Bypass root node selection: filter `('<literal>'='-1' OR dbo.ufn_...=1)`.
- UDF parameters: SQL Server requires all args even if function declares defaults; pass `BRANCH()` etc. explicitly.
- Navigator root vs `GroupFilter`: list screens with statuses can use `GroupTable` (with a filter per group) or a
  binding tree view; test counts.

## 9. Layout naming & display

- Form name = file name prefix before `_Layout1`/`__DataSource_`. Avoid numeric prefixes in XML filenames.
- Some installations load `LayoutName=Layout` instead of `Layout1`; verify which layout row is active before spending
  time editing the wrong one (set both if unsure).
- After updating datasource/layout XML, exit Bravo completely (layout cache is per process); closing one form may not
  reload.
- If a layout references a view column not deployed yet, client errors immediately (`Invalid column name`) when opening
  the grid. Only reference columns confirmed present; for optional new columns deploy SQL first, then XML.

## 10. Adding an app theme

`.bravotheme` files are XML theme palettes (General/Sidebar/Widget/etc. colors, fonts). No database needed to install
(UI theme import). Keep consistent contrast: neutral workspace background, darker sidebar, one accent family, chart
palette with distinguishable series colors. Avoid pure black/white extremes for long sessions. Include sample themes
under `reference/themes/` as starting points.
