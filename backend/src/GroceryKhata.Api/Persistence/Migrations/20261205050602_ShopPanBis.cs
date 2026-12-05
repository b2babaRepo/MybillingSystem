using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ShopPanBis : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "bis_no",
                table: "print_looks",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "pan",
                table: "print_looks",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "bis_no",
                table: "print_looks");

            migrationBuilder.DropColumn(
                name: "pan",
                table: "print_looks");
        }
    }
}
