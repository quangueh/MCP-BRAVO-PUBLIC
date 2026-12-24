# 13 — Working with a live Bravo database (AI bootstrap guide)

If another AI agent is given **read access** to a Bravo SQL Server instance, this repository's knowledge + tools are
enough for it to scan and understand that specific Bravo installation — provided it follows the workflow below.

> **Short answer:** yes, but the repository does not contain the customer's business objects/data (intentionally).
> The agent must extract them from the target instance using the scripts in `../tools/`, then read the generated
> snapshot together with the chapters in `bravo/`.

## 1. What access the agent needs

A **read-only SQL login** is sufficient. Ask the database owner to provide:

- Host + port, login/password (stored only in a local `tools/db.config.local.json`; never commit).
- Names of the two databases: `<ConfigDb>` (system/config/objects) and `<DataDb>` (business data).
- Permissions: `db_datareader` (or SELECT on catalogs/tables/views) and **`VIEW DEFINITION`** so
  `sys.sql_modules.definition` returns procedure/view/function bodies. Without `VIEW DEFINITION`, definitions come back
  `NULL` and the agent cannot read business logic.
- If using `sys.dm_db_partition_stats` for fast row counts, `VIEW DATABASE STATE` (or skip data row counts).
- Optional: permission to read `B00Layout`/`B00LayoutData` (to export XML layouts/datasources).

Two connection styles work:

1. **Node scripts in `tools/`** (simplest for a coding agent):
   ```bash
   cd tools
   npm install
   cp db.config.example.json db.config.local.json   # fill host/port/user/password/databases
   node extract_schema.js                         # tables/columns/FK/index/views/routines
   node sync_all.js --no-data                     # + definitions (procs/views/functions) as .sql files
   node extract_layouts.js                        # B00Layout/B00LayoutData XML -> knowledge/layouts/
   ```
   Add `--no-data` to avoid dumping business rows. If small reference data is needed, ask the owner first; data dumps
   can contain confidential/personal information and must stay local (already in `.gitignore`).

2. **MCP SQL Server server** (for agents with MCP support): copy `tools/mcp.json.example` to a local `.mcp.json`
   (git-ignored), replace placeholders. The generic `mcp-mssql-readonly` server exposes read-only SQL tools.
   But the agent still needs to execute the extraction queries/scripts above to get a readable offline snapshot
   (schema, object definitions, layout XML) — reading everything ad hoc via MCP queries is slow and error-prone.

## 2. Bootstrap sequence for an AI agent

1. Read `00-ai-quickstart.md`, `01-platform-architecture.md`, and the relevant engine chapter.
2. Configure `tools/db.config.local.json` (never print secrets in logs/output).
3. Run `extract_schema.js` + `sync_all.js --no-data` + `extract_layouts.js`.
4. Read the snapshot:
   - `knowledge/<db>/_tables.json`, `_views.json`, `_procedures.json`, `_functions.json`, `_foreign_keys.json`,
     `_indexes.json`, per-table `<schema>_<table>.json` column files.
   - `knowledge/procs/<db>/*.sql` and `knowledge/views_dump/<db>/*.sql` (actual object definitions).
   - `knowledge/layouts/*.xml` (all form layouts and datasources; file name pattern `<Form>_<LayoutName>.xml`).
   - Optionally `knowledge/layouts/_layout_summary.json` for the form/layout inventory.
5. Map the business domain from the actual objects:
   - list forms/commands (`B00Command`, `B00Layout`), lookups (`B00Lookup`), report templates,
   - identify document tables (`B00DmCt` + `B30*`/`B20*` tables), approval/process tables, custom objects
     (suffix `_EXT`-style naming or non-standard names),
   - read the layouts/datasources for screen structure, and the proc/view definitions for business logic.
6. Only then propose changes; package them following `11-delivery-playbook.md`.
7. **Never run DML/DDL against production without explicit human approval.** For data fixes, preview first
   (`@Apply=0` pattern) and back up affected rows/definitions.

## 3. What the agent gets vs. what it must discover from the DB

| Already in this repo | Must be extracted from the target Bravo DB |
|---|---|
| How Bravo works (layout/datasource/evaluator/validator/report/workflow mechanics) | The actual forms/layouts/commands of that installation |
| Naming conventions, table roles, common standard tables | All custom tables/columns/views/procs/functions and their bodies |
| Known error catalog and fixes | Which specific view/column/proc/XML triggers an observed error |
| Safe SQL/XML recipes and templates | Existing XML structure/templates used by that site (copy real working XML) |
| Validator and packaging standards | Business rules/config rows, real data (read only if necessary, never commit) |

## 4. Practical caveats

- **Schema snapshots go stale.** Re-run extraction before major edits; a previous snapshot may predate recent
  `ALTER TABLE ADD` changes (remember the `SELECT ct.*` stale-view bug in `03-datasource-engine.md`).
- **Layout names matter.** A form may load `LayoutName=Layout` instead of `Layout1`; `extract_layouts.js` writes all rows
  so the agent can see both.
- **Missing definitions** (`ROUTINE_DEFINITION = NULL`) usually mean insufficient permission, not an empty proc —
  ask the owner for `VIEW DEFINITION`.
- **Do not commit extracted files.** `tools/knowledge/` and `db.config.local.json` are git-ignored. Real schema/XML may
  contain customer names/paths in captions/filters; treat snapshots as confidential.
- **Version differences.** Tag names/properties may differ slightly between Bravo versions; compare with actual working
  XML in the exported layouts and the vendor docs in `../reference/bravo10-docs-text/`.
- **If the site uses encrypted/compressed layout blobs**, `extract_layouts.js` handles the common format
  (zip entry `Xml`) via `adm-zip`; inspect non-standard rows manually if extraction returns nothing.
- **With MCP only (no Node runtime)**, use the MCP SQL tool to run equivalent catalog queries (`INFORMATION_SCHEMA`,
  `sys.objects`, `sys.sql_modules`, `sys.columns`, `sys.views`, `sys.procedures`, `B00Layout` join `B00LayoutData`) and
  ask the user to export layout blobs if decoding is not possible in that environment.
