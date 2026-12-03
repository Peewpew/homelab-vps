# homelab-vps

Ubuntu 24.04 VPS infrastructure, automation scripts, and containerized DevOps portfolio stack.

## Repository Structure

- **[`website/`](./website/README.md)** — Full-stack DevOps portfolio, read-only CV showcase, Prometheus `/metrics`, Grafana provisioning, PostgreSQL persistence, Docker Compose, and Kubernetes manifests. *(See **[website/README.md](./website/README.md)** for setup, scripts, and deployment instructions.)*
- **`infra/`** — Host-level `systemd` service and weekly APT upgrade timer definitions.
- **`scripts/`** — Deployment verification (`verify-deploy.sh`) and unattended APT maintenance (`weekly-apt-upgrade.sh`).
- **`.github/workflows/ci.yml`** — Automated CI running TypeScript typechecking, unit tests, Vite production builds, and `bash -n` syntax checks on every push and PR to `main`.

## Quick Start (VPS)

```bash
git clone https://github.com/Peewpew/homelab-vps.git /opt/homelab-vps
cd /opt/homelab-vps/website
docker compose up -d --build
```

For environment variables, database schema initialization, and Kubernetes manifests, see **[website/README.md](./website/README.md)**.