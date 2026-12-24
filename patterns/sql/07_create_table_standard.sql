/* ============================================================
   07_create_table_standard.sql
   Standard shape of a custom table edited through Bravo (in <DataDb>).
   Table name custom suffix attached WITHOUT underscore (write-path rule).
   Includes synonym in <ConfigDb> + B00ConfigSynonym (SYS/TABLE).
   ============================================================ */
SET NOCOUNT ON;
GO

-- Run in <DataDb>
/*
IF OBJECT_ID('dbo.B20MyTableEXT', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.B20MyTableEXT
    (
        Id          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_B20MyTableEXT PRIMARY KEY,
        ParentId    INT NULL,
        RowId       VARCHAR(24) NULL,
        Code        VARCHAR(50) NULL,
        Name        NVARCHAR(200) NULL,
        IsGroup     BIT NOT NULL CONSTRAINT DF_B20MyTableEXT_IsGroup DEFAULT (0),
        IsActive    BIT NOT NULL CONSTRAINT DF_B20MyTableEXT_IsActive DEFAULT (1),
        BuiltinOrder INT NOT NULL CONSTRAINT DF_B20MyTableEXT_Order DEFAULT (0),
        BranchCode  VARCHAR(3) NULL,
        CreatedBy   INT NULL,
        CreatedAt   DATETIME NULL CONSTRAINT DF_B20MyTableEXT_CreatedAt DEFAULT (GETUTCDATE()),
        ModifiedBy  INT NULL,
        ModifiedAt  DATETIME NULL,
        [timestamp] ROWVERSION NOT NULL
    );

    CREATE UNIQUE INDEX IX_B20MyTableEXT_Code ON dbo.B20MyTableEXT (Code) WHERE Code IS NOT NULL;
    CREATE INDEX IX_B20MyTableEXT_ParentId ON dbo.B20MyTableEXT (ParentId);
END
*/

-- Run in <ConfigDb> (if views/procs in config DB need to reference the table)
/*
IF NOT EXISTS (SELECT 1 FROM sys.synonyms WHERE name = 'B20MyTableEXT')
    EXEC('CREATE SYNONYM dbo.B20MyTableEXT FOR [<DataDb>].dbo.B20MyTableEXT');
IF NOT EXISTS (SELECT 1 FROM dbo.B00ConfigSynonym WHERE DBType='SYS' AND ObjType='TABLE' AND SynonymObjName='B20MyTableEXT')
    INSERT INTO dbo.B00ConfigSynonym (DBType, ObjType, SynonymObjName) VALUES ('SYS','TABLE','B20MyTableEXT');
*/

-- Verification
SELECT name, type_desc FROM sys.tables WHERE name = 'B20MyTableEXT';
