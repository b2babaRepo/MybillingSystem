using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ClaimPricesPerItem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "default_margin_percent",
                table: "suppliers",
                type: "numeric(5,2)",
                precision: 5,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "claim_from",
                table: "supplier_items",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "claim_to",
                table: "supplier_items",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "dp",
                table: "supplier_items",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "list_price",
                table: "supplier_items",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "margin_percent",
                table: "supplier_items",
                type: "numeric(5,2)",
                precision: 5,
                scale: 2,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "default_margin_percent",
                table: "suppliers");

            migrationBuilder.DropColumn(
                name: "claim_from",
                table: "supplier_items");

            migrationBuilder.DropColumn(
                name: "claim_to",
                table: "supplier_items");

            migrationBuilder.DropColumn(
                name: "dp",
                table: "supplier_items");

            migrationBuilder.DropColumn(
                name: "list_price",
                table: "supplier_items");

            migrationBuilder.DropColumn(
                name: "margin_percent",
                table: "supplier_items");
        }
    }
}
