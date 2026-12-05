using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PrintPartsAccent : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "accent",
                table: "print_looks",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "hidden_parts",
                table: "print_looks",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "accent",
                table: "print_looks");

            migrationBuilder.DropColumn(
                name: "hidden_parts",
                table: "print_looks");
        }
    }
}
