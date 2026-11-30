using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Persistence;

/// <summary>
/// Two database logins (report B1): an owner that runs the migrations at deploy, and the app's own login that can only
/// read and write data. On the admin log the app can only add and read rows: without owning the table it can't switch
/// the lock triggers off or rewrite the chain, even if the app itself is taken over.
/// </summary>
public static class DatabaseRoles
{
    /// <summary>
    /// "Database:MigrateOnly" mode (the deploy's one-off migrate step, signed in as the owner): apply the migrations,
    /// give the app role exactly its rights, and stop. Returns true when the program should end.
    /// </summary>
    public static async Task<bool> MigrateOnlyAsync(WebApplication app)
    {
        if (!app.Configuration.GetValue<bool>("Database:MigrateOnly"))
        {
            return false;
        }

        var appRole = app.Configuration["Database:AppRole"] ?? "khata_app";
        if (!System.Text.RegularExpressions.Regex.IsMatch(appRole, "^[a-z_][a-z0-9_]{0,40}$"))
        {
            throw new InvalidOperationException("Database:AppRole must be a plain role name.");
        }

        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync();
        await db.Database.ExecuteSqlRawAsync(GrantsSql(appRole));
        app.Logger.LogInformation("Migrations applied and rights given to {Role}", appRole);
        return true;
    }

    /// <summary>The app role's rights; run after every migration, so new tables get them too. Safe to run again.</summary>
    public static string GrantsSql(string appRole) => $"""
        GRANT USAGE ON SCHEMA public TO {appRole};
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {appRole};
        GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO {appRole};
        GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO {appRole};
        -- The admin log: add and read only.
        REVOKE UPDATE, DELETE, TRUNCATE ON platform_activities FROM {appRole};
        -- Migrations are the owner's job.
        REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON "__EFMigrationsHistory" FROM {appRole};
        """;
}
