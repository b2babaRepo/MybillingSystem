using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CompanyClaims : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "company_claims",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    supplier_id = table.Column<Guid>(type: "uuid", nullable: false),
                    number = table.Column<int>(type: "integer", nullable: false),
                    financial_year = table.Column<string>(type: "character varying(7)", maxLength: 7, nullable: false),
                    from = table.Column<DateOnly>(type: "date", nullable: false),
                    to = table.Column<DateOnly>(type: "date", nullable: false),
                    company_ref = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    note = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    created_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_claims", x => x.id);
                    table.UniqueConstraint("AK_company_claims_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "company_claim_lines",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_id = table.Column<Guid>(type: "uuid", nullable: false),
                    bill_line_no = table.Column<int>(type: "integer", nullable: false),
                    bill_no = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    bill_date = table.Column<DateOnly>(type: "date", nullable: false),
                    customer = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    product_id = table.Column<Guid>(type: "uuid", nullable: false),
                    item_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    code = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    rule_id = table.Column<Guid>(type: "uuid", nullable: false),
                    rule_name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    rate = table.Column<decimal>(type: "numeric(14,4)", precision: 14, scale: 4, nullable: false),
                    quantity = table.Column<decimal>(type: "numeric(12,3)", precision: 12, scale: 3, nullable: false),
                    dp = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    list_price = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    difference = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    claimed_amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    margin_percent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: true),
                    margin_amount = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: true),
                    free_quantity = table.Column<decimal>(type: "numeric(12,3)", precision: 12, scale: 3, nullable: true),
                    claim = table.Column<decimal>(type: "numeric(14,2)", precision: 14, scale: 2, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_company_claim_lines", x => x.id);
                    table.UniqueConstraint("AK_company_claim_lines_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_company_claim_lines_company_claims_claim_id",
                        column: x => x.claim_id,
                        principalTable: "company_claims",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_company_claim_lines_claim_id",
                table: "company_claim_lines",
                column: "claim_id");

            migrationBuilder.CreateIndex(
                name: "IX_company_claim_lines_shop_id_bill_id_bill_line_no_rule_id",
                table: "company_claim_lines",
                columns: new[] { "shop_id", "bill_id", "bill_line_no", "rule_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_company_claims_shop_id_financial_year_number",
                table: "company_claims",
                columns: new[] { "shop_id", "financial_year", "number" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_company_claims_shop_id_supplier_id",
                table: "company_claims",
                columns: new[] { "shop_id", "supplier_id" });

            // claim_rules came in the migration before without it.
            migrationBuilder.EnableShopIsolation("company_claims", "company_claim_lines", "claim_rules");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP POLICY IF EXISTS shop_isolation ON claim_rules;
                ALTER TABLE claim_rules NO FORCE ROW LEVEL SECURITY;
                ALTER TABLE claim_rules DISABLE ROW LEVEL SECURITY;
                """);

            migrationBuilder.DropTable(
                name: "company_claim_lines");

            migrationBuilder.DropTable(
                name: "company_claims");
        }
    }
}
