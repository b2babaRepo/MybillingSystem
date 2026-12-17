using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class EstimateSiteAndPhone : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "party_phone",
                table: "estimates",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "site",
                table: "estimates",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "party_phone",
                table: "estimates");

            migrationBuilder.DropColumn(
                name: "site",
                table: "estimates");
        }
    }
}
