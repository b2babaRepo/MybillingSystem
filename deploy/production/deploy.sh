#!/bin/bash
# Sends the current commit's source to the server and builds and runs it there. From the repository root
# (Git Bash on Windows works):
#   deploy/production/deploy.sh root@SERVER
# Steps: pack the committed source (a few MB, not the images), copy it and the Six Labors key over SSH, build both
# images on the server (tagged with the git commit), update the stack's files, take a database backup, start the new
# release, and check it answers. Building on the server means a slow home upload only carries the source.
set -euo pipefail

server="${1:?usage: deploy/production/deploy.sh user@server}"
root="$(git rev-parse --show-toplevel)"
licence="${SIXLABORS_LICENCE:-$root/deploy/demo/sixlabors.lic}"
tag="$(git -C "$root" rev-parse --short HEAD)"
remote=/opt/grocery-khata
build="/opt/grocery-khata-build/$tag"

if [ -n "$(git -C "$root" status --porcelain --untracked-files=no -- backend frontend shared deploy/production ':!**/appsettings.Development.json')" ]; then
  echo "backend/, frontend/ or deploy/production/ has uncommitted changes: commit first, so the release matches a commit." >&2
  exit 1
fi
[ -s "$licence" ] || { echo "Six Labors key file not found or empty: $licence (or set SIXLABORS_LICENCE)" >&2; exit 1; }

# Only what everyone can see on GitHub goes live (report B4): the exact commit at the tip of origin/main, never a
# local or unpushed one. Each release is then written to the admin log and the admins are emailed.
git -C "$root" fetch -q origin main
if [ "$(git -C "$root" rev-parse HEAD)" != "$(git -C "$root" rev-parse origin/main)" ]; then
  echo "Only the pushed main can be deployed: check out origin/main (this is $(git -C "$root" rev-parse --short HEAD))." >&2
  exit 1
fi

echo "== Sending the source of $tag to $server"
ssh "$server" "rm -rf '$build' && mkdir -p '$build'"
git -C "$root" archive --format=tar.gz HEAD backend frontend shared deploy/production | ssh "$server" "tar -xzf - -C '$build'"
scp -q "$licence" "$server:$build/sixlabors.lic"

ssh "$server" bash -s -- "$tag" "$remote" "$build" <<'REMOTE'
set -euo pipefail
tag="$1"; remote="$2"; build="$3"
trap 'rm -rf "$build"' EXIT  # the key and the source never stay on the server

echo "== Building release $tag on the server"
cd "$build"
DOCKER_BUILDKIT=1 docker build -q -f deploy/production/Dockerfile.api --secret id=sixlabors,src=sixlabors.lic -t "grocery-khata-api:$tag" backend
DOCKER_BUILDKIT=1 docker build -q -f deploy/production/Dockerfile.web -t "grocery-khata-web:$tag" .

# The release needs the separate database owner (report B1): stop before changing anything if it isn't set up yet,
# so a refused deploy leaves the running stack's files exactly as they were.
if ! grep -q '^DB_OWNER_PASSWORD=.' "$remote/.env"; then
  echo "!! $remote/.env has no DB_OWNER_PASSWORD: add one, run split-roles.sh once (README), then deploy again." >&2
  exit 1
fi

echo "== Updating the stack's files"
cp deploy/production/grocery-khata/{docker-compose.yml,nginx.conf,init-db.sh,backup.sh,split-roles.sh} "$remote/"

cd "$remote"
previous=$(grep -E '^TAG=' .env | cut -d= -f2)
if docker compose ps --status running --services 2>/dev/null | grep -q '^db$'; then
  echo "== Backup before the release (the new one may change the database)"
  docker compose exec -T backup /bin/sh /backup.sh now </dev/null
fi
sed -i "s/^TAG=.*/TAG=$tag/" .env
echo "== Starting release $tag (was ${previous:-none})"
docker compose up -d --remove-orphans </dev/null
for i in $(seq 1 30); do
  if docker compose exec -T web wget -qO- http://api:8080/api/health/ready </dev/null >/dev/null 2>&1; then
    echo "== Release $tag is up"; docker image prune -f >/dev/null; docker builder prune -f --filter until=168h >/dev/null; exit 0
  fi
  sleep 4
done
echo "!! The API did not answer in 2 minutes. Logs: docker compose logs api --tail 100" >&2
docker compose logs api --tail 100 </dev/null >&2 || true
if [ -n "${previous:-}" ]; then
  # Back to the release that was working, so shops can keep billing. The database keeps any new columns (they are
  # only added, never removed, so the older release still runs); restore the backup only if a release says so.
  echo "!! Going back to release $previous" >&2
  sed -i "s/^TAG=.*/TAG=$previous/" .env
  docker compose up -d --remove-orphans </dev/null || true
fi
exit 1
REMOTE
