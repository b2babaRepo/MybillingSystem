using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AiAddOn : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ai_paid_until",
                table: "subscriptions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ai_calls_per_month",
                table: "plans",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "is_add_on",
                table: "plans",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // Plans that gave bill photos before the AI add-on keep 100 AI reads a month; admins change it on the plan.
            migrationBuilder.Sql("UPDATE plans SET ai_calls_per_month = 100 WHERE 'bill_photo' = ANY(feature_keys);");

            migrationBuilder.CreateTable(
                name: "ai_usage_months",
                columns: table => new
                {
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    month = table.Column<int>(type: "integer", nullable: false),
                    calls = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ai_usage_months", x => new { x.shop_id, x.month });
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ai_usage_months");

            migrationBuilder.DropColumn(
                name: "ai_paid_until",
                table: "subscriptions");

            migrationBuilder.DropColumn(
                name: "ai_calls_per_month",
                table: "plans");

            migrationBuilder.DropColumn(
                name: "is_add_on",
                table: "plans");
        }
    }
}
