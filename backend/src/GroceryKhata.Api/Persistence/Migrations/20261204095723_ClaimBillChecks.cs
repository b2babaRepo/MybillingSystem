using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ClaimBillChecks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "company_claim_bills",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_id = table.Column<Guid>(type: "uuid", nullable: false),
                    entered_on = table.Column<DateOnly>(type: "date", nullable: true),
                    portal_amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_claim_bills", x => x.id);
                    table.UniqueConstraint("AK_company_claim_bills_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_company_claim_bills_company_claims_claim_id",
                        column: x => x.claim_id,
                        principalTable: "company_claims",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_company_claim_bills_claim_id",
                table: "company_claim_bills",
                column: "claim_id");

            migrationBuilder.CreateIndex(
                name: "IX_company_claim_bills_shop_id_claim_id_bill_id",
                table: "company_claim_bills",
                columns: new[] { "shop_id", "claim_id", "bill_id" },
                unique: true);

            migrationBuilder.EnableShopIsolation("company_claim_bills");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "company_claim_bills");
        }
    }
}
