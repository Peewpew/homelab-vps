export type TechCategoryFilter =
  | 'All'
  | 'Docker'
  | 'Kubernetes'
  | 'Git'
  | 'Infrastructure'
  | 'Python & SQL';

export interface TechExample {
  id: string;
  label: string;
  filename: string;
  language: string;
  outcome: string;
  snippet: string;
}

export interface TechStackModule {
  id: Exclude<TechCategoryFilter, 'All'>;
  name: string;
  context: string;
  image: string;
  imageAlt: string;
  summary: string;
  capabilities: string[];
  examples: TechExample[];
}

export const HERO_WORKSPACE_IMAGE = '/src/assets/images/infra_pipeline_deploy_1795529633877.jpg';

export const CV_MOCK_DATA = {
  education: [
    {
      period: '2023 – 2025',
      program: 'DevOps Engineer — Higher Vocational Education (Yrkeshögskolan)',
      institution: 'YH Program · Sweden',
      highlights:
        'DevOps-metodik och verktyg 1–3 (Docker, Kubernetes, Ansible rolling updates), Infrastruktur, Agil utveckling inom DevOps, Python, Java, Databasteknik, and Testning.',
    },
    {
      period: '2025',
      program: 'Workplace Internships (LIA 1 & LIA 2) & Final Thesis (VG)',
      institution: 'Industry Placement & Examensarbete',
      highlights:
        'Applied containerized workflows, automated CI validation, and Linux server operations inside real engineering teams.',
    },
  ],
  experience: [
    {
      period: '2025',
      role: 'DevOps Internships (LIA 1 & LIA 2)',
      context: 'Industry Placement',
      summary:
        'Collaborated on Git feature-branch workflows, CI pipelines, Docker environments, and Linux server maintenance.',
    },
    {
      period: '2024 – Present',
      role: 'Self-Hosted Contabo VPS & Homelab',
      context: 'Personal Production Environment',
      summary:
        'Operate an Ubuntu 24.04 VPS running Docker Compose stacks (Immich + PostgreSQL + Redis), Nginx reverse proxy, and Node/TypeScript services under systemd.',
    },
  ],
  skills: [
    {
      group: 'Containers & Orchestration',
      items: 'Docker · Docker Compose · Kubernetes Deployments & Services · Ansible rolling updates',
    },
    {
      group: 'Version Control & CI/CD',
      items: 'Git branching & pull requests · GitHub Actions · Automated test & lint gates',
    },
    {
      group: 'Systems & Databases',
      items: 'Ubuntu Linux · Nginx · systemd · PostgreSQL / SQL',
    },
    {
      group: 'Languages',
      items: 'Python · Java · Bash · TypeScript & YAML',
    },
  ],
};

export const TECH_STACK_MODULES: TechStackModule[] = [
  {
    id: 'Docker',
    name: 'Docker & Containers',
    context: 'DevOps-metodik · Containerization',
    image: '/src/assets/images/stack_docker_containers_1795538084580.jpg',
    imageAlt:
      'Minimalist isometric illustration of stacked matte slate and cobalt-blue shipping containers',
    summary:
      'Packaging services and backing databases into portable, reproducible containers using multi-stage builds and Compose.',
    capabilities: [
      'Keep production images lean with multi-stage Dockerfiles.',
      'Wire app + PostgreSQL + Redis stacks with health checks and volumes.',
      'Isolate runtime secrets cleanly via .env configuration.',
    ],
    examples: [
      {
        id: 'docker-compose',
        label: 'Compose Stack',
        filename: 'docker-compose.yml',
        language: 'yaml',
        outcome:
          'Starts the web service alongside PostgreSQL with isolated networking, health checks, and persistent storage.',
        snippet: `services:
  web:
    build: .
    ports: ["3000:3000"]
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: appdb
      POSTGRES_PASSWORD: \${DB_PASSWORD}
    volumes: ["pg_data:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]`,
      },
      {
        id: 'dockerfile',
        label: 'Multi-Stage Build',
        filename: 'Dockerfile',
        language: 'dockerfile',
        outcome:
          'Compiles assets in a builder stage and ships only production dependencies in the final runtime container.',
        snippet: `FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev
CMD ["node", "server.ts"]`,
      },
    ],
  },
  {
    id: 'Kubernetes',
    name: 'Kubernetes & Ansible',
    context: 'DevOps-metodik · Orchestration & Rolling Updates',
    image: '/src/assets/images/stack_kubernetes_cluster_1795538084580.jpg',
    imageAlt:
      'Minimalist visualization of interconnected frosted glass compute cubes linked by cobalt pathways',
    summary:
      'Declarative container orchestration in Kubernetes paired with zero-downtime rolling updates automated through Ansible.',
    capabilities: [
      'Define Deployments with replicas, rolling strategies, and HTTP probes.',
      'Update server nodes sequentially with Ansible using serial batches.',
      'Halt rollouts automatically if /api/health checks fail.',
    ],
    examples: [
      {
        id: 'k8s-deployment',
        label: 'K8s Deployment',
        filename: 'deployment.yaml',
        language: 'yaml',
        outcome:
          'Maintains 3 healthy replicas and waits for HTTP readiness before routing live traffic to updated pods.',
        snippet: `apiVersion: apps/v1
kind: Deployment
metadata: { name: portfolio-web }
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  template:
    spec:
      containers:
        - name: web
          image: ghcr.io/peewpeew/homelab-vps:latest
          readinessProbe:
            httpGet: { path: /api/health, port: 3000 }`,
      },
      {
        id: 'ansible-rolling',
        label: 'Ansible Rolling Update',
        filename: 'rolling-update.yml',
        language: 'yaml',
        outcome:
          'Restarts one host at a time and verifies 200 OK on /api/health before advancing to the next node.',
        snippet: `- name: Rolling update web nodes
  hosts: web_servers
  serial: 1
  become: true
  tasks:
    - name: Restart portfolio service
      ansible.builtin.systemd:
        name: homelab-portfolio
        state: restarted
    - name: Wait for health endpoint
      ansible.builtin.uri:
        url: http://127.0.0.1:3000/api/health
        status_code: 200`,
      },
    ],
  },
  {
    id: 'Git',
    name: 'Git & CI Pipelines',
    context: 'Agil utveckling inom DevOps · Version Control',
    image: '/src/assets/images/stack_git_branching_1795538085041.jpg',
    imageAlt:
      'Minimalist sculpture of dark slate and cobalt tracks branching out and merging into one main line',
    summary:
      'Feature-branch Git collaboration backed by automated GitHub Actions workflows for typechecking, tests, and production builds.',
    capabilities: [
      'Isolate work on feature branches before reviewing and merging to main.',
      'Gate every push with automated TypeScript, unit test, and build checks.',
      'Keep secrets and runtime data out of history with clean .gitignore rules.',
    ],
    examples: [
      {
        id: 'git-ci',
        label: 'GitHub Actions CI',
        filename: '.github/workflows/ci.yml',
        language: 'yaml',
        outcome:
          'Runs lint, Node unit tests, and the Vite build automatically on every push or pull request to main.',
        snippet: `name: CI
on: [push, pull_request]
jobs:
  website:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: website } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "24" }
      - run: npm ci && npm run lint
      - run: npx tsx --test src/utils/cvProfile.test.ts
      - run: npm run build`,
      },
      {
        id: 'git-workflow',
        label: 'Branch Workflow',
        filename: 'git-workflow.sh',
        language: 'bash',
        outcome:
          'Keeps main clean and deployable while isolating each change for automated CI review.',
        snippet: `git checkout main && git pull origin main
git checkout -b feat/update-stack

git status
git add website/
git commit -m "feat: update tech stack summaries"
git push -u origin feat/update-stack`,
      },
    ],
  },
  {
    id: 'Infrastructure',
    name: 'Linux Infrastructure',
    context: 'Infrastruktur · Systems & Networking',
    image: '/src/assets/images/stack_linux_infrastructure_1796250671165.jpg',
    imageAlt:
      'Minimalist isometric render of a modular slate Linux server rack with cobalt optical fiber routing',
    summary:
      'Provisioning and securing Ubuntu Linux servers with Nginx reverse proxying, firewalling, DNS/TLS fundamentals, and systemd services.',
    capabilities: [
      'Proxy web traffic cleanly from Nginx on port 80/443 to backend apps.',
      'Supervise Node and container workloads reliably via systemd units.',
      'Harden SSH access, UFW rules, and unattended security maintenance.',
    ],
    examples: [
      {
        id: 'nginx-proxy',
        label: 'Nginx Proxy',
        filename: 'devops-cv.conf',
        language: 'nginx',
        outcome:
          'Routes external HTTP requests to the local Node server while allowing up to 8 MB CV PDF uploads.',
        snippet: `server {
    listen 80;
    server_name _;
    client_max_body_size 8m;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }
}`,
      },
      {
        id: 'systemd-unit',
        label: 'systemd Service',
        filename: 'homelab-portfolio.service',
        language: 'ini',
        outcome:
          'Automatically boots the portfolio server after networking starts and restarts cleanly on failure.',
        snippet: `[Unit]
Description=Portfolio & CV Server
After=network.target

[Service]
WorkingDirectory=/opt/homelab-vps/website
EnvironmentFile=/opt/homelab-vps/website/.env
ExecStart=/usr/bin/node server.ts
Restart=always
RestartSec=3`,
      },
    ],
  },
  {
    id: 'Python & SQL',
    name: 'Python, Databases & Testing',
    context: 'Python · Java · Databasteknik · Testning',
    image: '/src/assets/images/stack_code_databases_1796250672079.jpg',
    imageAlt:
      'Minimalist isometric render of precision slate database storage discs and modular code blocks',
    summary:
      'Writing automation scripts and backend logic in Python and Java, designing relational SQL schemas, and verifying reliability with tests.',
    capabilities: [
      'Automate health checks and operational tasks with Python scripts.',
      'Model normalized relational tables and queries in PostgreSQL.',
      'Catch regressions early using automated unit and validation tests.',
    ],
    examples: [
      {
        id: 'python-check',
        label: 'Python Health Check',
        filename: 'check_service.py',
        language: 'python',
        outcome:
          'Polls the live service health endpoint after deploys and exits non-zero if the app fails to respond.',
        snippet: `import json
import sys
from urllib.request import urlopen

with urlopen("http://127.0.0.1:3000/api/health", timeout=5) as res:
    payload = json.loads(res.read().decode("utf-8"))
    if res.status != 200 or not payload.get("ok"):
        sys.exit(1)
print("Service healthy")`,
      },
      {
        id: 'sql-schema',
        label: 'PostgreSQL Schema',
        filename: 'schema.sql',
        language: 'sql',
        outcome:
          'Stores deployment records with strict primary keys, indexed timestamps, and status constraints.',
        snippet: `CREATE TABLE deployments (
  id SERIAL PRIMARY KEY,
  service_name TEXT NOT NULL,
  git_sha CHAR(7) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('healthy', 'failed')),
  deployed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
      },
    ],
  },
];

export function filterTechStackModules(filter: TechCategoryFilter): TechStackModule[] {
  if (filter === 'All') return TECH_STACK_MODULES;
  return TECH_STACK_MODULES.filter((item) => item.id === filter);
}
