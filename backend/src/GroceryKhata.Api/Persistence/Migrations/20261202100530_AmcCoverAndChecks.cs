using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AmcCoverAndChecks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "accuracy_checks",
                table: "amcs",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "cover",
                table: "amcs",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Comprehensive");

            migrationBuilder.CreateTable(
                name: "accuracy_checks",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    amc_id = table.Column<Guid>(type: "uuid", nullable: false),
                    job_id = table.Column<Guid>(type: "uuid", nullable: true),
                    checked_on = table.Column<DateOnly>(type: "date", nullable: false),
                    notes_run = table.Column<int>(type: "integer", nullable: false),
                    count_errors = table.Column<int>(type: "integer", nullable: false),
                    fakes_run = table.Column<int>(type: "integer", nullable: false),
                    fakes_caught = table.Column<int>(type: "integer", nullable: false),
                    passed = table.Column<bool>(type: "boolean", nullable: false),
                    note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    checked_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_accuracy_checks", x => x.id);
                    table.UniqueConstraint("AK_accuracy_checks_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_accuracy_checks_shop_id_amc_id_checked_on",
                table: "accuracy_checks",
                columns: new[] { "shop_id", "amc_id", "checked_on" });

            // Each shop sees only its own checks (row-level security, like the shop's other tables).
            migrationBuilder.Sql("""
                ALTER TABLE accuracy_checks ENABLE ROW LEVEL SECURITY;
                ALTER TABLE accuracy_checks FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON accuracy_checks
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "accuracy_checks");

            migrationBuilder.DropColumn(
                name: "accuracy_checks",
                table: "amcs");

            migrationBuilder.DropColumn(
                name: "cover",
                table: "amcs");
        }
    }
}
