# Patterns — generic, sanitized templates

Use these as starting points. They are intentionally generic (`MyDoc`, `EXT` suffix, `<ConfigDb>`/`<DataDb>`
placeholders). Always compare with real XML/SQL in the target Bravo database before applying.

## Folders

| Folder | Contents |
|---|---|
| `sql/` | Idempotent SQL Server template scripts: views with `[timestamp]`, synonyms/registration, DB-agnostic `ALTER TABLE ADD`, procedures, doc-number wrapper, sequence/`B00FileList`, table creation, cross-DB `DROP` verification |
| `xml/` | Minimal layout/datasource skeletons showing structure and safe patterns (not a full production layout) |
| `python/` | `validate_bravo_xml.py` — validates delivered layout/datasource XML files (BOM, well-formedness, leaf whitespace, Styles before Cols, TextAlign enums, evaluator references, datasource tree) |

## Conventions used in templates

- Custom object suffix: `_EXT` (replace with your organisation suffix). **Tables/views tied by write-path** use the
  suffix without underscore attached to the table name: `B20MyTableEXT` → view `vB20MyTableEXT`.
- Placeholders: `<ConfigDb>`, `<DataDb>`, `<SQL_SERVER_HOST>`, `<SQL_USER>`, `<SQL_PASSWORD>`.
- Statement separator `GO` only works in SSMS/sqlcmd; remove/adapt for programmatic execution.

## Validating XML before import

```bash
python patterns/python/validate_bravo_xml.py path/to/package_dir
```

The validator checks:
- no UTF-8 BOM; parses as XML after stripping comments
- leaf text nodes have no leading/trailing whitespace (heuristic; exceptions for Text/Expr/Caption are reported as
  warnings or skipped where configured)
- `<Styles>` before `<Cols>` when both exist
- `TextAlign` value compatibility (input controls: Left/Center/Right; labels: 9 directions; `BravoDataLabel`: no
  `TextAlign` with Left/Center/Right; grid column styles: 9 directions)
- `<Eval_X />` references have definitions in the paired datasource (best effort)
- reports warnings for suspicious patterns (empty `Row_1`, short `Row_1` height, duplicated column names)

Extend it with task-specific assertions as needed.
