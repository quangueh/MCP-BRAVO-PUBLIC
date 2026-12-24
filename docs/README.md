# docs/ — conceptual design documentation (Bravo Layout Generator / BLG)

This folder is a conceptual design/architecture specification set for a Bravo layout/metadata generator tool:
requirements, business concepts, database conventions, layout/datasource XML taxonomy, metadata schemas,
relation handling, generated SQL/XML specs, UI/UX wireframes, coding/naming conventions, testing, deployment and
troubleshooting checklists.

> **Important:** these documents are conceptual. Some XML snippets inside are schematic and may not match exact
> production Bravo XML syntax for your version. For field-verified behaviour, gotchas and ready-to-use patterns,
> use [`../bravo/`](../bravo/) and the official documentation text in
> [`../reference/bravo10-docs-text/`](../reference/bravo10-docs-text/).

Databases referenced generically as `BravoConfig` (configuration/system DB) and `BravoData` (business data DB) —
replace with the actual database names in your environment.
