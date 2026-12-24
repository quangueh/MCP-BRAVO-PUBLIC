# output/ — delivery package conventions & templates

This folder documents the standard **change package** format used to deliver Bravo work. It contains no
customer-specific packages — only conventions and generic templates.

## Folder layout

```
output/YYYY-MM-DD/YYYY-MM-DD_<TaskName>/
  README.md                    # objective, scope, status, run order, verify, rollback
  01_<step>.sql                # SQL scripts run in order
  02_<step>.sql
  <Form>_Layout1.xml           # layout XML (UTF-8 NO BOM)
  <Form>__DataSource_.xml      # datasource XML (UTF-8 NO BOM)
  rollback/                    # original definitions / previous XML + instructions
  _source/                     # reference snapshots/dumps only (not executed)
  tools/                       # optional build/validate scripts
  preview/                     # optional screenshots/mockups
```

Rules:
- XML filenames must be `<Form>_Layout1.xml`, `<Form>_Layout.xml`, or `<Form>__DataSource_.xml` (no numeric prefix),
  because importers derive `FormName` from the name before `_Layout*`/`__DataSource_`.
- SQL scripts numbered in run order; each script states target DB, idempotency, run order, verification.
- Rollback contains original full definitions of changed DB objects and previous XML files. Do not generate raw SQL
  inserting compressed XML blobs into layout tables unless explicitly approved.
- Keep one task per package. State status (`planned` / `SQL applied` / `verified` / `rolled back`).
- Never include real credentials, connection strings, or row dumps with personal data.

## Templates

- `_templates/README_TEMPLATE.md` — starting point for a package README.
- `../patterns/sql/` — idempotent SQL script templates.
- `../patterns/xml/` — layout/datasource skeleton examples.
- `../patterns/python/validate_bravo_xml.py` — XML validator to run before delivery.

## README checklist

1. Objective / reason.
2. Scope: DB(s), objects (proc/view/table/column/layout/command/…), whether data is modified.
3. Current status.
4. SQL run order + layout import instructions.
5. Verification steps/queries.
6. Rollback steps/files.
7. Known limitations / test notes.
