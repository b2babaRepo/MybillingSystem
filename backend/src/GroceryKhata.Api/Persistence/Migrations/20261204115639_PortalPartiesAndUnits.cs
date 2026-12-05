using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PortalPartiesAndUnits : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "portal_factor",
                table: "supplier_items",
                type: "numeric(12,4)",
                precision: 12,
                scale: 4,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "portal_uom",
                table: "supplier_items",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "company_parties",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    supplier_id = table.Column<Guid>(type: "uuid", nullable: false),
                    customer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    portal_name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    portal_code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    portal_gstin = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: true),
                    approved = table.Column<bool>(type: "boolean", nullable: false),
                    last_used_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_parties", x => x.id);
                    table.UniqueConstraint("AK_company_parties_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_company_parties_shop_id_supplier_id_customer_id",
                table: "company_parties",
                columns: new[] { "shop_id", "supplier_id", "customer_id" },
                unique: true);

            migrationBuilder.EnableShopIsolation("company_parties");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "company_parties");

            migrationBuilder.DropColumn(
                name: "portal_factor",
                table: "supplier_items");

            migrationBuilder.DropColumn(
                name: "portal_uom",
                table: "supplier_items");
        }
    }
}
