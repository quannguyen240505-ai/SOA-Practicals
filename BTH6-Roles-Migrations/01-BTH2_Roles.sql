-- Run in SSMS as a user authorized to alter BTH2_JWT.
-- Review the administrator username before executing. This script never deletes users.
USE [BTH2_JWT];
GO
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
        THROW 50001, 'Users table missing. Verify BTH2 database.', 1;

    IF COL_LENGTH(N'dbo.Users', N'Role') IS NULL
        ALTER TABLE dbo.Users ADD [Role] VARCHAR(20) NOT NULL
            CONSTRAINT DF_Users_BTH6_Role DEFAULT ('CUSTOMER') WITH VALUES;

    -- Dynamic SQL avoids compilation before the new column exists.
    EXEC(N'UPDATE dbo.Users SET [Role] = ''CUSTOMER'' WHERE [Role] IS NULL');
    IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'dbo.Users') AND name = N'CK_Users_BTH6_Role')
        EXEC(N'ALTER TABLE dbo.Users ADD CONSTRAINT CK_Users_BTH6_Role CHECK ([Role] IN (''ADMIN'', ''CUSTOMER''))');

    -- Database-level uniqueness protects two simultaneous registrations.
    IF EXISTS (SELECT UserName FROM dbo.Users GROUP BY UserName HAVING COUNT(*) > 1)
        THROW 50002, 'Duplicate usernames already exist. Resolve them before running migration.', 1;
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Users') AND name = N'UX_Users_BTH6_UserName')
        CREATE UNIQUE INDEX UX_Users_BTH6_UserName ON dbo.Users(UserName);

    -- EDIT this variable to the login account that you intend to be administrator.
    DECLARE @AdminUserName NVARCHAR(255) = N'admin';
    IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserName = @AdminUserName)
        THROW 50003, 'Administrator not found. Edit @AdminUserName and rerun.', 1;
    EXEC sp_executesql N'UPDATE dbo.Users SET [Role] = ''ADMIN'' WHERE UserName = @u',
        N'@u NVARCHAR(255)', @u=@AdminUserName;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
IF COL_LENGTH(N'dbo.Users', N'Role') IS NOT NULL
    EXEC(N'SELECT IdUser, UserName, [Role] FROM dbo.Users ORDER BY IdUser');
GO
