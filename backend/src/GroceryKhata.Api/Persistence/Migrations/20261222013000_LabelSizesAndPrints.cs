using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class LabelSizesAndPrints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "label_prints",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    by_user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    design = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    paper = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    labels = table.Column<int>(type: "integer", nullable: false),
                    lines = table.Column<string>(type: "jsonb", nullable: false),
                    setup = table.Column<string>(type: "jsonb", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_label_prints", x => x.id);
                    table.UniqueConstraint("AK_label_prints_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateTable(
                name: "label_sizes",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    roll = table.Column<bool>(type: "boolean", nullable: false),
                    width = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    height = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    across = table.Column<int>(type: "integer", nullable: false),
                    down = table.Column<int>(type: "integer", nullable: false),
                    top = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    left = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    gap_x = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    gap_y = table.Column<decimal>(type: "numeric(5,1)", precision: 5, scale: 1, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_label_sizes", x => x.id);
                    table.UniqueConstraint("AK_label_sizes_shop_id_id", x => new { x.shop_id, x.id });
                });

            migrationBuilder.CreateIndex(
                name: "IX_label_prints_shop_id_created_at",
                table: "label_prints",
                columns: new[] { "shop_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "IX_label_sizes_shop_id_name",
                table: "label_sizes",
                columns: new[] { "shop_id", "name" },
                unique: true);

            // Each shop sees only its own (row-level security, like the shop's other tables).
            migrationBuilder.Sql("""
                ALTER TABLE label_prints ENABLE ROW LEVEL SECURITY;
                ALTER TABLE label_prints FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON label_prints
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                ALTER TABLE label_sizes ENABLE ROW LEVEL SECURITY;
                ALTER TABLE label_sizes FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON label_sizes
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "label_prints");

            migrationBuilder.DropTable(
                name: "label_sizes");
        }
    }
}
