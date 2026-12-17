#!/bin/sh
# Nginx Proxy Manager API on the NAS, as the restricted "claude" NPM user (sees only the proxy hosts it created).
# The password is never printed or passed on the command line (see secret() below).
# Usage: tools/npm.sh GET /nginx/proxy-hosts      tools/npm.sh POST /nginx/proxy-hosts '{"...": ...}'
set -e
NPM=${NPM_URL:-http://192.168.1.199:81/api}
USER_EMAIL=${NPM_USER:-claude@fpardo.net}
# the password: macOS Keychain on the Mac; on Linux (the VM) a file only you can read, ~/.config/npm-fedehome (chmod 600)
secret() { if command -v security >/dev/null; then security find-generic-password -a "$USER_EMAIL" -s npm-fedehome -w; else cat "${NPM_SECRET_FILE:-$HOME/.config/npm-fedehome}"; fi; }
token=$(secret | python3 -c '
import json, sys; print(json.dumps({"identity": sys.argv[1], "secret": sys.stdin.read().rstrip("\n")}))' "$USER_EMAIL" \
  | curl -sf -H 'Content-Type: application/json' --data-binary @- "$NPM/tokens" | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])')
[ -n "$token" ] || { echo "no NPM token (wrong user/password?)" >&2; exit 1; }
if [ -n "$3" ]; then
  printf '%s' "$3" | curl -s -X "$1" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' --data-binary @- "$NPM$2"
else
  curl -s -X "$1" -H "Authorization: Bearer $token" "$NPM$2"
fi
