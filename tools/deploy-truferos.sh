#!/bin/sh
# Deploys ONE commit (default: the one checked out; it must already be on origin/main) to truferos.fpardo.net.
# Run only when the owner says so. Usage: tools/deploy-truferos.sh [commit]
# The NAS is Unraid: the stack is a Compose Manager project (shows in the Docker tab, starts with the array).
set -e
REF=$(git rev-parse "${1:-HEAD}")
git branch -r --contains "$REF" | grep -q origin/main || { echo "commit $REF is not on origin/main: push it first"; exit 1; }
NAS=${NAS:-fedehome}   # ssh alias in ~/.ssh/config (root@192.168.1.201)
DIR=/boot/config/plugins/compose.manager/projects/truferos
ssh "$NAS" "mkdir -p $DIR && cd $DIR && printf truferos > name && printf true > autostart"
scp -q deploy/docker-compose.yml "$NAS:$DIR/docker-compose.yml"
ssh "$NAS" "cd $DIR && printf 'TRUFEROS_REF=%s\n' $REF > .env && docker compose up -d --build && docker image prune -f >/dev/null"
echo "deployed $REF -> https://truferos.fpardo.net"
