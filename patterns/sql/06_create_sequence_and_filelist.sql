/* ============================================================
   06_create_sequence_and_filelist.sql
   Create a number sequence in the DATA DB (<DataDb>) and register B00FileList in <ConfigDb>.
   Sequences for document RowId/numbers belong to the data database (ufn_sys_DataDbName()).
   ============================================================ */
SET NOCOUNT ON;
GO

-- 1) Run in <DataDb> context:
/*
IF NOT EXISTS (SELECT 1 FROM sys.sequences WHERE name = 'MyDocDetail_Seq')
    CREATE SEQUENCE dbo.MyDocDetail_Seq AS BIGINT START WITH 1 INCREMENT BY 1;
*/

-- 2) Run in <ConfigDb> context:
/*
IF NOT EXISTS (SELECT 1 FROM dbo.B00FileList WHERE TableName = 'B30MyDocDetail')
    INSERT INTO dbo.B00FileList (TableName, SequenceName)
    VALUES ('B30MyDocDetail', 'MyDocDetail_Seq');
*/

-- 3) Verify
SELECT * FROM dbo.B00FileList WHERE TableName = 'B30MyDocDetail';
