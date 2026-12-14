using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class HotelRooms : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "stay_id",
                table: "table_orders",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "checked_out_at",
                table: "stays",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "gst_rate",
                table: "stay_charges",
                type: "numeric(5,2)",
                precision: 5,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "hsn_code",
                table: "stay_charges",
                type: "character varying(8)",
                maxLength: 8,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "product_id",
                table: "stay_charges",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "quantity",
                table: "stay_charges",
                type: "numeric(12,3)",
                precision: 12,
                scale: 3,
                nullable: false,
                defaultValue: 1m);

            migrationBuilder.AddColumn<Guid>(
                name: "table_order_id",
                table: "stay_charges",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "restaurant_premises",
                table: "shops",
                type: "character varying(15)",
                maxLength: 15,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "housekeeping",
                table: "rooms",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Clean");

            migrationBuilder.AddColumn<string>(
                name: "housekeeping_note",
                table: "rooms",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "stay_guests",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    stay_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    id_type = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    id_last4 = table.Column<string>(type: "character varying(4)", maxLength: 4, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_stay_guests", x => x.id);
                    table.UniqueConstraint("AK_stay_guests_shop_id_id", x => new { x.shop_id, x.id });
                    table.ForeignKey(
                        name: "FK_stay_guests_stays_stay_id",
                        column: x => x.stay_id,
                        principalTable: "stays",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_stay_guests_stay_id",
                table: "stay_guests",
                column: "stay_id");

            // Shop-owned: row-level security as the second guard (see the Initial migration).
            migrationBuilder.Sql("""
                ALTER TABLE stay_guests ENABLE ROW LEVEL SECURITY;
                ALTER TABLE stay_guests FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON stay_guests
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "stay_guests");

            migrationBuilder.DropColumn(
                name: "stay_id",
                table: "table_orders");

            migrationBuilder.DropColumn(
                name: "checked_out_at",
                table: "stays");

            migrationBuilder.DropColumn(
                name: "gst_rate",
                table: "stay_charges");

            migrationBuilder.DropColumn(
                name: "hsn_code",
                table: "stay_charges");

            migrationBuilder.DropColumn(
                name: "product_id",
                table: "stay_charges");

            migrationBuilder.DropColumn(
                name: "quantity",
                table: "stay_charges");

            migrationBuilder.DropColumn(
                name: "table_order_id",
                table: "stay_charges");

            migrationBuilder.DropColumn(
                name: "restaurant_premises",
                table: "shops");

            migrationBuilder.DropColumn(
                name: "housekeeping",
                table: "rooms");

            migrationBuilder.DropColumn(
                name: "housekeeping_note",
                table: "rooms");
        }
    }
}
