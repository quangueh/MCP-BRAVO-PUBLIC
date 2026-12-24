# 06 — Reporting, print preview and Word templates

Bravo's Reporter opens a Word template, runs a stored procedure, and merges tokens in the template with the result
(parameters + returned resultsets). This chapter collects verified behaviours and practical recipes.

## 1. Reporter architecture

- **Datasource of a print form** uses a different shape than a DataEditor datasource: a `<Command>` (render proc)
  wrapped with `<Tables><ParametersTable><DefaultValues>...</DefaultValues></ParametersTable></Tables>`.
  A wrong/missing command name makes the print form die/blank even if the template is fine.
- **Print form layout** uses the Reporter controls/settings (`PrintSettings`: PaperSize, Landscape, Margins,
  `zReportNumberSeparator`, etc.) — see vendor docs
  `reference/bravo10-docs-text/NB_TaiLieuKyThuatBravo10_Reporter.txt`.
- Multiple print templates for different document types on one screen: one **shared render proc** with the same token
  set + one **separate Reporter form per type** with a fixed `zDefaultReportTemplateName`; register a `TemplateKey`
  equal to the command key (≤ 24 chars) so the Word template uploads to the right slot. Trigger the right form with
  two Print evaluators that share the Print event but differ in `<Expr>`
  (`UPPER(ISNULL(DocCategory,''))='A'` / `'B'`).
- `B00ReportTemplate.TemplateKey` is `VARCHAR(24)` (same as CommandKey/LookupKey); count characters before naming.

## 2. Tokens in Word templates

Two token families are supported (verified from production templates):

| Token | Meaning |
|---|---|
| `{=@_ParamName}` | Output parameter / scalar value of the render proc (one value per report). |
| `{=TableN.Col}` | Column `Col` of resultset number N returned by the render proc. **A Word table row containing `TableN.Col` tokens repeats for every data row.** Removing the row in the data grid removes the row in the printout. |

Implications:
- For variable-length tables (list of records, conditions, terms), do **not** pre-tokenize fixed rows
  (`@_S01..@_S20`) and emit one row per item — a fixed Word table then prints empty/broken rows when the item is
  removed/shorter. Instead return a resultset and put **one data row** in the Word template with `TableN.Col` tokens.
- Declare the returned tables in the Reporter datasource `<Tables>...<Table1 /><Table2 /></Tables>`.
- Word splits text into multiple `<w:t>` runs; when searching/patching tokens in `.docx` XML you must **concatenate
  runs** within a paragraph before regex matching, otherwise tokens appear split and regex misses them.
- Footers work too: tokens in `word/footer*.xml` are processed (e.g. print time/user footer).

## 3. Render proc patterns

### Accepting client XML (print **unsaved** data / preview before saving)
Use `GETXMLDATA('<Alias>')` in the action evaluator's `zCtorArgs` to send the current client tables to the render proc,
so preview works even for `Id=-1` (new, unsaved document) and avoids creating junk records:

```xml
<zCtorArgs>AutoRun=True;Id={=Id};HeaderXml='{=GETXMLDATA('Ct0')}';DocXml='{=GETXMLDATA('Doc')}';CondXml='{=GETXMLDATA('Cond')}';</zCtorArgs>
```

`<Alias>` is the table alias in the datasource `<TableCollection>`. Production precedents use
`GETXMLDATA('Alias')` and `GETXMLDATA('Alias','Col1,Col2')` for parameters/report data.

In the proc:
- Declare extra parameters **at the end** with defaults:
  `@_HeaderXml NVARCHAR(MAX) = NULL, @_DocXml NVARCHAR(MAX) = NULL, @_CondXml NVARCHAR(MAX) = NULL`.
- Parse XML without depending on exact root/node names using `.nodes('/*/*')` + `n.value('@Col[1]','nvarchar(max)')` +
  `TRY_CONVERT` (safer than OPENXML; handles NULL/empty string). Build temp tables `#Hdr`, `#Doc`, `#Cond`.
  Preserve row order from XML `BuiltinOrder` (or order attributes) to match the grid.
- If the temp table has no rows, fall back to loading from DB by `@_Id`.
- Works for print previews of unsaved documents; no "save then print" required.

### Output parameters & footer
- Add output params like `@_PrintTime NVARCHAR(32)`, `@_PrintUser NVARCHAR(192)`; set `FORMAT(GETDATE(),'dd/MM/yyyy HH:mm')`
  and look up the user's full name by `@_nUserId` (`USER('Id')` passed from the print form).
- Add a footer sentence in every non-linked footer (`sec.footer`, `first_page_footer`, `even_page_footer`; skip
  `is_linked_to_previous=True`) via python-docx: `add_paragraph` + italic 8pt run, tokens `{=@_PrintTime}`/`{=@_PrintUser}`.

### Pre-computed content vs values entered later
If conditions/terms text is generated when the user picks a linked document, before they enter dates/amounts, the
generated text may contain placeholders (`……………`). Don't regenerate the whole grid (user may have edited rows).
Instead replace placeholders **at render time**:
```sql
UPDATE c SET Content = REPLACE(c.Content, N'Start date: ……', CONVERT(NVARCHAR(20), h.StartDate, 103))
FROM #Cond c CROSS JOIN #Hdr h;
```
Ensure header XML/fallback includes those fields.

### "Amount in words"
Bravo's `SpellNumber(amount,'VND',LangId,Round)` is a **client BravoExpression function**, not available in SQL.
If the rendered text needs words (e.g. in generated conditions or templates), implement a deterministic SQL scalar UDF
in your database/codebase (Vietnamese number-to-words rules: "mười lăm", "hai mươi mốt", "hai mươi tư", "lẻ", …),
use it both when loading conditions and when rendering placeholders. Remember `CREATE OR ALTER FUNCTION` must be
followed by `GO` and defined **before** procs that call it (functions are not deferred-name-resolved like tables).

## 4. Opening print / preview from a form button

- Default preview: call Reporter with `AutoRun=True;Id={=Id};` → opens Bravo preview window; user presses Print/F7.
- Direct print without preview: add `StartupCommandKey=QuickPrint;` and
  `<commandFormState>Minimized</commandFormState>` (pattern used in auto-print voucher buttons). This uses the
  Windows default printer; if default is "Microsoft Print to PDF" a Save dialog appears.
- Print button visibility: default `<Visible>False</Visible>`, enable via evaluator by document type/`Id>0`.
- Log shows `Result:FalseCondition` if the action evaluator `Expr` rejects — keep evaluator condition in sync with
  button visibility condition.

## 5. Templates for user guides / operations docs (DOCX)

If you generate a user manual in DOCX following an existing company template:

- Use python-docx + Word COM for TOC/page numbers/PDF export. Preserve fonts (Times New Roman 12, line spacing 1.4,
  justified), cover metadata table, TOC field `TOC \o "1-3" \h \z \u`, footer `Page | N`, letterhead images.
- **Letterhead from a sample PDF**: extract images as RGB with white background (not RGBA/SMask; Word flattens alpha
  to black). Full-page background images drawn behind text overwrite cover text in Word even with `behindDoc=1`.
  Correct approach: top strip inline in header (width 21 cm, `left_indent = -2.54cm`), bottom strip anchored in footer
  at `y = 28.45cm`, page number above it (`footer_distance = 2.1cm`).
- Anchor child order must be:
  `simplePos (with x,y)` → `positionH` → `positionV` → `extent` → `effectExtent` → `wrapNone` → `docPr` →
  `cNvGraphicFramePr` → `graphic`. Wrong order or missing simplePos x/y → Word refuses to open.
- Page setup A4; margins top 2.6 / bottom 3.4 / left-right 2.54 cm; header 0; footer 2.1 cm.
- Normal style TNR 12, line 1.4, justify, space_after 3pt; Heading 1 = 13 bold centered with page_break_before;
  Heading 2/3 = 12 bold keep_with_next. TOC styles: after one TOC update via COM, iterate paragraphs whose style
  name starts with "TOC"/"Mục lục" and set TNR 11 bold, then update TOC again.
- Tables: `Table Grid`, header row background `F2F2F2` bold centered, first column bold, `w:cantSplit` each row,
  `w:tblHeader` on header row; add a 6pt spacer paragraph after tables.
- Screenshots: inline centered, width ~15.8 cm, thin grey border (`a:ln w=9525` color `BFBFBF`), placed right after
  the "screen" heading and before the explanation table.
- PDF export via Word COM: `Fields.Update()`, `TablesOfContents.Update()` twice, `Repaginate()`,
  `ExportAsFixedFormat(path, 17)`.
- Keep technical identifiers out of user guides (command keys/table/proc names). A validator can assert chapter
  structure, footer text per page, letterhead on each page, screenshot count/quality, TOC page numbers.
- Do not embed multi-line script strings in PowerShell here-strings; write build scripts to `.py` files with the
  write tool and run them.
