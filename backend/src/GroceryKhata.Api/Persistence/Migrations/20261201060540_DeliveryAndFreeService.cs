using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DeliveryAndFreeService : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "free_service_every_days",
                table: "products",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "free_services",
                table: "products",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "delivered_by_user_id",
                table: "product_serials",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "delivered_on",
                table: "product_serials",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "delivery_checks",
                table: "product_serials",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "delivery_note",
                table: "product_serials",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "free_service_no",
                table: "jobs",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "free_service_every_days",
                table: "products");

            migrationBuilder.DropColumn(
                name: "free_services",
                table: "products");

            migrationBuilder.DropColumn(
                name: "delivered_by_user_id",
                table: "product_serials");

            migrationBuilder.DropColumn(
                name: "delivered_on",
                table: "product_serials");

            migrationBuilder.DropColumn(
                name: "delivery_checks",
                table: "product_serials");

            migrationBuilder.DropColumn(
                name: "delivery_note",
                table: "product_serials");

            migrationBuilder.DropColumn(
                name: "free_service_no",
                table: "jobs");
        }
    }
}
