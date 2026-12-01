using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AdminPhaseAFixes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "totp_failed_count",
                table: "users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "totp_locked_until",
                table: "users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "admin_notices_seen_seq",
                table: "memberships",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            // Each owner starts where their shop was: nothing old shows again as a new notice.
            migrationBuilder.Sql("UPDATE memberships m SET admin_notices_seen_seq = s.admin_notices_seen_seq FROM shops s WHERE s.id = m.shop_id;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "totp_failed_count",
                table: "users");

            migrationBuilder.DropColumn(
                name: "totp_locked_until",
                table: "users");

            migrationBuilder.DropColumn(
                name: "admin_notices_seen_seq",
                table: "memberships");
        }
    }
}
