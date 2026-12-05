using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PortalSettingsAndHelpers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "portal_settings",
                table: "suppliers",
                type: "jsonb",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "helper_devices",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    supplier_ids = table.Column<Guid[]>(type: "uuid[]", nullable: false),
                    can_report = table.Column<bool>(type: "boolean", nullable: false),
                    code_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    code_expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    key_prefix = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: true),
                    key_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    paired_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    last_used_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_helper_devices", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_helper_devices_code_hash",
                table: "helper_devices",
                column: "code_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_helper_devices_key_hash",
                table: "helper_devices",
                column: "key_hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_helper_devices_shop_id",
                table: "helper_devices",
                column: "shop_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "helper_devices");

            migrationBuilder.DropColumn(
                name: "portal_settings",
                table: "suppliers");
        }
    }
}
