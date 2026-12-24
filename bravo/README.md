# Bravo platform — working knowledge base

This folder is a compact, field-tested knowledge base about **Bravo ERP** for developers and AI agents.
It was distilled from real Bravo implementations: XML layouts/datasources, SQL Server stored procedures/views,
deployment packages, and troubleshooting sessions.

Everything here is **generic Bravo platform knowledge**. It contains no customer data, no production
connection strings, no real schema dumps, and no customer-specific business logic.

## Reading order for an AI agent

1. [`00-ai-quickstart.md`](00-ai-quickstart.md) — mental model, golden rules, checklist before touching anything.
2. [`01-platform-architecture.md`](01-platform-architecture.md) — runtime architecture, the two-database pattern, naming.
3. [`02-layout-engine.md`](02-layout-engine.md) — layout XML, controls, rows/cols, styles, grid bands, gotchas.
4. [`03-datasource-engine.md`](03-datasource-engine.md) — datasource XML, table collections, filters, write-path, views.
5. [`04-events-evaluators-validators-commands.md`](04-events-evaluators-validators-commands.md) — evaluators, validators, client/server commands.
6. [`05-approval-workflow.md`](05-approval-workflow.md) — approval/process configuration and formula-builder notes.
7. [`06-reporting-print.md`](06-reporting-print.md) — Reporter, Word templates, XML data, print preview.
8. [`07-sql-server-patterns.md`](07-sql-server-patterns.md) — SQL Server scripting rules that repeatedly mattered.
9. [`08-system-tables-cheatsheet.md`](08-system-tables-cheatsheet.md) — important standard `B00*/B20*/B30*` tables and columns.
10. [`09-ui-recipes.md`](09-ui-recipes.md) — safe UI/layout recipes (cards, labels, colors, checkboxes).
11. [`10-errors-troubleshooting.md`](10-errors-troubleshooting.md) — symptom → cause → fix catalog.
12. [`11-delivery-playbook.md`](11-delivery-playbook.md) — how to package, validate and hand over a change safely.
13. [`12-glossary.md`](12-glossary.md) — terms and abbreviations.
14. [`13-live-database-workflow.md`](13-live-database-workflow.md) — how an AI with a read-only SQL connection scans and understands a specific Bravo database using `tools/` + this knowledge base.

Also in this repository:

- `../docs/` — conceptual design documentation for a Bravo layout generator (BLG): layout/datasource XML taxonomy,
  metadata, relation handling, SQL generation, UI/UX guidelines. Useful as a broad reference; field-verified
  behaviour is documented in `bravo/`.
- `../reference/bravo10-docs-text/` — plain-text extracts of the official "Bravo 10 Technical Documentation"
  (Editor, Datasource, Explorer, Reporter, Dashboard, AttachFile, Diagram, DLL Editor). Very detailed property
  references; use them when you need the full property list of a control or tag.
- `../reference/bravo10-technical-pdf/` — the original PDF versions of the same Bravo 10 technical documentation.
- `../reference/themes/` — sample `.bravotheme` files and palette notes.
- `../patterns/` — reusable, sanitized templates (SQL, XML, Python validator).
- `../output/` — conventions and templates for a safe delivery package.
- `../tools/` — sanitized helper scripts (schema/layout extraction, layout import) driven by a local config file.

## Ground rules (apply to every task)

1. **Never leak real credentials or data.** Connection details live only in a local, git-ignored config file.
2. **Prefer read-only inspection.** Take an offline snapshot of schema/definitions first; do not run arbitrary SQL.
3. **Never insert explicit values into `Id` identity columns.** Let SQL Server generate them; use `RowId`/business keys.
4. **Never modify standard Bravo objects when a custom clone is possible.** Use an organisation suffix (e.g. `_EXT`)
   on custom procs/views/commands/functions; custom table names must not contain an underscore before the suffix
   (see `03-datasource-engine.md`).
5. **Never let long transactions lock tables.** Commit per statement or small group.
6. **Deliver XML layout/datasource as UTF-8 without BOM**; SQL files with non-ASCII text as UTF-8 with BOM.
7. **Validate every XML package** before import (BOM, well-formedness, styles order, valid TextAlign values,
   every evaluator reference defined, leaf text trimmed).
8. **Layout/datasource XML is imported by the user through Bravo UI** in many organisations — deliver files, not
   SQL statements that write raw XML blobs into layout tables, unless your team explicitly allows it.
