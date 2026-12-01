using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace GroceryKhata.Api.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AdminLogLocked : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "hash",
                table: "platform_activities",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "outcome",
                table: "platform_activities",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "prev_hash",
                table: "platform_activities",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "seq",
                table: "platform_activities",
                type: "bigint",
                nullable: false,
                defaultValue: 0L)
                .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn);

            // The admin log can only grow (report: Accountable platform admin controls, step 3). Each row is numbered and
            // carries a SHA-256 of itself and the row before, made here in the database, so a changed or removed row shows
            // when the chain is checked. Rows already there are numbered and chained in the order they were written.
            migrationBuilder.Sql("""
CREATE FUNCTION platform_activity_hash(seq bigint, prev_hash text, admin_user_id uuid, action text, shop_id uuid, detail jsonb,
    reason text, reason_note text, outcome text, created_at timestamptz) RETURNS text LANGUAGE sql IMMUTABLE AS $f$
  SELECT encode(sha256(convert_to(concat_ws(chr(31), seq::text, coalesce(prev_hash, ''), admin_user_id::text, action,
    coalesce(shop_id::text, ''), detail::text, coalesce(reason, ''), coalesce(reason_note, ''), coalesce(outcome, ''),
    to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')), 'UTF8')), 'hex')
$f$;

UPDATE platform_activities p SET seq = r.n FROM (SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM platform_activities) r WHERE p.id = r.id;
DO $d$
DECLARE r record; prev text := NULL;
BEGIN
  FOR r IN SELECT * FROM platform_activities ORDER BY seq LOOP
    UPDATE platform_activities SET prev_hash = prev,
      hash = platform_activity_hash(r.seq, prev, r.admin_user_id, r.action, r.shop_id, r.detail, r.reason, r.reason_note, r.outcome, r.created_at)
      WHERE id = r.id RETURNING hash INTO prev;
  END LOOP;
END $d$;

CREATE FUNCTION platform_activities_chain() RETURNS trigger LANGUAGE plpgsql AS $t$
DECLARE last record;
BEGIN
  -- One writer at a time, so the numbers and the chain follow the order rows are written.
  PERFORM pg_advisory_xact_lock(hashtext('platform_activities'));
  SELECT seq, hash INTO last FROM platform_activities ORDER BY seq DESC LIMIT 1;
  NEW.seq := coalesce(last.seq, 0) + 1;
  NEW.prev_hash := last.hash;
  NEW.hash := platform_activity_hash(NEW.seq, NEW.prev_hash, NEW.admin_user_id, NEW.action, NEW.shop_id, NEW.detail, NEW.reason, NEW.reason_note, NEW.outcome, NEW.created_at);
  RETURN NEW;
END $t$;
CREATE TRIGGER platform_activities_chain BEFORE INSERT ON platform_activities FOR EACH ROW EXECUTE FUNCTION platform_activities_chain();

CREATE FUNCTION platform_activities_locked() RETURNS trigger LANGUAGE plpgsql AS $l$
BEGIN
  RAISE EXCEPTION 'The admin activity log can only be added to: rows are never changed or removed.';
END $l$;
CREATE TRIGGER platform_activities_no_change BEFORE UPDATE OR DELETE ON platform_activities FOR EACH ROW EXECUTE FUNCTION platform_activities_locked();
CREATE TRIGGER platform_activities_no_truncate BEFORE TRUNCATE ON platform_activities FOR EACH STATEMENT EXECUTE FUNCTION platform_activities_locked();
""");

            migrationBuilder.CreateIndex(
                name: "IX_platform_activities_seq",
                table: "platform_activities",
                column: "seq",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
DROP TRIGGER platform_activities_no_truncate ON platform_activities;
DROP TRIGGER platform_activities_no_change ON platform_activities;
DROP TRIGGER platform_activities_chain ON platform_activities;
DROP FUNCTION platform_activities_locked();
DROP FUNCTION platform_activities_chain();
DROP FUNCTION platform_activity_hash(bigint, text, uuid, text, uuid, jsonb, text, text, text, timestamptz);
""");

            migrationBuilder.DropIndex(
                name: "IX_platform_activities_seq",
                table: "platform_activities");

            migrationBuilder.DropColumn(
                name: "hash",
                table: "platform_activities");

            migrationBuilder.DropColumn(
                name: "outcome",
                table: "platform_activities");

            migrationBuilder.DropColumn(
                name: "prev_hash",
                table: "platform_activities");

            migrationBuilder.DropColumn(
                name: "seq",
                table: "platform_activities");
        }
    }
}
