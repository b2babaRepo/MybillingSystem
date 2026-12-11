using GroceryKhata.Api.Persistence;
﻿using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class JewelleryLots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "cost",
                table: "jewellery_pieces",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "lot_id",
                table: "jewellery_pieces",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "jewellery_lots",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    number = table.Column<int>(type: "integer", nullable: false),
                    supplier_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_no = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    bill_date = table.Column<DateOnly>(type: "date", nullable: false),
                    metal = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    purity = table.Column<int>(type: "integer", nullable: false),
                    gross = table.Column<decimal>(type: "numeric(10,3)", precision: 10, scale: 3, nullable: false),
                    fine = table.Column<decimal>(type: "numeric(10,3)", precision: 10, scale: 3, nullable: false),
                    cost = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    gst_percent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    gst = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    total = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    created_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_jewellery_lots", x => x.id);
                    table.UniqueConstraint("AK_jewellery_lots_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_jewellery_pieces_shop_id_lot_id",
                table: "jewellery_pieces",
                columns: new[] { "shop_id", "lot_id" });

            migrationBuilder.CreateIndex(
                name: "IX_jewellery_lots_shop_id_number",
                table: "jewellery_lots",
                columns: new[] { "shop_id", "number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_jewellery_lots_shop_id_supplier_id",
                table: "jewellery_lots",
                columns: new[] { "shop_id", "supplier_id" });

            migrationBuilder.EnableShopIsolation("jewellery_lots");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "jewellery_lots");

            migrationBuilder.DropIndex(
                name: "IX_jewellery_pieces_shop_id_lot_id",
                table: "jewellery_pieces");

            migrationBuilder.DropColumn(
                name: "cost",
                table: "jewellery_pieces");

            migrationBuilder.DropColumn(
                name: "lot_id",
                table: "jewellery_pieces");
        }
    }
}
