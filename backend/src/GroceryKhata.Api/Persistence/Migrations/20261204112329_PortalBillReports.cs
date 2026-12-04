using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PortalBillReports : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "company_bill_reports",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    supplier_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_id = table.Column<Guid>(type: "uuid", nullable: false),
                    status = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    portal_trn_no = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    portal_amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    sent_amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    reported_on = table.Column<DateOnly>(type: "date", nullable: true),
                    by_user_id = table.Column<Guid>(type: "uuid", nullable: true),
                    note = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_bill_reports", x => x.id);
                    table.UniqueConstraint("AK_company_bill_reports_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_company_bill_reports_shop_id_bill_id",
                table: "company_bill_reports",
                columns: new[] { "shop_id", "bill_id" });

            migrationBuilder.CreateIndex(
                name: "IX_company_bill_reports_shop_id_supplier_id_bill_id",
                table: "company_bill_reports",
                columns: new[] { "shop_id", "supplier_id", "bill_id" },
                unique: true);

            // Bills already ticked on a claim's portal check carry over as reported to that claim's company. Shop
            // isolation hides every row from a session with no shop, the owner too while it is forced: lift it for the
            // copy, and isolate the new table only after.
            migrationBuilder.Sql("""
                ALTER TABLE company_claim_bills NO FORCE ROW LEVEL SECURITY;
                ALTER TABLE company_claims NO FORCE ROW LEVEL SECURITY;
                INSERT INTO company_bill_reports (id, shop_id, supplier_id, bill_id, status, portal_amount, reported_on, created_at, updated_at)
                SELECT DISTINCT ON (cb.shop_id, c.supplier_id, cb.bill_id)
                       gen_random_uuid(), cb.shop_id, c.supplier_id, cb.bill_id, 'reported', cb.portal_amount, cb.entered_on, cb.created_at, cb.updated_at
                FROM company_claim_bills cb
                JOIN company_claims c ON c.id = cb.claim_id
                WHERE cb.entered_on IS NOT NULL
                ORDER BY cb.shop_id, c.supplier_id, cb.bill_id, cb.updated_at DESC;
                ALTER TABLE company_claims FORCE ROW LEVEL SECURITY;
                """);

            migrationBuilder.EnableShopIsolation("company_bill_reports");

            migrationBuilder.DropTable(
                name: "company_claim_bills");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "company_bill_reports");

            migrationBuilder.CreateTable(
                name: "company_claim_bills",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    entered_on = table.Column<DateOnly>(type: "date", nullable: true),
                    portal_amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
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
    }
}
