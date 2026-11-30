using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ShopAdminNotices : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "admin_notices_seen_seq",
                table: "shops",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            // Shops already open start with nothing unread: only changes from now on show as notices.
            migrationBuilder.Sql("UPDATE shops SET admin_notices_seen_seq = coalesce((SELECT max(seq) FROM platform_activities), 0);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "admin_notices_seen_seq",
                table: "shops");
        }
    }
}
