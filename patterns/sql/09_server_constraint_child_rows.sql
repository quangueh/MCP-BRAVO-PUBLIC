/* ============================================================
   09_server_constraint_child_rows.sql
   Shape of a resultset consumed by BravoServerConstraint + mergingData=Reset on a child grid.
   MUST include _ParentIdentityKey = parent identity (@_Id) as first column,
   then the same columns the standard proc returns. Adjust names/types to your schema.
   ============================================================ */
SET NOCOUNT ON;
GO

IF OBJECT_ID('dbo.usp_B30MyDoc_SetDetail_EXT', 'P') IS NULL
    EXEC('CREATE PROCEDURE dbo.usp_B30MyDoc_SetDetail_EXT AS BEGIN SET NOCOUNT ON; END');
GO

ALTER PROCEDURE dbo.usp_B30MyDoc_SetDetail_EXT
    @_IdList XML = NULL,
    @_Id INT = NULL,
    @_FromDate DATE = NULL,
    @_ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- If there is nothing to generate, return an EMPTY resultset with the same columns (do not invent a row).
    ;WITH src AS
    (
        SELECT d.Id AS ParentId, d.RowId
        FROM dbo.B30MyDocDetail d
        WHERE d.ParentId = @_Id AND d.IsActive = 1
    )
    SELECT
        @_Id AS _ParentIdentityKey,   -- required linking column for child grid merge
        s.RowId,
        CAST(NULL AS INT) AS ItemId,
        CAST(NULL AS DECIMAL(18,2)) AS Quantity,
        ROW_NUMBER() OVER (ORDER BY s.RowId) AS BuiltinOrder
    FROM src s
    ORDER BY s.RowId;
END
GO

-- Verification: execute with a real/safe sample id (read-only)
-- EXEC dbo.usp_B30MyDoc_SetDetail_EXT @_Id = 0;
