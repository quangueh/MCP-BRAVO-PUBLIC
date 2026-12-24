/* ============================================================
   08_drop_cross_db_verify.sql
   Safe cleanup pattern for DROP-family DDL in another DB (DROP does not accept DB-prefixed names)
   and verification via catalog views (never trust PRINT after dynamic DDL).
   Adjust @targetDb / @obj / object type for your case.
   ============================================================ */
SET NOCOUNT ON;
GO

DECLARE @targetDb SYSNAME = N'<ConfigDb>';            -- replace with your real DB name
DECLARE @obj      SYSNAME = N'DML_B20MyTableEXT_SomeTrigger';
DECLARE @sql      NVARCHAR(MAX);

-- Build dynamic DDL executed inside the target DB context via sp_executesql.
-- (DROP TRIGGER/PROCEDURE/SYNONYM does not accept a database-name prefix.)
SET @sql = N'DECLARE @e NVARCHAR(400) = N''' + REPLACE(@targetDb, N'''', N'''''') + N'.sys.sp_executesql'';
              EXEC @e N''IF EXISTS (SELECT 1 FROM sys.triggers WHERE name = N''''' + REPLACE(@obj, N'''', N'''''') + N''''')
                           DROP TRIGGER dbo.' + QUOTENAME(@obj) + N';''';
EXEC (@sql);

-- Verify using a catalog query (replace target table if @targetDb is variable).
-- For a fixed target DB you can simply run:
-- SELECT COUNT(*) AS Remaining FROM [<ConfigDb>].sys.triggers WHERE name = N'DML_B20MyTableEXT_SomeTrigger';
SELECT COUNT(*) AS Remaining
FROM [<ConfigDb>].sys.triggers
WHERE name = N'DML_B20MyTableEXT_SomeTrigger';

-- If Remaining > 0, raise an error so a wrapper/operator notices.
IF EXISTS (SELECT 1 FROM [<ConfigDb>].sys.triggers WHERE name = N'DML_B20MyTableEXT_SomeTrigger')
    RAISERROR('Object still exists after drop attempt.', 16, 1);
ELSE
    PRINT 'Verified: object no longer exists.';
