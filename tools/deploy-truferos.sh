#!/bin/sh
# Deploys the commit you have checked out (it must already be pushed) to truferos.fpardo.net on the NAS.
# Run only when the owner says so. Usage: tools/deploy-truferos.sh [commit]
set -e
REF=${1:-$(git rev-parse HEAD)}
git branch -r --contains "$REF" | grep -q origin/main || { echo "commit $REF is not on origin/main: push it first"; exit 1; }
NAS=${NAS:-fedehome}   # ssh host alias (~/.ssh/config)
ssh "$NAS" "mkdir -p ~/truferos" && scp -q deploy/docker-compose.yml "$NAS:truferos/docker-compose.yml"
ssh "$NAS" "cd ~/truferos && TRUFEROS_REF=$REF sudo -E docker compose up -d --build && sudo docker image prune -f >/dev/null"
echo "deployed $REF -> https://truferos.fpardo.net"
