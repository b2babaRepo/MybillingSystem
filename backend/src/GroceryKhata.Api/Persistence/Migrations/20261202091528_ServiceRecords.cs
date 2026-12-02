using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ServiceRecords : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "product_serial_id",
                table: "warranty_claims",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "installed_on",
                table: "product_serials",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "new_part_serial",
                table: "job_entries",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "old_part_serial",
                table: "job_entries",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "old_part_status",
                table: "job_entries",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "None");

            migrationBuilder.AddColumn<DateOnly>(
                name: "part_warranty_until",
                table: "job_entries",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "job_intakes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    job_id = table.Column<Guid>(type: "uuid", nullable: false),
                    seal_intact = table.Column<bool>(type: "boolean", nullable: true),
                    sticker_intact = table.Column<bool>(type: "boolean", nullable: true),
                    physical_damage = table.Column<bool>(type: "boolean", nullable: false),
                    liquid_damage = table.Column<bool>(type: "boolean", nullable: false),
                    burn_marks = table.Column<bool>(type: "boolean", nullable: false),
                    opened_elsewhere = table.Column<bool>(type: "boolean", nullable: false),
                    note = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    brought_by_phone = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    buyer_matched = table.Column<bool>(type: "boolean", nullable: true),
                    decision = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: true),
                    decision_reason = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    decided_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    decided_by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_job_intakes", x => x.id);
                    table.UniqueConstraint("AK_job_intakes_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "serial_events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    product_serial_id = table.Column<Guid>(type: "uuid", nullable: false),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    detail = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_serial_events", x => x.id);
                    table.UniqueConstraint("AK_serial_events_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "job_intake_photos",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    intake_id = table.Column<Guid>(type: "uuid", nullable: false),
                    content_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    data = table.Column<byte[]>(type: "bytea", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_job_intake_photos", x => x.id);
                    table.UniqueConstraint("AK_job_intake_photos_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_job_intake_photos_job_intakes_intake_id",
                        column: x => x.intake_id,
                        principalTable: "job_intakes",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_job_intake_photos_intake_id",
                table: "job_intake_photos",
                column: "intake_id");

            migrationBuilder.CreateIndex(
                name: "IX_job_intakes_shop_id_job_id",
                table: "job_intakes",
                columns: new[] { "shop_id", "job_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_serial_events_shop_id_product_serial_id",
                table: "serial_events",
                columns: new[] { "shop_id", "product_serial_id" });

            // Each shop sees only its own records (row-level security, like the shop's other tables).
            migrationBuilder.Sql("""
                ALTER TABLE serial_events ENABLE ROW LEVEL SECURITY;
                ALTER TABLE serial_events FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON serial_events
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                ALTER TABLE job_intakes ENABLE ROW LEVEL SECURITY;
                ALTER TABLE job_intakes FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON job_intakes
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                ALTER TABLE job_intake_photos ENABLE ROW LEVEL SECURITY;
                ALTER TABLE job_intake_photos FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON job_intake_photos
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "job_intake_photos");

            migrationBuilder.DropTable(
                name: "serial_events");

            migrationBuilder.DropTable(
                name: "job_intakes");

            migrationBuilder.DropColumn(
                name: "product_serial_id",
                table: "warranty_claims");

            migrationBuilder.DropColumn(
                name: "installed_on",
                table: "product_serials");

            migrationBuilder.DropColumn(
                name: "new_part_serial",
                table: "job_entries");

            migrationBuilder.DropColumn(
                name: "old_part_serial",
                table: "job_entries");

            migrationBuilder.DropColumn(
                name: "old_part_status",
                table: "job_entries");

            migrationBuilder.DropColumn(
                name: "part_warranty_until",
                table: "job_entries");
        }
    }
}
