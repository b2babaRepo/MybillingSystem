using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class FixAdminIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_support_cases_created_at",
                table: "support_cases");

            migrationBuilder.CreateIndex(
                name: "IX_pending_admin_actions_created_at",
                table: "pending_admin_actions",
                column: "created_at");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_pending_admin_actions_created_at",
                table: "pending_admin_actions");

            migrationBuilder.CreateIndex(
                name: "IX_support_cases_created_at",
                table: "support_cases",
                column: "created_at");
        }
    }
}
