using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SaleDispatches : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "sale_dispatches",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    doc = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    doc_id = table.Column<Guid>(type: "uuid", nullable: false),
                    mode = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    status = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    transporter = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    lr_no = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    vehicle_no = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    eway_bill_no = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: true),
                    eway_valid_until = table.Column<DateOnly>(type: "date", nullable: true),
                    freight = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: true),
                    freight_terms = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: true),
                    recipient_name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    recipient_phone = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: true),
                    dispatched_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    delivered_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    updated_by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_sale_dispatches", x => x.id);
                    table.UniqueConstraint("AK_sale_dispatches_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_sale_dispatches_shop_id_doc_doc_id",
                table: "sale_dispatches",
                columns: new[] { "shop_id", "doc", "doc_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_sale_dispatches_shop_id_status",
                table: "sale_dispatches",
                columns: new[] { "shop_id", "status" });

            // Each shop sees only its own dispatches (row-level security, like the shop's other tables).
            migrationBuilder.Sql("""
                ALTER TABLE sale_dispatches ENABLE ROW LEVEL SECURITY;
                ALTER TABLE sale_dispatches FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON sale_dispatches
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "sale_dispatches");
        }
    }
}
