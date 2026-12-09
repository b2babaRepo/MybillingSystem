using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class OfferLimitsAndNoOffers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "max_qty",
                table: "sale_offers",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "no_offers",
                table: "products",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "max_qty",
                table: "sale_offers");

            migrationBuilder.DropColumn(
                name: "no_offers",
                table: "products");
        }
    }
}
