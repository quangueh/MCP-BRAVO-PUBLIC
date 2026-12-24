# YYYY-MM-DD_<TaskName>

## 1. Objective

<Why this change is needed / what problem it fixes.>

## 2. Scope

- Database(s): `<ConfigDb>` / `<DataDb>` / both
- Objects changed:
  - `<object type and name>` (create/alter/drop)
  - `<Form>_Layout1.xml`, `<Form>__DataSource_.xml` (if UI changed)
- Data changes: none / small config seed rows (list them)

## 3. Status

- [ ] Scripts reviewed
- [ ] SQL applied
- [ ] XML imported
- [ ] Verified in Bravo
- [ ] Rolled back (if applicable)

## 4. Run order

1. Back up affected objects/metadata (see `rollback/`).
2. Run `01_<step>.sql` on `<Db>`.
3. Run `02_<step>.sql` on `<Db>`.
4. Import XML files via Bravo UI (or approved tool); restart Bravo completely.
5. Run verification.

## 5. Verification

```sql
-- paste check queries / expected results here
```

Manual checks:
- [ ] Open `<FormName>` with existing data
- [ ] Create new record, enter required fields, save, reopen
- [ ] Test detail grid save/delete / print preview (if relevant)

## 6. Rollback

- Restore DB objects using `rollback/<object>.sql`.
- Restore layout XML using files in `rollback/`.
- Describe any data restore caveat (snapshot needed before data fix).

## 7. Notes / Limitations

<Any known caveats, version differences, follow-ups.>
