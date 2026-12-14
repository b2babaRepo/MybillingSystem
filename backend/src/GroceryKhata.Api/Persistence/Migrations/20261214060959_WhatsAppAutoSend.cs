using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class WhatsAppAutoSend : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "entry_id",
                table: "shop_whatsapp_messages",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "auto_bill",
                table: "shop_whatsapp",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "auto_receipt",
                table: "shop_whatsapp",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "auto_reminders",
                table: "shop_whatsapp",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "entry_id",
                table: "shop_whatsapp_messages");

            migrationBuilder.DropColumn(
                name: "auto_bill",
                table: "shop_whatsapp");

            migrationBuilder.DropColumn(
                name: "auto_receipt",
                table: "shop_whatsapp");

            migrationBuilder.DropColumn(
                name: "auto_reminders",
                table: "shop_whatsapp");
        }
    }
}
