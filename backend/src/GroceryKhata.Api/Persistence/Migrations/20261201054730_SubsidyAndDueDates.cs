using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SubsidyAndDueDates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "due_on",
                table: "bills",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "bill_subsidies",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_id = table.Column<Guid>(type: "uuid", nullable: false),
                    scheme = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    application_no = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    farmer_name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    subsidy_amount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    status_on = table.Column<DateOnly>(type: "date", nullable: false),
                    note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bill_subsidies", x => x.id);
                    table.UniqueConstraint("AK_bill_subsidies_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_bill_subsidies_shop_id_bill_id",
                table: "bill_subsidies",
                columns: new[] { "shop_id", "bill_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_bill_subsidies_shop_id_status",
                table: "bill_subsidies",
                columns: new[] { "shop_id", "status" });

            migrationBuilder.EnableShopIsolation("bill_subsidies");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "bill_subsidies");

            migrationBuilder.DropColumn(
                name: "due_on",
                table: "bills");
        }
    }
}
