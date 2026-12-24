using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class JewelleryLotDifference : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "billed_pieces",
                table: "jewellery_lots",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "difference_reason",
                table: "jewellery_lots",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "tagged_gross",
                table: "jewellery_lots",
                type: "numeric(10,3)",
                precision: 10,
                scale: 3,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "billed_pieces",
                table: "jewellery_lots");

            migrationBuilder.DropColumn(
                name: "difference_reason",
                table: "jewellery_lots");

            migrationBuilder.DropColumn(
                name: "tagged_gross",
                table: "jewellery_lots");
        }
    }
}
