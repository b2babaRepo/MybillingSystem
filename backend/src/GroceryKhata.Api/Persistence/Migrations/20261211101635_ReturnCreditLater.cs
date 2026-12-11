using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ReturnCreditLater : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "credit_id",
                table: "sale_returns",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "credit_later",
                table: "sale_returns",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "credited_at",
                table: "sale_returns",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "credit_id",
                table: "sale_returns");

            migrationBuilder.DropColumn(
                name: "credit_later",
                table: "sale_returns");

            migrationBuilder.DropColumn(
                name: "credited_at",
                table: "sale_returns");
        }
    }
}
