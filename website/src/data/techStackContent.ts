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
    name: 'Docker & Compose',
    context: 'DevOps-metodik · Containerization',
    image: '/src/assets/images/stack_docker_containers_1795538084580.jpg',
    imageAlt:
      'Minimalist isometric illustration of stacked matte slate and cobalt-blue shipping containers',
    summary:
      'Running the web app and Postgres database together in Docker Compose so setup works the same locally and on my VPS.',
    capabilities: [
      'Containerize Node apps cleanly without installing runtime dependencies on the host.',
      'Connect the web container to PostgreSQL with health checks and persistent volumes.',
      'Keep passwords and environment settings in a local .env file outside Git.',
    ],
    examples: [
      {
        id: 'docker-compose',
        label: 'docker-compose.yml',
        filename: 'docker-compose.yml',
        language: 'yaml',
        outcome:
          'Starts PostgreSQL first, waits until it accepts connections, then launches the web container on port 3000.',
        snippet: `services:
  postgres:
    image: postgres:16-alpine
    volumes: ["pg_data:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U portfolio_app -d portfolio"]
  web:
    build: .
    ports: ["3000:3000"]
    depends_on:
      postgres: { condition: service_healthy }`,
      },
    ],
  },
  {
    id: 'Kubernetes',
    name: 'Kubernetes & Ansible',
    context: 'DevOps-metodik · Orchestration & Automation',
    image: '/src/assets/images/stack_kubernetes_cluster_1795538084580.jpg',
    imageAlt:
      'Minimalist visualization of interconnected frosted glass compute cubes linked by cobalt pathways',
    summary:
      'Writing basic Kubernetes manifests for containerized apps and automating repetitive server updates with Ansible.',
    capabilities: [
      'Define Deployments and Services for running container replicas in a cluster.',
      'Add HTTP readiness checks so traffic waits until the app responds.',
      'Use Ansible playbooks to repeat setup and update steps consistently across hosts.',
    ],
    examples: [
      {
        id: 'k8s-deployment',
        label: 'deployment.yaml',
        filename: 'k8s/portfolio-deployment.yaml',
        language: 'yaml',
        outcome:
          'Runs two replicas of the web container and checks /api/health before sending traffic to a pod.',
        snippet: `apiVersion: apps/v1
kind: Deployment
metadata: { name: portfolio-web }
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: portfolio-web
          image: ghcr.io/peewpeew/homelab-vps-web:latest
          readinessProbe:
            httpGet: { path: /api/health, port: 3000 }`,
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
      'Using feature branches in Git alongside a GitHub Actions workflow that checks types, tests, and builds on every push.',
    capabilities: [
      'Work on separate branches before merging changes into main.',
      'Run TypeScript checks, unit tests, and Vite builds automatically in GitHub Actions.',
      'Keep .env files, runtime data, and build artifacts out of Git with .gitignore.',
    ],
    examples: [
      {
        id: 'git-ci',
        label: 'ci.yml',
        filename: '.github/workflows/ci.yml',
        language: 'yaml',
        outcome:
          'Automatically runs typechecking, unit tests, and a production build whenever code is pushed to main.',
        snippet: `name: CI
on: [push, pull_request]
jobs:
  website:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: website } }
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm run lint
      - run: npx tsx --test src/utils/cvProfile.test.ts
      - run: npm run build`,
      },
    ],
  },
  {
    id: 'Infrastructure',
    name: 'Linux & Reverse Proxy',
    context: 'Infrastruktur · Ubuntu VPS & Networking',
    image: '/src/assets/images/stack_linux_infrastructure_1796250671165.jpg',
    imageAlt:
      'Minimalist isometric render of a modular slate Linux server rack with cobalt optical fiber routing',
    summary:
      'Managing an Ubuntu 24.04 VPS with Nginx forwarding traffic to Docker containers and weekly APT maintenance via systemd.',
    capabilities: [
      'Route incoming HTTP requests through Nginx to the web container on port 3000.',
      'Schedule unattended weekly APT package updates with a systemd timer.',
      'Keep internal services like Prometheus bound to localhost instead of public ports.',
    ],
    examples: [
      {
        id: 'nginx-proxy',
        label: 'nginx.conf',
        filename: '/etc/nginx/sites-available/devops-cv',
        language: 'nginx',
        outcome:
          'Forwards incoming port 80 web requests cleanly to the containerized portfolio server on port 3000.',
        snippet: `server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
    }
}`,
      },
    ],
  },
  {
    id: 'Python & SQL',
    name: 'Scripting, SQL & Testing',
    context: 'Python · Java · Databasteknik · Testning',
    image: '/src/assets/images/stack_code_databases_1796250672079.jpg',
    imageAlt:
      'Minimalist isometric render of precision slate database storage discs and modular code blocks',
    summary:
      'Writing small scripts to check live services, storing structured data in PostgreSQL, and verifying changes with unit tests.',
    capabilities: [
      'Check live endpoints like /api/health and /metrics after deploying updates.',
      'Store profile details, CV uploads, and metric history in PostgreSQL tables.',
      'Verify validation logic and helper functions with Node unit tests.',
    ],
    examples: [
      {
        id: 'verify-deploy',
        label: 'verify-deploy.sh',
        filename: 'scripts/verify-deploy.sh',
        language: 'bash',
        outcome:
          'Confirms Nginx is running, the app responds healthy, and Prometheus metrics are being served after a deploy.',
        snippet: `#!/usr/bin/env bash
set -euo pipefail

systemctl is-active --quiet nginx
curl -fsS http://127.0.0.1:3000/api/health | grep -q '"ok":true'
curl -fsS http://127.0.0.1:3000/metrics | grep -q "portfolio_http_requests_total"
echo "All deployment checks passed."`,
      },
    ],
  },
];

export function filterTechStackModules(filter: TechCategoryFilter): TechStackModule[] {
  if (filter === 'All') return TECH_STACK_MODULES;
  return TECH_STACK_MODULES.filter((item) => item.id === filter);
}
