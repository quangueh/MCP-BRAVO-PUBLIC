/* ============================================================
   03_add_column_db_agnostic.sql
   Add a column to a custom table whose physical DB may be either <ConfigDb> or <DataDb>
   (other DB may only hold a synonym). Idempotent. Do not use * / in comments.
   ============================================================ */
SET NOCOUNT ON;
GO

DECLARE @table SYSNAME = 'B20MyTableEXT';
DECLARE @db SYSNAME = CASE
    WHEN EXISTS (SELECT 1 FROM [<ConfigDb>].sys.tables WHERE name = @table) THEN '<ConfigDb>'
    WHEN EXISTS (SELECT 1 FROM [<DataDb>].sys.tables WHERE name = @table) THEN '<DataDb>'
    ELSE NULL END;

IF @db IS NULL
BEGIN
    RAISERROR('Table %s not found physically in either database.', 16, 1, @table);
    RETURN;
END

IF COL_LENGTH('[' + @db + '].dbo.' + @table, 'MyNewCol') IS NULL
BEGIN
    DECLARE @sql NVARCHAR(MAX) = N'ALTER TABLE [' + @db + '].dbo.[' + @table + '] ADD MyNewCol NVARCHAR(200) NULL;';
    EXEC (@sql);
    PRINT 'Added MyNewCol to ' + @db + '.dbo.' + @table;
END
ELSE
    PRINT 'Column already exists on ' + @db + '.dbo.' + @table;

-- Verification
SELECT @db AS PhysicalDb, COL_LENGTH('[' + @db + '].dbo.' + @table, 'MyNewCol') AS ColLen;
