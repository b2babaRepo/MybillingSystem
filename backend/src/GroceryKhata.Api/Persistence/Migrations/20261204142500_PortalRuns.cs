using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PortalRuns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "portal_runs",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    supplier_id = table.Column<Guid>(type: "uuid", nullable: false),
                    helper_device_id = table.Column<Guid>(type: "uuid", nullable: false),
                    started_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ended_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    test_mode = table.Column<bool>(type: "boolean", nullable: false),
                    helper_version = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    stopped_because = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_portal_runs", x => x.id);
                    table.UniqueConstraint("AK_portal_runs_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "portal_run_items",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    run_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_id = table.Column<Guid>(type: "uuid", nullable: false),
                    result = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    portal_trn_no = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    stop = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_portal_run_items", x => x.id);
                    table.UniqueConstraint("AK_portal_run_items_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_portal_run_items_portal_runs_run_id",
                        column: x => x.run_id,
                        principalTable: "portal_runs",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_portal_run_items_run_id",
                table: "portal_run_items",
                column: "run_id");

            migrationBuilder.CreateIndex(
                name: "IX_portal_run_items_shop_id_run_id",
                table: "portal_run_items",
                columns: new[] { "shop_id", "run_id" });

            migrationBuilder.CreateIndex(
                name: "IX_portal_runs_shop_id_supplier_id_started_at",
                table: "portal_runs",
                columns: new[] { "shop_id", "supplier_id", "started_at" });

            migrationBuilder.EnableShopIsolation("portal_runs");
            migrationBuilder.EnableShopIsolation("portal_run_items");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "portal_run_items");

            migrationBuilder.DropTable(
                name: "portal_runs");
        }
    }
}
