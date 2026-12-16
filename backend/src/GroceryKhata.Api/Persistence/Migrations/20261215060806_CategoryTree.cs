using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CategoryTree : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_categories_shop_id_normalised_name",
                table: "categories");

            migrationBuilder.AddColumn<int>(
                name: "depth",
                table: "categories",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "kind",
                table: "categories",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_categories_shop_id_parent_id_normalised_name",
                table: "categories",
                columns: new[] { "shop_id", "parent_id", "normalised_name" },
                unique: true,
                filter: "merged_into_id IS NULL")
                .Annotation("Npgsql:NullsDistinct", false);

            // Groups were at most two deep: those with a parent sit one level down.
            migrationBuilder.Sql("UPDATE categories SET depth = 1 WHERE parent_id IS NOT NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_categories_shop_id_parent_id_normalised_name",
                table: "categories");

            migrationBuilder.DropColumn(
                name: "depth",
                table: "categories");

            migrationBuilder.DropColumn(
                name: "kind",
                table: "categories");

            migrationBuilder.CreateIndex(
                name: "IX_categories_shop_id_normalised_name",
                table: "categories",
                columns: new[] { "shop_id", "normalised_name" },
                unique: true,
                filter: "merged_into_id IS NULL");
        }
    }
}
