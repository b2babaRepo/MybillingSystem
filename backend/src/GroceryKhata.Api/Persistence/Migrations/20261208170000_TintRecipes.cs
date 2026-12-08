using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class TintRecipes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "tint_recipe_lines",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    shade = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    colourant_id = table.Column<Guid>(type: "uuid", nullable: false),
                    per_litre = table.Column<decimal>(type: "numeric(10,3)", precision: 10, scale: 3, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tint_recipe_lines", x => x.id);
                    table.UniqueConstraint("AK_tint_recipe_lines_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_tint_recipe_lines_shop_id_shade_colourant_id",
                table: "tint_recipe_lines",
                columns: new[] { "shop_id", "shade", "colourant_id" },
                unique: true);

            // Each shop sees only its own recipes (row-level security, like the shop's other tables).
            migrationBuilder.Sql("""
                ALTER TABLE tint_recipe_lines ENABLE ROW LEVEL SECURITY;
                ALTER TABLE tint_recipe_lines FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON tint_recipe_lines
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "tint_recipe_lines");
        }
    }
}
