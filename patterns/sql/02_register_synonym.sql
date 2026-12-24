/* ============================================================
   02_register_synonym.sql
   Create cross-database synonym(s) and register B00ConfigSynonym so Bravo can repair them.
   Target DB: both <DataDb> (for procs/views/functions in <ConfigDb>) and <ConfigDb> (for tables in <DataDb>).
   Replace placeholders and object names before running. Do NOT insert Id identity.
   ============================================================ */
SET NOCOUNT ON;
GO

/* --- Example A: custom proc in <ConfigDb> exposed in <DataDb> --- */
-- Run this in <DataDb> context:
/*
IF NOT EXISTS (SELECT 1 FROM sys.synonyms WHERE name = 'usp_B30MyDoc_GetData_EXT')
    EXEC('CREATE SYNONYM dbo.usp_B30MyDoc_GetData_EXT FOR [<ConfigDb>].dbo.usp_B30MyDoc_GetData_EXT');

IF NOT EXISTS (SELECT 1 FROM dbo.B00ConfigSynonym
               WHERE DBType = 'DATA' AND ObjType = 'USP' AND SynonymObjName = 'usp_B30MyDoc_GetData_EXT')
    INSERT INTO dbo.B00ConfigSynonym (DBType, ObjType, SynonymObjName)
    VALUES ('DATA', 'USP', 'usp_B30MyDoc_GetData_EXT');
*/

/* --- Example B: custom table in <DataDb> exposed to views in <ConfigDb> --- */
-- Run this in <ConfigDb> context:
/*
IF NOT EXISTS (SELECT 1 FROM sys.synonyms WHERE name = 'B20MyTableEXT')
    EXEC('CREATE SYNONYM dbo.B20MyTableEXT FOR [<DataDb>].dbo.B20MyTableEXT');

IF NOT EXISTS (SELECT 1 FROM dbo.B00ConfigSynonym
               WHERE DBType = 'SYS' AND ObjType = 'TABLE' AND SynonymObjName = 'B20MyTableEXT')
    INSERT INTO dbo.B00ConfigSynonym (DBType, ObjType, SynonymObjName)
    VALUES ('SYS', 'TABLE', 'B20MyTableEXT');
*/

-- Verification (run in the DB where you created synonyms)
SELECT name, base_object_name FROM sys.synonyms WHERE name IN ('B20MyTableEXT');
SELECT * FROM dbo.B00ConfigSynonym WHERE SynonymObjName IN ('B20MyTableEXT');
