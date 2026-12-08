using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InfluencerTokens : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "kind",
                table: "painters",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "painter");

            migrationBuilder.AddColumn<string>(
                name: "token_brand",
                table: "painter_payouts",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "token_count",
                table: "painter_payouts",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "kind", table: "painters");
            migrationBuilder.DropColumn(name: "token_brand", table: "painter_payouts");
            migrationBuilder.DropColumn(name: "token_count", table: "painter_payouts");
        }
    }
}
