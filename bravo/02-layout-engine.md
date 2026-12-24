# 02 — Layout engine (layout XML)

Layout XML is stored zipped in `B00LayoutData.LayoutData` and referenced by `B00Layout(FormName, LayoutName, IsTemplate)`.
The XML is a WinForms-like tree consumed by Bravo's layout engine. This chapter documents the behaviour that is
easy to get wrong.

> For the exhaustive list of control types/properties, read the official docs in
> `reference/bravo10-docs-text/NB_TaiLieuKyThuatBravo10_Editor.txt` and `..._Explorer.txt`.

## 1. Document shape

- Root `<root>` with assemblies/namespaces; controls are nested under containers (`BravoPanel`, `BravoExpandingPanel`,
  `BravoTabControl`, etc.).
- **Editor** screens usually have `panelEditor` (form fields), `panelCommand` (buttons/toolbar), grid containers
  (`BravoGridContainer`), optional `navigator`, `toolStrip1`, `menuStrip1`, `contextMenu1`, plus layout-level
  settings: `showCommandButtons`, `bFullScreenMode`, `zDefaultCommandButton`, `TextFormat`, etc.
- **Explorer** screens: `<Assembly>Bravo.DataExplorer</Assembly><ClassName>BravoExplorerControl</ClassName>` with
  `<Rows>`/`<Cols>` **directly under the control** for a single-grid explorer. Do **not** wrap a single grid in
  `<Items><Item_x>` (that is for multi-grid explorers) — doing so shows an empty area of grid and squeezes the real
  grid to one row at the bottom. Conversely, `BravoGridContainer` only exists in `Bravo.DataEditor`; using it in a
  `Bravo.DataExplorer` screen throws `Could not load type 'Bravo.DataExplorer.BravoGridContainer'`.
- `navigator` is a **sibling** of `panelExplorer` (after `</panelExplorer>`), not a child of it.

## 2. Row/column layout system

### 2.1 Rows inside a container
- `<Rows>` defines row definitions; children of `<Rows>` are `<Row_0>`, `<Row_1>`, … (or `<Row />` in simple lists).
- `<Row_N>` in `<Rows>` sizes the row with **absolute index N** in the container flow (the suffix is the index).
  A row without a definition auto-sizes to its content. Percent rows share the remaining height after auto-sized rows.
- `<Row />` (empty) means "flow to next row"; the first control of a page falls in row 0.
- `<Row>N</Row>` inside a control assigns that control explicitly to row N. **Prefer explicit `<Row>N</Row>`** on
  every control when restructuring — relying on implicit flow is a common source of "huge white space" bugs.
- Classic bug: assigning a large percentage to the wrong row index makes a small hint label take 60% of the height
  and squeezes the main grid. Check indices carefully.
- When patching header controls by string replacement, watch element order: some controls (labels) put `<ClassName>`
  before `<Row/>`; and avoid duplicate `<Row/>`/`<AutoSize>` injected twice. Count critical tags after patching.
- Expanding panels (`BravoExpandingPanel`, notification/esign panels) must get their own full-width row; if placed
  in the same row as another panel whose `ColumnSpan` covers it, the expanded panel is hidden underneath.

### 2.2 Columns
- `<Cols>` defines columns (`<Column>` / `<Col_0>` style depending on template); controls use `<Column>` (0-based)
  and `<ColumnSpan>`.
- Panel can be split into side-by-side columns at root (`<Cols>` Percent 60/40, one panel `Column 0`, other `Column 1`,
  both `Dock=Fill`) — legacy production example pattern.
- For two-column label/input forms, do **not** lock the label column with a narrow `Absolute` width: Bravo prefixes
  labels with ordinal markers (see 2.5) and long captions get clipped/covered by the input. Prefer `AutoSize` label +
  `Percent` input, or the "label row above input row" layout (recommended).

### 2.3 Grid column bands (`BravoGridContainer`)
Columns of an editable grid declare:
- `<Row_0>` = header cell, `<Row_1>` = data cell (Bravo Editor auto-generates `<Row_1><Style>UserData:Col;</Style></Row_1>`).
- Header height and data-row height come from the **Item's** `<Rows>` (not the column's):
  `<Row_0><Height>23</Height></Row_0>` = header height; `<Row_1><Height>23</Height></Row_1>` = data row height.
- **Do not set `Row_1` height too small (18–20)**: cells with an editor (`BravoLookupBox`, etc.) clip their text.
  Either omit `<Row_1>` from `<Rows>` (let Bravo compute) or keep `Row_1` ≥ 22. Keeping `<Row_1>` inside the column's
  own cell definition is normal; don't delete it to "reduce extra rows" — it is the data cell, not an extra row.
- "Raw/thick" grid text is usually a column whose `<Style>` omits `Font`; set `TextAlign:...;Font:Segoe UI,8.25pt;`
  on the column and `Segoe UI,8.25pt,style=Bold` on the header.
- Editable grid: keep only `<Row_0><Height>…</Height></Row_0>` at Item level unless you intentionally style both
  bands identically (see above).

### 2.4 Styles
- `<Styles>` **must appear BEFORE `<Cols>`** in both the main grid and any `Item_*` (explorer/list grids). If placed
  after `</Cols>`, styles are silently ignored or produce `Column 'Style_X' does not belong to table`.
- Named style syntax:
  ```xml
  <Styles>
    <Style_X>
      <Name>*</Name>
      <Expr>IIF(<cond>, 'ForeColor:140,140,140;BackColor:255,244,214;Font:Segoe UI,8.25pt,style=Bold;', '')</Expr>
    </Style_X>
  </Styles>
  ```
  `<Name>*</Name>` applies to the whole row; a column-specific style (`<Name>Col</Name>`) overrides row style for that
  column (e.g. keep a column's dark text while the row has a background tint). Returning `''` applies nothing.
- Dates in style expressions: use string date comparisons safely, and remember end-date midnight:
  `DATEADD(dd, 1, GETDATE(EndDate)) >= GETDATE()` so the last day is still highlighted. `GETDATE(Col)`, `DATEADD`,
  `ISNULL`, `IIF`, `EMPTY` work in style expressions.
- Do not grey out rows that are actionable ("pending approval") — only use background tint for meaningful state
  (currently active / upcoming) and leave normal rows default. Excessive grey makes the grid look disabled.
- `ApprovalStatus` is a **string** (`varchar(16)`): `'4'` = fully approved, `'5'` = cancelled (also `IsCancelled`),
  `'0'` = not approved/no approval, `'1'/'2'/'3'` = in transit/returned (mixed meaning; keep default styling).
  Compare as strings (`ApprovalStatus='4'`) to avoid conversion errors on empty strings.
- Column order can be overridden per user by `B00LayoutDataEdit`; advise users to reset personal column customization
  when a new column order must be visible. Styles still apply because they bind by column name.
- `<Format>` for a grid/explorer column belongs inside `<Style>` (`TextAlign:RightTop;Format:N0;`). A standalone
  `<Format>` tag is reliable for `BravoDataLabel` (KPI value) rather than grid columns.

### 2.5 Labels, captions and numbering
- The engine auto-numbers fields (`1:`, `2:`, … / `a:`, `b:`) **only when the label is on the same row as its input**.
  There is no tag to turn this off. If number prefixes clip labels, switch to "label row above input row" layout:
  each field gets a row for the label (height ~18) and a row for the input (height ~27), both with the same
  `ColumnSpan`; drop narrow absolute label columns.
- Grid item captions (`<Items><Item_x><Text>`) are also auto-numbered (`1.`, `2.`), so don't write "A."/"B." yourself.
- **Validation error captions** are chosen from the **label appearing immediately before the input in XML document
  order**, not by visual row/column. If you group labels (`lblA, lblB, lblC, txtA, txtB, txtC`), inputs get the wrong
  caption or technical column names (`EndDate`). Always keep document order as **label/input pairs interleaved**:
  `lblA, txtA, lblB, txtB, ...`. Visual placement is controlled by `Row`/`Column`, so interleaving does not change UI.
- For conditional "not null" validation, use the pattern
  `<NotNull_X><SourceColumn>Col</SourceColumn><Expr>condition</Expr></NotNull_X>`;
  to clear a date use `<Value>NULL</Value>` plus `<Expr>`.
- Label hint style: `BravoLabel` with `<Style>ForeColor:100,116,139;Font:,8.25pt,style=Italic;</Style>` in flow
  (can be inserted just before a grid container).

### 2.6 TextAlign — different enums per control family (very important)
| Control family | Property | Accepted values |
|---|---|---|
| Input controls: `BravoTextBox`, `BravoDateInputBox`, `BravoNumericInputBox`, `BravoQuantityInputBox`, `BravoLookupBox`, `BravoKeyInputBox`, `BravoOptionControl`, … | `HorizontalAlignment` via `<TextAlign>` | Only `Left`, `Center`, `Right` |
| Labels: `BravoLabel`, `BravoAutoLabel` | `ContentAlignment` via `<TextAlign>` | Only 9 directions: `TopLeft`, `TopCenter`, `TopRight`, `MiddleLeft`, `MiddleCenter`, `MiddleRight`, `BottomLeft`, `BottomCenter`, `BottomRight` (or set `TextAlign:MiddleLeft;` inside `<Style>`) |
| **`BravoDataLabel`** | `ContentAlignment` | **Never set `<TextAlign>Left/Center/Right</TextAlign>`** → client crashes with `Error occurs while writing value ('Left') for property 'TextAlign' of object 'Bravo.UI.BravoDataLabel...Requested value 'Left' was not found.` Default is already left-middle; omit `TextAlign`. For right alignment use `<AutoSize>True</AutoSize>` + `<Anchor>Right</Anchor>`. |
| Grid columns | `<Style>TextAlign:LeftTop|RightTop|CenterTop|...` | 9-direction values inside `<Style>` only |
| Input controls with `<Style>TextAlign:RightTop;</Style>` | — | Invalid for input controls (`Requested value 'RightTop' was not found`); use the `<TextAlign>` tag with Left/Center/Right on the control itself |

## 3. Controls and common properties (quick rules)

- `BravoDataLabel`: read-only value display; supports `<Format>`, `<nFontScale>`, `<fontStyle>`. Bold/large label:
  `<nFontScale>1.35</nFontScale>` + `<fontStyle>Bold</fontStyle>` + `<Dock>Fill</Dock>`. Do not set TextAlign.
- `BravoLabel`: static caption; 9-direction alignment only.
- `BravoTextBox` / `BravoDateInputBox` / `BravoNumericInputBox` / `BravoQuantityInputBox`: input controls.
- `BravoLookupBox`: lookup editor for FK columns. Scalar hidden-id lookup in a grid uses
  `<ClassName>BravoLookupBox</ClassName><LookupKey>...</LookupKey><SelectKey>IsGroup=0</SelectKey>` + style
  `TextAlign:LeftTop;` — **do not** declare `lookupMode` and **do not** declare `bindingMembers` unless the target
  display column is filled by SQL join in the datasource (see `03-datasource-engine.md`).
- `BravoCheckBox`: 3-state by default when the bound `BIT` column is nullable or lacks data type metadata.
  Always declare `<Editor><ClassName>BravoCheckBox</ClassName><ThreeState>False</ThreeState></Editor>` and
  `<Style>DataType:System.Boolean;</Style>` (grid column and panel checkbox). Otherwise unchecking shows a dash.
- `BravoOptionControl` may fail to render in some layouts even with XML identical to a working form. Reliable
  fallback for "choose exactly one of 3" is three `BravoCheckBox` controls bound to three boolean temp columns,
  synchronized both ways by evaluators (see `09-ui-recipes.md`).
- `BravoLinkCommand`: button inside a form (put inside `BravoPanel`); `Assembly=Bravo.DataEditor`.
  Use `<Execute><Eval_X /></Execute>` where `Eval_X` is an evaluator defined in datasource. Hide/show buttons with
  evaluator `<Controls><Name>btnName</Name><Visible>expr</Visible></Controls>`. Hiding toolstrip items via evaluator
  `<Name>` has no reliable precedent — prefer in-form `BravoLinkCommand` + remove old toolstrip button.
- `BravoCommandKey`: evaluator command that executes a Bravo command (e.g. `BravoCommandKey` with `CommandKey` child,
  or print action). Typical for invoking Reporter.
- `BravoPanel` / `BravoExpandingPanel`: container; `BackColor` RGB works; nested controls use `Margin` to reveal the
  panel background as a border. `BravoExpandingPanel` has `bExpanded` (default can be set true).
- `toolStrip1` / `menuStrip1` / `contextMenu1`: copy a **complete standard set** of buttons from a production form
  when creating a custom screen (New split, Open, Save, Refresh, Viewer, Print, ApprovalVouchers, SelectLayout, …);
  never ship a minimal toolstrip if you started from a standard screen — users lose standard actions. When the
  datasource/layout is self-contained, remove `TemplateName=<template>` from command `CtorArgs`; a lingering template
  injects its own navigator/table `Ct` and conflicts with your layout.
- `showCommandButtons`: `Default` | `Custom` | `Off` (hides the default Save-button bar at bottom).
- For a print-only screen: toolstrip only `CloseWindow`, `SelectLayout`, `ProgramInfo`; custom `menuStrip1` without
  `Save`; `showCommandButtons=Off`; add a `BravoNullValidator` with `zValidateExpr=0=1` to block saving; the Close
  button can be a `BravoLinkCommand` executing evaluator `BravoCommandKey`/`CloseWindow`.
- `ReadOnly=True` columns do **not** accept values pushed by `BravoServerConstraint`: the evaluator runs and returns
  a value but the column stays unchanged (silent). To make a field read-only visually, use grey style/background
  and `TextAlign:Center` instead of `<ReadOnly>True</ReadOnly>`.

## 4. XML hygiene checklist

- File encoding: **UTF-8 without BOM** (`encoding='utf-8'` in Python, never `utf-8-sig`). BOM in the stored XML makes
  Bravo report `Data at the root level is invalid. Line 1, position 1.` when opening the screen.
- Every **leaf scalar text node** must be trimmed of leading/trailing whitespace: `<ClassName>`, `<LookupKey>`,
  `<CommandKey>`, `<DataMember>`, `<Command>`, parameter tags, `bindingMembers` values, etc. Engine often uses the
  raw whitespace (`BravoCommandKey` split after `Bravo.LayoutEngine.`, lookup `DmCt` wrapped with newlines).
  Compact production XML is usually one line. Only preserve spaces intentionally inside captions/expressions.
- Production layouts sometimes contain commented-out tags like `<!--<tag>...</tag-->`. Validation scripts must strip
  XML comments before checking tags.
- Every `<Eval_X />` referenced in a layout/datasource event must have its definition in the matching datasource
  `<Evaluators>` block. Removing a definition while a `ColumnChanged` still references it causes
  "evaluator not defined" errors.
- Evaluator names longer than ~64 characters may be truncated by the engine (`<Name>` of evaluator/control);
  keep evaluator names short and split into several evaluators if needed.
- When patching XML with string replacement, verify counts of `<Row>`, `<Row />`, `<AutoSize>`, `<Style>`,
  `<Styles>` etc. and run an XML validator.

## 5. Layout file naming for import

`import_layouts.js` (and similar tools) derive FormName/LayoutName from file names:
- `<Form>_Layout1.xml` → `FormName=<Form>`, `LayoutName=Layout1`, `IsTemplate=0`
- `<Form>_Layout.xml` → `LayoutName=Layout`
- `<Form>__DataSource_.xml` → `LayoutName=<DataSource>`, `IsTemplate=3`

Do **not** prefix delivery XML files with numeric order (`05_Form_Layout1.xml`) — that creates a row named
`05_Form`. Put backups/rollback files in a subfolder (`rollback/`) because importers scan all `*_Layout*.xml` /
`*__DataSource_.xml` in the folder (skipping files starting with `_`). Also note the database may load
`LayoutName=Layout` rather than `Layout1`; deliver/import whichever name is actually active (check request logs or
export existing rows; if unsure, provide both).

## 6. Styling recipes (see also 09-ui-recipes.md)

- Hero card header: `BravoPanel` background `248,250,252`, 4px accent bar (`BravoLabel` with accent `BackColor`),
  title 13pt bold (`BravoLabel` or `BravoDataLabel`), italic grey subtitle, KPI row of `BravoDataLabel` with
  `<Format>`, action buttons row (`BravoLinkCommand`).
- "Selected" state color for a **control** (button/panel) cannot be static layout: use a datasource evaluator:
  ```xml
  <Eval_X>
    <DataMember>SomeCol</DataMember>
    <Controls>
      <Name>btnA,lblB</Name>
      <BackColor>IIF(condition,'R,G,B','R,G,B')</BackColor>
    </Controls>
  </Eval_X>
  ```
  Call the evaluator from `RowAdded`, `ServerLoaded`, `ColumnChanged/<Col>`. `<Name>` accepts comma-separated
  control names matching element names in layout. Precedents use `<BackColor>` / `<Style>` with IIF returning a color
  name or RGB string. For an outer frame color, wrap the control in a `BravoPanel` with its `BackColor` (child margin
  2px reveals the border). Avoid `FlatBorderColor` for this.
- Grids: apply header style `Segoe UI,8.25pt,style=Bold`; data style `Segoe UI,8.25pt;` plus `TextAlign`/`Format`.
