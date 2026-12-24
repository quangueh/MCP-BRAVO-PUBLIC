/* ============================================================
   04_create_proc_idempotent.sql
   Idempotent CREATE OR ALTER pattern for a custom proc in <ConfigDb>.
   Handles Msg 2010 "incompatible object type" (synonym/object with same name in current DB).
   Note: functions must be created BEFORE procs with GO between; CREATE OR ALTER PROCEDURE is safe for procs.
   ============================================================ */
SET NOCOUNT ON;
GO

-- If running in a DB that only has a synonym with this name, drop the synonym first
-- (run only in the DB where the proc should live; normally <ConfigDb>):
IF EXISTS (SELECT 1 FROM sys.synonyms WHERE name = 'usp_MyDoc_DoSomething_EXT')
BEGIN
    DECLARE @sql NVARCHAR(300) = N'DROP SYNONYM dbo.usp_MyDoc_DoSomething_EXT';
    EXEC (@sql);
    PRINT 'Dropped conflicting synonym in current DB.';
END
GO

CREATE OR ALTER PROCEDURE dbo.usp_MyDoc_DoSomething_EXT
    @_Id INT = NULL,
    @_UserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Example: return the exact shape expected by the caller (see 09_server_constraint_child_rows.sql)
    SELECT
        @_Id AS _ParentIdentityKey,
        t.RowId,
        t.ItemId,
        t.Quantity
    FROM dbo.B30MyDocDetail t
    WHERE t.ParentId = @_Id
      AND t.IsActive = 1
    ORDER BY t.BuiltinOrder;
END
GO

-- Verification
SELECT OBJECT_NAME(object_id) AS ProcName, type_desc, modify_date
FROM sys.objects WHERE object_id = OBJECT_ID('dbo.usp_MyDoc_DoSomething_EXT');
