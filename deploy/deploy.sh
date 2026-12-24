#!/usr/bin/env bash
# Deploy on the server: pull, build, restart, confirm.
set -euo pipefail

cd "$(dirname "$0")/.."
compose=(docker compose -f deploy/compose.yml)

git pull --ff-only
"${compose[@]}" build --pull web
"${compose[@]}" up -d --remove-orphans

# Wait for the container's own health probe rather than trusting `up` returning.
for _ in $(seq 1 30); do
    status=$(docker inspect --format '{{.State.Health.Status}}' lane-pusher-web 2>/dev/null || echo starting)
    if [[ "$status" == "healthy" ]]; then
        break
    fi
    sleep 2
done
"${compose[@]}" ps
if [[ "${status:-}" != "healthy" ]]; then
    echo "lane-pusher-web is '${status:-unknown}', not healthy; check: ${compose[*]} logs web" >&2
    exit 1
fi
