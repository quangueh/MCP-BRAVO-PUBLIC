# MCP BRAVO — Public Knowledge Base

A curated, **sanitized** knowledge repository for developers and AI agents working with **Bravo ERP**
(SQL Server + XML layout/datasource + Reporter).

> **No customer data, no connection strings, no credentials, no production schema dumps.**
> Everything here is generic platform knowledge, patterns and templates.

## What is inside

| Path | Content |
|---|---|
| [`bravo/`](bravo/) | **Main field-verified knowledge base** (start here). Architecture, layout engine, datasource engine, evaluators/validators, workflow, reporting, SQL patterns, system table cheatsheet, UI recipes, errors catalog, delivery playbook, glossary. |
| [`bravo/00-ai-quickstart.md`](bravo/00-ai-quickstart.md) | **AI agents: read this first.** Mental model, non-negotiable rules, reading order. |
| [`docs/`](docs/) | Conceptual design documentation for a Bravo layout generator (BLG): layout/datasource XML taxonomy, metadata model, relation handling, SQL generation, UI/UX. Useful broad reference; field-verified behaviour lives in `bravo/`. |
| [`reference/bravo10-docs-text/`](reference/bravo10-docs-text/) | Plain-text extracts of the official *Bravo 10 Technical Documentation* (Editor, Datasource, Explorer, Reporter, Dashboard, AttachFile, Diagram, DLL Editor) — exhaustive property references in Vietnamese. |
| [`reference/bravo10-technical-pdf/`](reference/bravo10-technical-pdf/) | Original PDF files of the Bravo 10 technical documentation (Editor, Datasource, Explorer, Reporter, Dashboard, AttachFile, Diagram, DLL Editor). |
| [`reference/themes/`](reference/themes/) | Sample `.bravotheme` XML palettes and notes. |
| [`patterns/`](patterns/) | Sanitized reusable templates: idempotent SQL scripts, XML layout/datasource skeletons, and a Python XML validator. |
| [`output/`](output/) | Delivery package conventions and README template (no real customer packages). |
| [`tools/`](tools/) | Config-driven helper scripts (schema/layout snapshot, layout import) — read credentials from a local git-ignored config file; no hardcoded hosts/users/DB names. |

## How to use this repo as an AI agent

1. Read [`bravo/00-ai-quickstart.md`](bravo/00-ai-quickstart.md).
2. Read the relevant chapter(s) in `bravo/` for the task (layout? datasource? workflow? report? SQL?).
3. When you need exact properties of a Bravo XML tag/control, search
   `reference/bravo10-docs-text/` (official vendor text).
4. Use templates in `patterns/` as a starting point, then adapt to the real target system by inspecting its schema/XML.
5. Follow the delivery checklist in [`bravo/11-delivery-playbook.md`](bravo/11-delivery-playbook.md) and validate XML with
   `patterns/python/validate_bravo_xml.py` before handing anything over.
6. If you are given a read-only SQL connection to a real Bravo database, follow
   [`bravo/13-live-database-workflow.md`](bravo/13-live-database-workflow.md): configure `tools/db.config.local.json`,
   run the snapshot scripts in `tools/`, then read the extracted schema/definitions/layouts together with this knowledge.

## Ground rules (summary)

- Never commit credentials or real business data. Local config files are git-ignored (`tools/.gitignore`).
- Never insert explicit values into `Id` identity columns; use business keys (`RowId`, doc numbers).
- Never modify standard Bravo objects when a custom clone with your organisation suffix works.
- XML files: UTF-8 **without BOM**, trimmed leaf text, `<Styles>` before `<Cols>`, valid `TextAlign` per control family.
- Grid writable views must expose `[timestamp]`; never use SQL triggers to compose parent rows during Bravo save.
- Use `{=ISNULL(Parent.Col,'')}` substitutions; never put `ISNULL()` or raw subqueries in `FilterKey` bodies.

## Provenance / disclaimer

- `bravo/` content was distilled from real-world Bravo implementation experience and sanitized: customer names,
  object-specific names, connection details, data and internal paths were removed or generalized.
- `reference/bravo10-docs-text/` are plain-text extracts of Bravo 10 technical documentation provided by the ERP vendor.
  They are included purely as technical reference; all rights belong to their respective authors/vendor.
- `docs/` is conceptual tool design documentation; some XML snippets there are schematic, not production syntax.
- Verify version-specific behaviour against your own Bravo version and database before deploying changes.
