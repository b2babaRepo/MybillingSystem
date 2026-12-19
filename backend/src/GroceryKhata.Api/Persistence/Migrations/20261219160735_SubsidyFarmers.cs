using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SubsidyFarmers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "subsidy_farmers",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    reference_no = table.Column<string>(type: "character varying(70)", maxLength: 70, nullable: false),
                    registration_id = table.Column<string>(type: "character varying(70)", maxLength: 70, nullable: true),
                    name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    district = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    block = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    panchayat = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    village = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    implement = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    make = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    applied_on = table.Column<DateOnly>(type: "date", nullable: true),
                    portal_status = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    scheme = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    newly_selected = table.Column<bool>(type: "boolean", nullable: false),
                    first_import_id = table.Column<Guid>(type: "uuid", nullable: false),
                    listed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    step = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    next_on = table.Column<DateOnly>(type: "date", nullable: true),
                    permit_expires_on = table.Column<DateOnly>(type: "date", nullable: true),
                    lost_reason = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    assigned_to_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    permission_how = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    permission_on = table.Column<DateOnly>(type: "date", nullable: true),
                    do_not_contact = table.Column<bool>(type: "boolean", nullable: false),
                    erased = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_subsidy_farmers", x => x.id);
                    table.UniqueConstraint("AK_subsidy_farmers_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "subsidy_farmer_notes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    farmer_id = table.Column<Guid>(type: "uuid", nullable: false),
                    text = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_subsidy_farmer_notes", x => x.id);
                    table.UniqueConstraint("AK_subsidy_farmer_notes_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_subsidy_farmer_notes_subsidy_farmers_shop_id_farmer_id",
                        columns: x => new { x.shop_id, x.farmer_id },
                        principalTable: "subsidy_farmers",
                        principalColumns: new[] { "shop_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_bill_subsidies_shop_id_application_no",
                table: "bill_subsidies",
                columns: new[] { "shop_id", "application_no" });

            migrationBuilder.CreateIndex(
                name: "IX_subsidy_farmer_notes_shop_id_farmer_id",
                table: "subsidy_farmer_notes",
                columns: new[] { "shop_id", "farmer_id" });

            migrationBuilder.CreateIndex(
                name: "IX_subsidy_farmers_shop_id_panchayat_village",
                table: "subsidy_farmers",
                columns: new[] { "shop_id", "panchayat", "village" });

            migrationBuilder.CreateIndex(
                name: "IX_subsidy_farmers_shop_id_reference_no",
                table: "subsidy_farmers",
                columns: new[] { "shop_id", "reference_no" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_subsidy_farmers_shop_id_registration_id",
                table: "subsidy_farmers",
                columns: new[] { "shop_id", "registration_id" });

            migrationBuilder.EnableShopIsolation("subsidy_farmers", "subsidy_farmer_notes");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "subsidy_farmer_notes");

            migrationBuilder.DropTable(
                name: "subsidy_farmers");

            migrationBuilder.DropIndex(
                name: "IX_bill_subsidies_shop_id_application_no",
                table: "bill_subsidies");
        }
    }
}
