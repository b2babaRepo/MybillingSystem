using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class JewelleryPiecePhotos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "photo_at",
                table: "jewellery_pieces",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "jewellery_piece_photos",
                columns: table => new
                {
                    piece_id = table.Column<Guid>(type: "uuid", nullable: false),
                    shop_id = table.Column<Guid>(type: "uuid", nullable: false),
                    content_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    data = table.Column<byte[]>(type: "bytea", nullable: false),
                    thumb_type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    thumb_data = table.Column<byte[]>(type: "bytea", nullable: true),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_jewellery_piece_photos", x => x.piece_id);
                    table.ForeignKey(
                        name: "FK_jewellery_piece_photos_jewellery_pieces_piece_id",
                        column: x => x.piece_id,
                        principalTable: "jewellery_pieces",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_jewellery_piece_photos_shop_id",
                table: "jewellery_piece_photos",
                column: "shop_id");

            // Each shop sees only its own photos (row-level security, like the shop's other tables).
            migrationBuilder.Sql("""
                ALTER TABLE jewellery_piece_photos ENABLE ROW LEVEL SECURITY;
                ALTER TABLE jewellery_piece_photos FORCE ROW LEVEL SECURITY;
                CREATE POLICY shop_isolation ON jewellery_piece_photos
                    USING (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid)
                    WITH CHECK (shop_id = NULLIF(current_setting('app.shop_id', true), '')::uuid);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "jewellery_piece_photos");

            migrationBuilder.DropColumn(
                name: "photo_at",
                table: "jewellery_pieces");
        }
    }
}
