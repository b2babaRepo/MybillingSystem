using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RepairHiddenBackfills : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ChallanPartialAndBack and CategoryTree filled these columns with a plain UPDATE. Row-level security hid
            // every shop's rows from them, so nothing was filled. Done again here with it lifted, only where still wrong.
            migrationBuilder.Sql("""
                ALTER TABLE challans NO FORCE ROW LEVEL SECURITY;
                ALTER TABLE categories NO FORCE ROW LEVEL SECURITY;

                -- Billed in full before part billing came: an invoice, and nothing in "settled". A challan part billed or
                -- part returned since then has its entries in "settled", and stays open.
                UPDATE challans SET closed_at = occurred_at
                WHERE invoice_id IS NOT NULL AND closed_at IS NULL AND settled = '[]';

                -- Groups moved since then already have the right depth, up to six levels: count the real parents.
                WITH RECURSIVE tree AS (
                    SELECT id, shop_id, 0 AS depth FROM categories WHERE parent_id IS NULL
                    UNION ALL
                    SELECT c.id, c.shop_id, t.depth + 1 FROM categories c JOIN tree t ON c.parent_id = t.id AND c.shop_id = t.shop_id
                )
                UPDATE categories c SET depth = t.depth FROM tree t
                WHERE t.id = c.id AND c.merged_into_id IS NULL AND c.depth <> t.depth;

                ALTER TABLE categories FORCE ROW LEVEL SECURITY;
                ALTER TABLE challans FORCE ROW LEVEL SECURITY;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Nothing to undo: the rows are only put right.
        }
    }
}
