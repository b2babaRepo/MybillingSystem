using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CustomerInterest : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "interest_posted_to",
                table: "customers",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "interest_rate",
                table: "customers",
                type: "numeric(5,2)",
                precision: 5,
                scale: 2,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "interest_posted_to",
                table: "customers");

            migrationBuilder.DropColumn(
                name: "interest_rate",
                table: "customers");
        }
    }
}
