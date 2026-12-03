using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RepeatBills : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "repeat_bills",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    customer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    lines = table.Column<string>(type: "jsonb", nullable: false),
                    every = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    day = table.Column<int>(type: "integer", nullable: false),
                    on_khata = table.Column<bool>(type: "boolean", nullable: false),
                    note = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    next_due = table.Column<DateOnly>(type: "date", nullable: false),
                    last_bill_id = table.Column<Guid>(type: "uuid", nullable: true),
                    last_billed_on = table.Column<DateOnly>(type: "date", nullable: true),
                    stopped_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_repeat_bills", x => x.id);
                    table.UniqueConstraint("AK_repeat_bills_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_repeat_bills_shop_id_next_due",
                table: "repeat_bills",
                columns: new[] { "shop_id", "next_due" });

            migrationBuilder.EnableShopIsolation("repeat_bills");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "repeat_bills");
        }
    }
}
