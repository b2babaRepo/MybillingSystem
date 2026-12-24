using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class JewelleryLotTagLater : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "item",
                table: "jewellery_lots",
                type: "character varying(80)",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "tags_done_at",
                table: "jewellery_lots",
                type: "timestamp with time zone",
                nullable: true);

            // Lots entered before this were tagged in full as they were saved. Row security is lifted for the one update:
            // a migration runs for no shop, so with it on not a single lot would change.
            migrationBuilder.Sql("""
                ALTER TABLE jewellery_lots NO FORCE ROW LEVEL SECURITY;
                UPDATE jewellery_lots SET tags_done_at = created_at;
                ALTER TABLE jewellery_lots FORCE ROW LEVEL SECURITY;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "item",
                table: "jewellery_lots");

            migrationBuilder.DropColumn(
                name: "tags_done_at",
                table: "jewellery_lots");
        }
    }
}
