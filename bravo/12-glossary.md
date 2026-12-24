# 12 — Glossary

| Term (VI / EN) | Meaning |
|---|---|
| Bravo | The ERP platform (client + SQL Server metadata/business logic). |
| Layout | XML describing a screen's visual tree; stored zipped in `B00LayoutData`. |
| DataSource (nguồn dữ liệu) | XML describing tables/views, aliases, joins, filters, commands, evaluators/validators for a form. |
| `FormName` | Identifier of a form/layout group = usually `B00Command.CommandKey` for editor forms. |
| `LayoutName` | Name of layout row: `Layout1`, `Layout`, `<DataSource>`, etc. |
| Template (`IsTemplate`) | Reusable layout/datasource; `3` = datasource. Templates can inject navigators/tables unless template name is omitted from command CtorArgs. |
| Editor (`DataEditor`) | Detail form screen. |
| Explorer (`DataExplorer`) | List/grid screen. |
| Reporter | Print engine (Word template + stored proc). |
| Lookup / `BravoLookupBox` | Dropdown/picker bound to a `B00Lookup` key. |
| `CommandKey` | Unique command identifier (`B00Command`, max 24 chars). |
| Evaluator (bộ đánh giá) | Client/server rule triggered by events to compute values, open things, fill grids, change control properties. |
| Validator (bộ kiểm tra) | Rule run before saving/commands; can block or warn. |
| `BravoServerConstraint` | Evaluator that calls a stored procedure and stores the last scalar SELECT into a column. |
| `mergingData=Reset` | Server evaluator merge mode: replace grid rows with proc resultset. |
| `scopeType` (`Table`/`Relation`) | Evaluator scope: all rows of table vs only current/related row. |
| `FilterKey` / `SelectKey` | BravoExpression filter string on a datasource table/collection. |
| Substitution `{=...}` | Bravo expression placeholder resolved before parsing (must wrap in `ISNULL(...)`). |
| `TempColumns` | Client-side declared columns not physically in data table/view (for joined/display/UI-only values). |
| `ParentTable` / `ChildTable_*` / `GroupTable` | Datasource table roles. |
| Alias | Short name of a datasource table (`Ct`, `Ct0`, `Dept`, …) used in expressions/GETXMLDATA. |
| `RowId` | Business row key (`VARCHAR(24)`) on detail rows generated via sequence. |
| `BuiltinOrder` | Row ordering column in grids/details. |
| Write-path | Bravo's rule for which physical table a view edits: strip leading `v`, cut at first `_`. |
| Synonym | SQL Server synonym linking objects across the two databases. |
| `B00ConfigSynonym` | Registration table used by Bravo to recreate synonyms. |
| Sequence (`CAT_Seq`, etc.) | SQL Server sequence used for IDs/doc numbers/RowId. |
| `B00DmCt` | Declaration of a document/voucher type. |
| `B00FileList` | Table → sequence mapping for numbering. |
| `B00Logging` | Command/table logging registration. |
| Approval status | String code on documents: `'4'` approved, `'5'` cancelled, `'0'` none, `'1'/'2'/'3'` in transit/returned. |
| `DocStatus` | Numeric document status (4 typically posted/approved). |
| Cross-department flag | Workflow setting allowing approvers from other departments; can exist at process and/or step level. |
| Formula builder | Client grid composing SQL condition for approval steps. |
| UspCaller | `Reporter` command mode running a stored procedure dialog/action. |
| `GETXMLDATA('Alias')` | BravoExpression that serializes a client table to XML (used for print/preview/validators). |
| `bravotheme` | XML theme palette file for Bravo UI. |
| SYS DB / DATA DB | Conceptual names in this knowledge base for configuration/object database and business data database. |
| BLG | "Bravo Layout Generator" — conceptual tool/docs in `docs/`; not part of Bravo runtime. |
