using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ChallanPartialAndBack : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "closed_at",
                table: "challans",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "settled",
                table: "challans",
                type: "text",
                nullable: false,
                defaultValue: "[]");
            // Challans billed before this change were billed in full.
            migrationBuilder.Sql("UPDATE challans SET closed_at = occurred_at WHERE invoice_id IS NOT NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "closed_at",
                table: "challans");

            migrationBuilder.DropColumn(
                name: "settled",
                table: "challans");
        }
    }
}
