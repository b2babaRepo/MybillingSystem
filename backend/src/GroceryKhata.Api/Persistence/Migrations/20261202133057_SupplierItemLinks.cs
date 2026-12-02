using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SupplierItemLinks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "supplier_item_links",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    supplier_id = table.Column<Guid>(type: "uuid", nullable: false),
                    read_key = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    product_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_supplier_item_links", x => x.id);
                    table.UniqueConstraint("AK_supplier_item_links_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_supplier_item_links_products_shop_id_product_id",
                        columns: x => new { x.shop_id, x.product_id },
                        principalTable: "products",
                        principalColumns: new[] { "shop_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_supplier_item_links_suppliers_shop_id_supplier_id",
                        columns: x => new { x.shop_id, x.supplier_id },
                        principalTable: "suppliers",
                        principalColumns: new[] { "shop_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_supplier_item_links_shop_id_product_id",
                table: "supplier_item_links",
                columns: new[] { "shop_id", "product_id" });

            migrationBuilder.CreateIndex(
                name: "IX_supplier_item_links_shop_id_supplier_id_read_key",
                table: "supplier_item_links",
                columns: new[] { "shop_id", "supplier_id", "read_key" },
                unique: true);

            // Each shop sees only its own supplier memory.
            migrationBuilder.EnableShopIsolation("supplier_item_links");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "supplier_item_links");
        }
    }
}
