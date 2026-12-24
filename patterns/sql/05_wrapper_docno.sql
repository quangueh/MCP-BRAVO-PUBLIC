/* ============================================================
   05_wrapper_docno.sql
   BravoServerConstraint cannot call procs with required OUTPUT params directly.
   Wrapper: simple input params -> local var -> EXEC ... OUTPUT -> SELECT scalar result.
   Target DB: <ConfigDb>
   ============================================================ */
SET NOCOUNT ON;
GO

IF OBJECT_ID('dbo.usp_B30MyDoc_DefaultDocNo_EXT', 'P') IS NULL
    EXEC('CREATE PROCEDURE dbo.usp_B30MyDoc_DefaultDocNo_EXT AS BEGIN SET NOCOUNT ON; END');
GO

ALTER PROCEDURE dbo.usp_B30MyDoc_DefaultDocNo_EXT
    @_TableSource VARCHAR(128) = 'B30MyDoc',
    @_BranchCode VARCHAR(3) = NULL,
    @_DocDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @DocNo NVARCHAR(64) = N'';

    -- Replace with the actual standard doc-number proc of your Bravo version.
    -- Example call shape:
    -- EXEC dbo.usp_sys_DefaultDocNoByFormatStyle
    --      @_TableSource = @_TableSource,
    --      @_BranchCode  = @_BranchCode,
    --      @_DocDate     = @_DocDate,
    --      @_DocNo       = @DocNo OUTPUT;

    SELECT ISNULL(@DocNo, '') AS DocNo;
END
GO

-- Verification
SELECT OBJECT_NAME(object_id) AS ProcName, type_desc FROM sys.objects
WHERE object_id = OBJECT_ID('dbo.usp_B30MyDoc_DefaultDocNo_EXT');
