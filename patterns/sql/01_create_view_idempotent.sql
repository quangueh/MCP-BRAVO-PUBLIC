/* ============================================================
   01_create_view_idempotent.sql
   Recreate a writable Bravo edit view with explicit columns + rowversion (timestamp).
   Target DB: <ConfigDb>
   Notes:
     - Explicit column list (no SELECT ct.*) prevents stale-metadata bug after ALTER TABLE ADD.
     - Views on frequently altered tables must be refreshed/rewritten when columns change.
     - Keep [timestamp] at the end for writable grids (prevents "data changed by another user").
   ============================================================ */
SET NOCOUNT ON;
GO

IF OBJECT_ID('dbo.vB30MyDoc_Edit', 'V') IS NULL
    EXEC('CREATE VIEW dbo.vB30MyDoc_Edit AS SELECT CAST(1 AS INT) AS Id');
GO

ALTER VIEW dbo.vB30MyDoc_Edit AS
SELECT
    t.Id,
    t.RowId,
    t.DocCode,
    t.DocNo,
    t.DocDate,
    t.DocStatus,
    t.ApprovalStatus,
    t.IsCancelled,
    t.IsActive,
    t.BranchCode,
    t.Note,
    t.CreatedBy,
    t.CreatedAt,
    t.ModifiedBy,
    t.ModifiedAt,
    -- joined/display columns (declare them in datasource <TempColumns> too)
    c.Name AS CustomerName,
    t.[timestamp]
FROM dbo.B30MyDoc t                 -- synonym/view target in <ConfigDb> pointing to data table
LEFT JOIN dbo.B20Customer c ON c.Id = t.CustomerId
WHERE t.IsActive = 1;
GO

-- Verification
SELECT c.name, ty.name AS type_name, c.max_length
FROM sys.columns c
JOIN sys.types ty ON c.user_type_id = ty.user_type_id
WHERE c.object_id = OBJECT_ID('dbo.vB30MyDoc_Edit')
ORDER BY c.column_id;
