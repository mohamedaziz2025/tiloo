#!/bin/sh
# Reconstruit et relance Tiloo sans dépendre de la session SSH.
cd /opt/tiloo/deploy
{ docker compose build && docker compose up -d; echo "FIN $?"; } > /tmp/tiloo-build.log 2>&1
# Attend Metro puis pré-compile les bundles Expo Go (environ 8 min par plateforme).
i=0; until curl -s -o /dev/null -m 5 http://127.0.0.1:8112/status || [ $i -ge 60 ]; do i=$((i+1)); sleep 5; done
/opt/tiloo/deploy/warm-expo.sh
