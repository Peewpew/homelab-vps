#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/homelab-vps/website}"
BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"

echo "[1/4] Checking Docker Compose services..."
docker compose -f "${APP_DIR}/docker-compose.yml" ps --status running | grep -q "web"

echo "[2/4] Checking Nginx reverse proxy..."
systemctl is-active --quiet nginx

echo "[3/4] Checking application health & API..."
curl -fsS "${BASE_URL}/api/health" | grep -q '"ok":true'
curl -fsS "${BASE_URL}/api/profile" | grep -q '"profile"'

echo "[4/4] Checking Prometheus /metrics endpoint..."
curl -fsS "${BASE_URL}/metrics" | grep -q "portfolio_http_requests_total"

echo "All deployment checks passed."