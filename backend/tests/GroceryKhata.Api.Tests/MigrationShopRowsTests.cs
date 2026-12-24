using System.Text.RegularExpressions;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Persistence.Migrations;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// Migrations run with no shop chosen, so row-level security hides every row of a shop-owned table from them: a plain
/// UPDATE there changes nothing and gives no error. The table needs NO FORCE ROW LEVEL SECURITY first, and FORCE after.
/// </summary>
public sealed partial class MigrationShopRowsTests
{
    /// <summary>Shipped with the mistake, and put right by a later migration. Never add to this list: fix the new migration.</summary>
    private static readonly string[] RepairedLater =
    [
        "20261117045224_ExchangeSlipBalance: credit_notes", // by ExchangeSlipDataFix
        "20261117113541_ExchangeSlipCodes: bills",
        "20261117113541_ExchangeSlipCodes: credit_notes",
        "20261211083640_ChallanPartialAndBack: challans", // by RepairHiddenBackfills
        "20261215060806_CategoryTree: categories",
    ];

    [Fact]
    public void No_migration_reads_or_changes_shop_rows_while_row_level_security_hides_them()
    {
        using var db = new DesignTimeDbContextFactory().CreateDbContext([]);
        var assembly = db.GetService<IMigrationsAssembly>();
        var hidden = new HashSet<string>();
        var lifted = new HashSet<string>();
        var found = new SortedSet<string>(StringComparer.Ordinal);
        foreach (var (id, type) in assembly.Migrations.OrderBy(m => m.Key, StringComparer.Ordinal))
        {
            foreach (var operation in assembly.CreateMigration(type, "Npgsql.EntityFrameworkCore.PostgreSQL").UpOperations)
            {
                if (operation is DropTableOperation drop)
                {
                    hidden.Remove(drop.Name);
                    lifted.Remove(drop.Name);
                }
                else if (operation is SqlOperation sql)
                {
                    found.UnionWith(HiddenUses(sql.Sql, hidden, lifted).Select(table => $"{id}: {table}"));
                }
            }

            // A table left lifted would let one shop see another's rows.
            Assert.True(lifted.Count == 0, $"{id} lifts row-level security and does not put it back: {string.Join(", ", lifted)}");
        }

        Assert.Contains("challans", hidden);
        Assert.Equal(RepairedLater, found);
    }

    /// <summary>Walks one script in order, keeping up with which tables are hidden, and gives the hidden ones it uses.</summary>
    private static List<string> HiddenUses(string sql, HashSet<string> hidden, HashSet<string> lifted)
    {
        var uses = new List<string>();
        // Comments, and function bodies: those run later, inside a shop's request.
        foreach (Match m in Step().Matches(FunctionBody().Replace(Comment().Replace(sql, ""), "")))
        {
            if (m.Groups["used"] is { Success: true } used)
            {
                if (hidden.Contains(used.Value.ToLowerInvariant()))
                {
                    uses.Add(used.Value.ToLowerInvariant());
                }

                continue;
            }

            var table = m.Groups["table"].Value.ToLowerInvariant();
            if (m.Groups["no"].Success)
            {
                hidden.Remove(table);
                lifted.Add(table);
            }
            else
            {
                hidden.Add(table);
                lifted.Remove(table);
            }
        }

        return uses;
    }

    [GeneratedRegex(@"--[^\n]*|/\*.*?\*/", RegexOptions.Singleline)]
    private static partial Regex Comment();

    [GeneratedRegex(@"\bAS\s+(\$\w*\$).*?\1", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex FunctionBody();

    [GeneratedRegex("""
        \bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?(?:public\.)?"?(?<table>\w+)"?\s+(?<no>NO\s+)?FORCE\s+ROW\s+LEVEL\s+SECURITY
        |\b(?:UPDATE|INTO|FROM|JOIN|USING)\s+(?:ONLY\s+)?(?:public\.)?"?(?<used>\w+)
        """, RegexOptions.IgnoreCase | RegexOptions.IgnorePatternWhitespace)]
    private static partial Regex Step();
}

/// <summary>The repair of the two backfills that changed nothing, run as the app's own login like a real deploy, then undone.</summary>
[Collection(ApiCollection.Name)]
public sealed class RepairHiddenBackfillsTests(ApiFactory api)
{
    [Fact]
    public async Task Old_billed_challans_close_and_groups_get_their_real_depth_and_nothing_else_moves()
    {
        var (shop, auth) = await api.SignUpAsync("Purani Dukaan");
        var customer = await KhataTests.CreateCustomerAsync(shop, "Ahuja Builders");
        await using var connection = new NpgsqlConnection(api.AppConnectionString);
        await connection.OpenAsync();
        await using var transaction = await connection.BeginTransactionAsync();
        await RunAsync($"SELECT set_config('app.shop_id', '{auth.ShopId}', true)");
        await RunAsync($"""
            INSERT INTO challans (id, shop_id, customer_id, occurred_at, lines, total, site, invoice_id, settled, created_by_user_id, created_at, updated_at)
            SELECT gen_random_uuid(), '{auth.ShopId}', '{customer}', '2026-12-01', '[]', 100, v.site, v.invoice, v.settled, gen_random_uuid(), now(), now()
            FROM (VALUES ('billed before', gen_random_uuid(), '[]'), ('never billed', NULL, '[]'),
                         ('part billed', NULL, '[1]'), ('open again after a cancel', gen_random_uuid(), '[1]')) v(site, invoice, settled);
            INSERT INTO categories (id, shop_id, name, normalised_name, parent_id, depth, merged_into_id, sort_order, is_active, created_at, updated_at)
            SELECT v.id::uuid, '{auth.ShopId}', v.name, v.name, v.parent::uuid, v.depth, v.merged::uuid, 0, true, now(), now()
            FROM (VALUES ('00000000-0000-0000-0000-0000000000a1', 'zz top', NULL, 0, NULL),
                         ('00000000-0000-0000-0000-0000000000a2', 'zz old child', '00000000-0000-0000-0000-0000000000a1', 0, NULL),
                         ('00000000-0000-0000-0000-0000000000a3', 'zz grandchild', '00000000-0000-0000-0000-0000000000a2', 2, NULL),
                         ('00000000-0000-0000-0000-0000000000a4', 'zz merged', '00000000-0000-0000-0000-0000000000a1', 0, '00000000-0000-0000-0000-0000000000a1')) v(id, name, parent, depth, merged);
            """);

        // As at a deploy: no shop chosen.
        await RunAsync("SELECT set_config('app.shop_id', '', true)");
        foreach (var sql in new RepairHiddenBackfills().UpOperations.OfType<SqlOperation>())
        {
            await RunAsync(sql.Sql);
        }

        Assert.Equal(0L, await RunAsync("SELECT count(*) FROM challans")); // hidden again afterwards
        await RunAsync($"SELECT set_config('app.shop_id', '{auth.ShopId}', true)");
        Assert.Equal("billed before", await RunAsync("SELECT string_agg(site, ',') FROM challans WHERE closed_at = occurred_at"));
        Assert.Equal(3L, await RunAsync("SELECT count(*) FROM challans WHERE closed_at IS NULL"));
        Assert.Equal("zz grandchild 2,zz merged 0,zz old child 1,zz top 0",
            await RunAsync("SELECT string_agg(name || ' ' || depth, ',' ORDER BY name) FROM categories WHERE name LIKE 'zz %'"));
        await transaction.RollbackAsync();

        async Task<object?> RunAsync(string sql) => await new NpgsqlCommand(sql, connection, transaction).ExecuteScalarAsync();
    }
}
