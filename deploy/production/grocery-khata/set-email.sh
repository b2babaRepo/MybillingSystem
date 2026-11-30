#!/bin/sh
# Asks for the email (SMTP) settings, saves them in .env as Email__..., and restarts the app. Run it yourself:
#   ssh -t apnakaarobar sh /opt/grocery-khata/set-email.sh
# The password is not shown while you type it and is never printed. Leave an answer empty to keep what is there.
set -eu
cd /opt/grocery-khata
cp .env .env.before-email

ask() { printf "%s" "$1" >&2; IFS= read -r v || v=""; printf "%s" "$v" | tr -d "\r"; }
current() { grep -E "^$1=" .env | tail -1 | cut -d= -f2- ; }
# One setting: the old line goes, the new one is added. Wrapped in single quotes so Docker keeps # $ and spaces as they are.
put() {
  [ -n "$2" ] || return 0
  case "$2" in *"'"*) echo "A value can't contain ' (single quote): $1 not changed." >&2; return 0 ;; esac
  grep -v -E "^$1=" .env > .env.tmp || true
  printf "%s='%s'\n" "$1" "$2" >> .env.tmp
  mv .env.tmp .env
}

echo "Email settings for Apna Kaarobar. Press Enter to keep the value in [brackets]."
host=$(ask "SMTP host (e.g. smtp.zeptomail.in or smtp-relay.brevo.com) [$(current Email__SmtpHost)]: ")
port=$(ask "SMTP port [$(current Email__SmtpPort | tr -d "'" || true) or 587]: ")
user=$(ask "SMTP user name [$(current Email__SmtpUser)]: ")
printf "SMTP password (not shown): "
stty -echo 2>/dev/null || true
IFS= read -r pass || pass=""
stty echo 2>/dev/null || true
echo
from=$(ask "From address, e.g. Apna Kaarobar <no-reply@apnakaarobar.com> [$(current Email__From)]: ")
support=$(ask "Support address shops can write to [$(current Email__SupportAddress)]: ")

case "$port" in ""|*[!0-9]*) [ -z "$port" ] || { echo "Port must be a number: nothing changed." >&2; mv .env.before-email .env; exit 1; } ;; esac
put Email__SmtpHost "$host"
put Email__SmtpPort "$port"
put Email__SmtpUser "$user"
put Email__SmtpPassword "$(printf "%s" "$pass" | tr -d "\r")"
put Email__From "$from"
put Email__SupportAddress "$support"

for k in Email__SmtpHost Email__SmtpUser Email__SmtpPassword Email__From; do
  grep -q "^$k=." .env || echo "Still missing: $k (emails won't go out until it's set)."
done
echo "Saved (the old file is .env.before-email). Restarting the app..."
docker compose up -d >/dev/null 2>&1 && echo "Done. Test it: Profile > add your email > send code."
