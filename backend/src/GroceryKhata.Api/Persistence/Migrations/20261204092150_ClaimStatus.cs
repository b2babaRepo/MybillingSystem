using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ClaimStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "approved_amount",
                table: "company_claims",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "credit_note_no",
                table: "company_claims",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "raised_on",
                table: "company_claims",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "received_amount",
                table: "company_claims",
                type: "numeric(14,2)",
                precision: 14,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "reject_reason",
                table: "company_claims",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "settled_on",
                table: "company_claims",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "company_claim_events",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_id = table.Column<Guid>(type: "uuid", nullable: false),
                    kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    step = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    note = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    on = table.Column<DateOnly>(type: "date", nullable: false),
                    by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_claim_events", x => x.id);
                    table.UniqueConstraint("AK_company_claim_events_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_company_claim_events_company_claims_claim_id",
                        column: x => x.claim_id,
                        principalTable: "company_claims",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_company_claims_shop_id_status",
                table: "company_claims",
                columns: new[] { "shop_id", "status" });

            migrationBuilder.CreateIndex(
                name: "IX_company_claim_events_claim_id",
                table: "company_claim_events",
                column: "claim_id");

            migrationBuilder.EnableShopIsolation("company_claim_events");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "company_claim_events");

            migrationBuilder.DropIndex(
                name: "IX_company_claims_shop_id_status",
                table: "company_claims");

            migrationBuilder.DropColumn(
                name: "approved_amount",
                table: "company_claims");

            migrationBuilder.DropColumn(
                name: "credit_note_no",
                table: "company_claims");

            migrationBuilder.DropColumn(
                name: "raised_on",
                table: "company_claims");

            migrationBuilder.DropColumn(
                name: "received_amount",
                table: "company_claims");

            migrationBuilder.DropColumn(
                name: "reject_reason",
                table: "company_claims");

            migrationBuilder.DropColumn(
                name: "settled_on",
                table: "company_claims");
        }
    }
}
