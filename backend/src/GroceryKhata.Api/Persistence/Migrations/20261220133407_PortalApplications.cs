using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PortalApplications : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string[]>(
                name: "farmer_areas",
                table: "shops",
                type: "text[]",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "portal_applications",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    reference_no = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    registration_id = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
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
                    listed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_portal_applications", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_portal_applications_district_block",
                table: "portal_applications",
                columns: new[] { "district", "block" });

            migrationBuilder.CreateIndex(
                name: "IX_portal_applications_reference_no",
                table: "portal_applications",
                column: "reference_no",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "portal_applications");

            migrationBuilder.DropColumn(
                name: "farmer_areas",
                table: "shops");
        }
    }
}
