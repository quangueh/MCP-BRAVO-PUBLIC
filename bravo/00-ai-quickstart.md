# 00 — AI quickstart: how to work with Bravo

## What Bravo is (one paragraph)

Bravo is a Windows/.NET business application platform (ERP) backed by **Microsoft SQL Server**. The client renders
screens from **XML layout definitions** stored in the database and binds them to data through **XML datasource
definitions**. Business logic is largely in SQL Server stored procedures, views and functions, plus client-side
"evaluators"/"validators" defined in datasource XML. Print/report output is produced by a **Reporter** engine that
merges a Word template with data returned by a stored procedure.

## The mental model

```
B00Command (CommandKey) ──► opens a form
   │
   ├── B00Layout rows (FormName, LayoutName, IsTemplate, LayoutData)
   │       └── Layout XML  → visual tree (panels, rows, cols, controls, grids, styles, toolstrip)
   │
   └── datasource row (LayoutName = '<DataSource>')
           └── DataSource XML → TableCollection / commands / FilterKey / evaluators / validators
                                     │
                                     └── SQL Server views / tables / stored procedures
```

- **Explorer** screen = list view (`BravoExplorerControl`, `Bravo.DataExplorer`).
- **Editor** screen = detail form (`panelEditor`, `BravoGridContainer` for child grids, `Bravo.DataEditor`).
- **Lookup dialog** = small list used by a lookup box (`BravoLookupBox` + `B00Lookup`).
- **Reporter** = print preview / Word-template report (`Bravo.Reporter`).
- **Dashboard** = widget/tab dashboard driven by a command + datasource.

## How the pieces connect to SQL Server

Bravo uses **two databases** (names vary by installation; the examples here use generic `<ConfigDb>` and `<DataDb>`):

| Role | Typical content |
|---|---|
| Configuration / system DB (`<ConfigDb>`) | standard `B00*` system tables, layouts, commands, lookups, metadata, **all views, procs, functions** (including custom objects) |
| Data DB (`<DataDb>`) | real master/transaction tables (`B20*`, `B30*`, …) and their data; many **synonyms** pointing back to objects in `<ConfigDb>`; the Bravo app connects here |

Important consequences are described in `01-platform-architecture.md` and `03-datasource-engine.md`.

## Non-negotiable rules

| # | Rule | Why |
|---|---|---|
| 1 | Do not query production SQL Server unless the user asks; work from offline JSON/XML snapshots or ask first. | Safety. Never run ad-hoc SQL on a live DB. |
| 2 | Never insert into `Id` identity/primary-key columns. | Msg 544 + identity skew. |
| 3 | Always add custom objects with a suffix; never overwrite standard Bravo objects unless unavoidable (then keep rollback). | Vendor upgrades + easier diffing. |
| 4 | Do not use `_` inside custom **table** names before the suffix. | Bravo write-path derives table name from view name by cutting `v` prefix and cutting at the first `_`. |
| 5 | XML layout/datasource files must be **UTF-8 without BOM**, well-formed, with trimmed leaf text nodes. | BOM causes "Data at root level is invalid"; whitespace in leaf nodes breaks type/lookup resolution. |
| 6 | SQL scripts: idempotent, short transactions, guarded `IF COL_LENGTH/OBJECT_ID/...`, end with verification `SELECT`. | Re-runnable deployments; avoids partial/failed states. |
| 7 | In `FilterKey`/`SelectKey`, no SQL functions like `ISNULL()` in the expression body, no raw `(SELECT ...)` subqueries, no bare `{=Col}` substitution. | BravoExpression parser limitations (see `03-datasource-engine.md`). |
| 8 | Grid-writable views must expose `[timestamp]` (rowversion). | Otherwise save fails with "data changed by another user". |
| 9 | Do not use SQL triggers to update parent rows inside Bravo's save transaction. | Timestamp mismatch → same concurrency error. |
| 10 | `BravoDataLabel` must not receive `<TextAlign>Left|Center|Right</TextAlign>`; use 9-direction values only, or omit. | Client exception / screen death. |

## First moves on a new task

0. **If you have a SQL connection to a real Bravo instance**, see `13-live-database-workflow.md`: configure
   `tools/db.config.local.json` and run the read-only snapshot scripts (`extract_schema.js`, `sync_all.js --no-data`,
   `extract_layouts.js`) to extract that site's schema, object definitions and layout XML before reasoning about it.
1. Identify the object types involved: form (`B00Command` + `B00Layout`), datasource, tables, views, procedures,
   lookups (`B00Lookup`), report templates (`B00ReportTemplate`), workflow (`B20DocProcess*`).
2. Inspect the offline knowledge dump (or exported XML definitions) before deciding anything. Check real column
   types and lengths; remember `B00Command.CommandKey`, `B00Lookup.LookupKey`, `B00ReportTemplate.TemplateKey`
   are `varchar(24)`.
3. Write a short plan with scope, objects, rollback and verification steps.
4. Make small, reviewable changes. Follow `11-delivery-playbook.md` for packaging and validation.

## Authoritative vs conceptual sources

- `bravo/*.md` here: distilled, field-verified behaviours (treat as authoritative unless your Bravo version differs;
  verify version-specific things against the actual schema/XML in front of you).
- `docs/`: conceptual design docs for a generator tool; useful for taxonomy and broad patterns, but some XML
  snippets are schematic, not production syntax. Do not copy them blindly.
- `reference/bravo10-docs-text/`: official vendor documentation in Vietnamese (property-by-property). Best source
  for exhaustive control/tag properties.
