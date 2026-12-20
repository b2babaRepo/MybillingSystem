using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddVariantTypeNames : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // "If not exists": a development database that tried this out under an earlier migration has them already.
            migrationBuilder.Sql("ALTER TABLE products ADD COLUMN IF NOT EXISTS size_label text, ADD COLUMN IF NOT EXISTS colour_label text;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "colour_label",
                table: "products");

            migrationBuilder.DropColumn(
                name: "size_label",
                table: "products");
        }
    }
}
