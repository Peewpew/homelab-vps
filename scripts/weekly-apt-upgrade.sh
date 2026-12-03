#!/usr/bin/env bash
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive

echo "[$(date -Is)] Starting weekly APT update..."
apt-get update -qq
apt-get upgrade -y -o Dpkg::Options::="--force-confdef" -o Dpkg::Options::="--force-confold"
apt-get autoremove -y -qq
apt-get autoclean -qq

if [[ -f /var/run/reboot-required ]]; then
  echo "[$(date -Is)] Notice: system reboot required after package updates."
fi

echo "[$(date -Is)] Weekly APT update completed."