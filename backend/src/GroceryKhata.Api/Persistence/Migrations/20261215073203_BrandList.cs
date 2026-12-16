using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class BrandList : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "brand_id",
                table: "products",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "brands",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    normalised_name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    merged_into_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_brands", x => x.id);
                    table.UniqueConstraint("AK_brands_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_brands_shop_id_normalised_name",
                table: "brands",
                columns: new[] { "shop_id", "normalised_name" },
                unique: true,
                filter: "merged_into_id IS NULL");

            // One brand per name the shop already typed on its items, joining spellings that differ only by capitals or
            // spaces (the most used spelling wins); every item points at its brand and takes that spelling.
            migrationBuilder.Sql("""
                ALTER TABLE products NO FORCE ROW LEVEL SECURITY;

                INSERT INTO brands (id, shop_id, name, normalised_name, created_at, updated_at)
                SELECT gen_random_uuid(), shop_id, left(name, 80), left(norm, 80), now(), now()
                FROM (
                    SELECT shop_id, lower(regexp_replace(trim(manufacturer), '[[:space:]]+', ' ', 'g')) AS norm,
                           mode() WITHIN GROUP (ORDER BY regexp_replace(trim(manufacturer), '[[:space:]]+', ' ', 'g')) AS name
                    FROM products
                    WHERE manufacturer IS NOT NULL AND trim(manufacturer) <> ''
                    GROUP BY shop_id, lower(regexp_replace(trim(manufacturer), '[[:space:]]+', ' ', 'g'))
                ) g;

                UPDATE products p SET brand_id = b.id, manufacturer = b.name
                FROM brands b
                WHERE b.shop_id = p.shop_id AND b.normalised_name = left(lower(regexp_replace(trim(p.manufacturer), '[[:space:]]+', ' ', 'g')), 80);

                ALTER TABLE products FORCE ROW LEVEL SECURITY;
                """);
            migrationBuilder.EnableShopIsolation("brands");
            migrationBuilder.CreateIndex(name: "IX_products_shop_id_brand_id", table: "products", columns: new[] { "shop_id", "brand_id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(name: "IX_products_shop_id_brand_id", table: "products");
            migrationBuilder.DropTable(
                name: "brands");

            migrationBuilder.DropColumn(
                name: "brand_id",
                table: "products");
        }
    }
}
