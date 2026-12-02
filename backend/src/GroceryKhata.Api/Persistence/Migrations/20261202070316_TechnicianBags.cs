using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class TechnicianBags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "technician_user_id",
                table: "godowns",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "godown_counts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    godown_id = table.Column<Guid>(type: "uuid", nullable: false),
                    counted_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    counted_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    lines = table.Column<string>(type: "jsonb", nullable: false),
                    short_items = table.Column<int>(type: "integer", nullable: false),
                    short_value = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_godown_counts", x => x.id);
                    table.UniqueConstraint("AK_godown_counts_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_godown_counts_shop_id_godown_id_counted_at",
                table: "godown_counts",
                columns: new[] { "shop_id", "godown_id", "counted_at" });

            // Each shop sees only its own counts (row-level security, like the shop's other tables).
            migrationBuilder.Sql("""
                ALTER TABLE godown_counts ENABLE ROW LEVEL SECURITY;
                ALTER TABLE godown_counts FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON godown_counts
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "godown_counts");

            migrationBuilder.DropColumn(
                name: "technician_user_id",
                table: "godowns");
        }
    }
}
