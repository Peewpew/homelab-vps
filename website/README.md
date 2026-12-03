# Peewpew — DevOps Portfolio, CV Showcase & Observability Stack

A full-stack DevOps portfolio and CV application built with React, Vite, Tailwind CSS, Express, PostgreSQL (Drizzle ORM), Firebase Authentication, Prometheus metrics, and Grafana provisioning—packaged for Docker Compose and Kubernetes.

## Features

- **Home (`#home`)**: Introduction, core infrastructure highlights, featured GitHub repositories, and persisted Light/Dark mode.
- **CV Showcase (`#cv`)**: Strictly read-only summary of background, education, experience, and skills with an **Open Full CV** modal viewer and PDF download when published.
- **Tech Stack (`#stack`)**: Five compact DevOps domains (Docker, Kubernetes & Ansible, Git & CI, Linux Infrastructure, Python/Databases/Testing) with interactive code examples.
- **Live Observability (`#observability`)**: Real-time CPU, memory, HTTP throughput, P95/average latency charts, active Prometheus scrape targets, HTTP route counters, and a live `/metrics` exposition inspector.
- **Owner Console (`#owner`)**: Protected by Google Sign-In (Firebase Auth) and PostgreSQL persistence for updating profile bio, LinkedIn URL, featured GitHub repositories, and publishing/removing a CV PDF.

## Project Structure

```text
├── server.ts                          # Express API, Vite/static serving, /metrics & observability endpoints
├── Dockerfile                         # Multi-stage Node 24 Alpine production image
├── docker-compose.yml                 # web + postgres + prometheus + grafana stack
├── .env.example                       # Optional runtime env variable template
├── infra/
│   ├── prometheus/prometheus.yml      # Prometheus scrape config targeting web:3000/metrics
│   └── grafana/provisioning/          # Auto-provisioned Prometheus datasource for Grafana
├── k8s/                               # Kubernetes manifests (namespace, postgres, web, prometheus, grafana)
└── src/
    ├── App.tsx                        # Routing, theme persistence, Firebase in-memory auth state
    ├── components/                    # TopBar, HomePage, CvPage, TechStackPage, ObservabilityPage, OwnerPage
    ├── data/techStackContent.ts       # Tech stack modules and CV showcase baseline data
    ├── db/                            # Drizzle schema, connection pool, and query helpers
    ├── lib/                           # Firebase client & Admin SDK initialization
    ├── middleware/auth.ts             # Bearer ID token verification and owner authorization
    └── utils/                         # Profile validation helpers, unit tests, and Prometheus telemetry
```

## Available Scripts & Commands

Defined in `package.json`:

| Command | Action |
| :--- | :--- |
| `npm run dev` | Start Express + Vite dev server on port `3000` (`tsx server.ts`) |
| `npm run lint` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm run build` | Build frontend assets to `dist/` (`vite build`) |
| `npm start` | Run production server (`node server.ts`, requires `npm run build` first) |
| `npm run preview` | Preview built Vite bundle |
| `npm run clean` | Remove `dist/` and compiled artifacts |

Additional verification & database commands:

```bash
# Run unit tests (validation helpers, tech stack filters, Prometheus telemetry)
npx tsx --test src/utils/cvProfile.test.ts

# Push Drizzle schema to PostgreSQL
SQL_ADMIN_USER="$SQL_USER" SQL_ADMIN_PASSWORD="$SQL_PASSWORD" npx drizzle-kit push --config=src/db/drizzle.config.ts
```

## Environment Variables

- **Managed Cloud Runtime:** PostgreSQL variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`, `SQL_DB_NAME`) are provided via runtime environment configuration.
- **VPS (Docker Compose):** `docker-compose.yml` configures `SQL_HOST=postgres`, `SQL_DB_NAME=portfolio`, `SQL_USER=portfolio_app`, and `PROMETHEUS_URL=http://prometheus:9090`. Create a gitignored `.env` file alongside `docker-compose.yml` for your secrets:

```dotenv
OWNER_EMAIL="your-google-account@gmail.com"
SQL_PASSWORD="strong-postgres-password"
GRAFANA_ADMIN_PASSWORD="strong-grafana-password"

# Optional: only set GRAFANA_URL if Grafana is exposed behind Nginx/HTTPS
# GRAFANA_URL="https://grafana.yourdomain.com"
```

## Running with Docker Compose (VPS / Local)

1. Ensure nothing else is bound to port `3000` (`sudo ss -tulpn | grep :3000`).
2. Build and start the stack:
   ```bash
   docker compose up -d --build
   ```
3. Push the PostgreSQL tables on first launch:
   ```bash
   docker compose exec web sh -c 'SQL_ADMIN_USER="$SQL_USER" SQL_ADMIN_PASSWORD="$SQL_PASSWORD" npx drizzle-kit push --config=src/db/drizzle.config.ts'
   ```
4. Verify endpoints:
   - App: `http://localhost:3000`
   - Health check: `http://localhost:3000/api/health`
   - Prometheus metrics: `http://localhost:3000/metrics`
   - Prometheus UI (bound to `127.0.0.1` only): `http://127.0.0.1:9090`
   - Grafana UI: `http://localhost:3001` (proxy behind Nginx + HTTPS in production)

## Deploying to Kubernetes (`k8s/`)

Update `postgres-secret` in `k8s/postgres.yaml` and the container image in `k8s/portfolio-deployment.yaml`, then apply the manifests:

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/portfolio-deployment.yaml
kubectl apply -f k8s/prometheus.yaml
kubectl apply -f k8s/grafana.yaml
```

## Infrastructure Automation

- **CI Pipeline (`.github/workflows/ci.yml`)**: Runs `npm ci`, `npm run lint`, `npx tsx --test src/utils/cvProfile.test.ts`, `npm run build`, and `bash -n scripts/*.sh` on pushes and pull requests to `main`.
- **Reproducible Provisioning (Planned)**: An Ansible playbook + Vault variables to provision a fresh Ubuntu 24.04 VPS idempotently (Docker Engine, Nginx reverse proxy + TLS, UFW firewall, `.env` templating, `docker compose up -d --build`, and Drizzle schema push).