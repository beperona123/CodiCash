<div align="center">

![CodiCash](docs/media/banner.jpg)

**Full-stack financial management app for tracking sales, expenses, and real-time indicators.**

[Português](README.md) | **English**

![Fastify](https://img.shields.io/badge/Fastify-REST%20API-429f8d?style=flat-square&logo=fastify&logoColor=429f8d&labelColor=0b1220)
![React](https://img.shields.io/badge/React-web%20interface-429f8d?style=flat-square&logo=react&logoColor=429f8d&labelColor=0b1220)
![TypeScript](https://img.shields.io/badge/TypeScript-language-429f8d?style=flat-square&logo=typescript&logoColor=429f8d&labelColor=0b1220)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-database-429f8d?style=flat-square&logo=postgresql&logoColor=429f8d&labelColor=0b1220)
![Platform](https://img.shields.io/badge/platform-Web-da974e?style=flat-square&labelColor=0b1220)
![Category](https://img.shields.io/badge/category-financial%20management-da974e?style=flat-square&labelColor=0b1220)

[**Open live demo**](https://codicash-production.up.railway.app/) · [Architecture](#architecture) · [Technical decisions](#technical-decisions) · [Documentation](#documentation)

</div>

## Table of contents

- [About the project](#about-the-project)
- [Gallery](#gallery)
- [Main systems](#main-systems)
- [How to use](#how-to-use)
- [Architecture](#architecture)
- [Technical decisions](#technical-decisions)
- [Run locally](#run-locally)
- [Documentation](#documentation)
- [License](#license)

## About the project

**CodiCash** is a full-stack financial management web app for educational units, built in TypeScript with a Fastify, Prisma, and PostgreSQL API paired with a React dashboard, available as a [live online demo](https://codicash-production.up.railway.app/). It centralizes sales and expense tracking, computes net totals after deductions automatically, and displays comparative charts and indicators across custom date ranges.

The project started as the final capstone project at Codi Academy (Challenge VII). I designed and built the entire back-end from scratch, and later handled the full-stack integration, self-resetting demo mode, and production deployment; the original front-end was built by another student team from the course (Cauan Lagrotta, Mariana Carminate, Fabiano Andrade, and Pedro Claret).

## Gallery

<div align="center">

<img src="docs/media/login.gif" width="100%" alt="Signing in to CodiCash with email and password and landing on the main dashboard">

<img src="docs/media/01-dashboard.jpg" width="49%" alt="Main dashboard with financial KPIs and top-selling courses"> <img src="docs/media/02-graficos.jpg" width="49%" alt="Comparative revenue versus expenses charts across periods">
<img src="docs/media/03-vendas.jpg" width="49%" alt="Sales module with summary cards, filters, and paginated table"> <img src="docs/media/04-perfil.jpg" width="49%" alt="Account settings with profile, email and Discord notifications, and two-factor authentication">

</div>

## Main systems

- **Financial dashboard:** aggregates revenue, expenses, balance, and average ticket across preset or custom date ranges with comparative charts.
- **Sales management:** creates, edits, filters by course modality (in-person or online), and deletes sales while calculating discounts, taxes, commissions, and card fees on the server.
- **Expense management:** tracks fixed and variable expenses with due dates, payment status (paid or pending), and search by description.
- **Authentication and security:** protects access with token sessions, revocable cookie refresh tokens, and optional two-factor authentication.
  - account verification and password recovery by email
  - per-minute rate limiting to prevent abuse on API routes
- **Discord integration:** links user accounts via OAuth2 and dispatches scheduled financial summaries over Discord or email according to user preferences.
- **Demo mode:** provides one-click access with seeded fictional data, blocks destructive or external mutations, and resets automatically every six hours.
- **Interactive API documentation:** exposes all routes, input schemas, and responses through a Swagger interface served by the application itself.

## How to use

Open the [live demo](https://codicash-production.up.railway.app/) in any browser and click **Entrar com conta de demonstração** on the login screen. You can explore the dashboard, switch date filters, create, edit, and delete sample sales or expenses; the data returns to its initial state automatically.

To inspect the interactive API contract, open [`/docs`](https://codicash-production.up.railway.app/docs) directly in your browser.

## Architecture

The application splits the React web interface from the Fastify REST API backed by PostgreSQL through Prisma, and in production a single container serves both the built frontend assets and the API endpoints.

### How the systems talk to each other

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/architecture-en-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/media/architecture-en-light.svg">
  <img src="docs/media/architecture-en-dark.svg" width="100%" alt="Diagram: the browser uses the web panel, which sends requests to the API; the API guards demo mode, reads and writes the database and talks to Discord and email; monthly alerts query the database and send summaries">
</picture>

## Technical decisions

- **Single-container production packaging:** the API serves the compiled frontend assets directly in cloud deployments, avoiding cross-origin friction and keeping hosting down to one container.
- **Server-side demo guardrails:** request hooks block account changes and outbound integrations before route handlers execute, keeping the public demo interactive without risk of abuse.
- **Lazy reset with record caps:** fictional data refreshes on login or after six hours and caps records per demo user, keeping the free-tier database bounded.
- **Route-colocated API contracts:** each endpoint declares its own input, output, and auth schemas to drive Swagger automatically, reducing drift between docs and implementation.
- **Strict startup validation:** environment variables and external inputs are validated against schemas before the server accepts traffic, failing fast on missing configuration.
- **Server-side financial math:** discounts, taxes, commissions, and card fees are computed on the server and persisted with fixed decimal precision so UI totals always match stored values.

## Run locally

### Option 1 — Docker Compose (fastest)

1. Clone the repository and start the full stack (PostgreSQL, API, and web interface):
   ```bash
   git clone https://github.com/beperona123/CodiCash.git
   cd CodiCash
   docker compose up --build
   ```
2. Open the web app at `http://localhost:5173` and the Swagger API docs at `http://localhost:3000/docs`.

> **Automatic mode (`DEMO_MODE=auto`, Compose default):** if you start the project without real SMTP and Discord credentials, the API detects it automatically and boots in **demo mode** (quick demo login and seeded fictional data, no external accounts required). Once you provide real SMTP and Discord credentials (or set `DEMO_MODE=false`), the app starts in **full mode** with user registration, transactional emails, Discord OAuth2/bot, and scheduled jobs enabled.

### Option 2 — Local development (Node.js + PostgreSQL in Docker)

1. Start PostgreSQL and configure the back-end by copying `backend/.env.example` to `backend/.env` and `backend/.env.local`:
   ```bash
   docker compose up -d db
   cd backend
   npm install
   npm run prisma:generate
   npm run prisma:migrate
   npm run dev
   ```
2. In another terminal, configure `frontend/.env` from `frontend/.env.example` and start the web interface:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` (dashboard) and `http://localhost:3000/docs` (Swagger).

## Documentation

The technical docs in `docs/` are written directly from the codebase and database schema (in Portuguese), with a living documentation map maintained in the repository.

| Document | Description |
| --- | --- |
| [Architecture](docs/arquitetura.md) | System components, runtime topologies (full self-hosted vs. Railway + Neon demo), security, and CI/CD (in Portuguese). |
| [Data model](docs/dados.md) | Relational entities, relationships, enums, and migrations (in Portuguese). |
| [API Swagger](https://codicash-production.up.railway.app/docs) | Interactive reference of all API endpoints, parameters, and responses. |
| [Contributing](CONTRIBUTING.md) | Contribution flow, PR gate, and how to use the project's agent skills (in Portuguese). |

The automated back-end test suite runs HTTP integration tests against a dedicated PostgreSQL test database covering authentication flows, sales and expenses CRUD, dashboard indicators, and demo mode guardrails.

## License

This repository is licensed under the MIT License. See [LICENSE](LICENSE) for full text.
