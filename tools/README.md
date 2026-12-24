# Tools — config-driven helper scripts

These scripts contain **no credentials and no database names**. They read everything from a local, git-ignored
`db.config.local.json`.

## Setup

```bash
cd tools
npm install
cp db.config.example.json db.config.local.json
# edit db.config.local.json with your SQL Server host/port/user/password and
# databases.config / databases.data (the Bravo config DB and data DB names)
```

`db.config.local.json` is listed in `.gitignore` — never commit it.
MCP users: see `mcp.json.example` for a generic read-only SQL MCP server config (copy to a local git-ignored file).

## Scripts

| Script | Access | What it does |
|---|---|---|
| `node query.js <config\|data\|DbName> "SELECT ..."` | Read-only expectation (use SELECT only) | Runs a query and prints JSON rows. Do not run DML on production. |
| `node extract_schema.js` | SELECT only | Writes `knowledge/<db>/_tables.json`, `_foreign_keys.json`, `_indexes.json`, `_views.json`, `_procedures.json` and per-table `schema_table.json` column files, plus `knowledge/_summary.json`. |
| `node sync_all.js [maxRows] [--no-data]` | SELECT only | Extended snapshot: schema + routine definitions (`knowledge/procs`, `knowledge/views_dump`) + row counts + optional small data dump (`knowledge/<db>/data`). **Data dumps can contain personal/business data — keep them local, never commit.** Prefer `--no-data` or small `maxRows`. |
| `node extract_layouts.js` | SELECT only | Reads `B00Layout`/`B00LayoutData` from the config DB and writes XML files to `knowledge/layouts`. |
| `node import_layouts.js <folder>` | **WRITES** `B00Layout`/`B00LayoutData` | Imports `*_Layout*.xml` / `*__DataSource_.xml` from a folder (non-recursive, skips `_` files). Backs up old blob into `LastLayoutData` on update; warns if XML has BOM. Prefer Bravo UI import unless your team explicitly uses this. |

## Safety notes

- All read scripts use plain `SELECT`/catalog queries. Still, **do not run them against production without permission**,
  and avoid dumping real business rows into any shared repo or cloud storage.
- `import_layouts.js` modifies layout metadata: back up the database/rows first and understand the format
  (`B00LayoutData.LayoutData` = zip with entry `Xml`).
- Add `knowledge/`, `node_modules/`, `db.config.local.json` to your local `.gitignore` if you put snapshots here.
