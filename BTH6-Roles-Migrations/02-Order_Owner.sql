-- Existing orders retain their original data and stay admin-only.
-- New orders record the signed JWT subject, not the entered customer email.
USE [OrderDB];
GO
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'dbo.orders', N'U') IS NULL
        THROW 50004, 'orders table missing. Verify OrderDB.', 1;
    IF COL_LENGTH(N'dbo.orders', N'owner_username') IS NULL
        ALTER TABLE dbo.orders ADD owner_username NVARCHAR(255) NULL;

    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.orders') AND name = N'IX_orders_owner_username')
        EXEC(N'CREATE INDEX IX_orders_owner_username ON dbo.orders(owner_username)');
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
IF COL_LENGTH(N'dbo.orders', N'owner_username') IS NOT NULL
    EXEC(N'SELECT TOP (20) id, owner_username, status FROM dbo.orders ORDER BY id DESC');
GO
