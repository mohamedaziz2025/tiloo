#!/bin/sh
# Pré-compile les bundles iOS et Android de Metro (première ouverture rapide dans Expo Go).
for p in android ios; do
  u=$(curl -s -m 30 -H "expo-platform: $p" -H "Accept: application/expo+json,application/json" http://127.0.0.1:8112/ | python3 -c "import sys,json;d=json.load(sys.stdin);m=d.get(\"manifest\",d);print(m[\"launchAsset\"][\"url\"])" | sed -E "s#https?://[^/]+#http://127.0.0.1:8112#")
  curl -s -o /dev/null -w "$p %{http_code} %{size_download} octets %{time_total}s\n" --max-time 900 "$u"
done > /tmp/tiloo-expo-warm.log 2>&1
