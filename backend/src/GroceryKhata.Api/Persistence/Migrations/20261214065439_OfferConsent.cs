using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class OfferConsent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "offer_consent_at",
                table: "customers",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "purpose",
                table: "customer_consents",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "reminders");

            migrationBuilder.AddColumn<string>(
                name: "source",
                table: "customer_consents",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "shop");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "offer_consent_at",
                table: "customers");

            migrationBuilder.DropColumn(
                name: "purpose",
                table: "customer_consents");

            migrationBuilder.DropColumn(
                name: "source",
                table: "customer_consents");
        }
    }
}
