# AI Ticket Workspace

A lightweight, AI-powered support workspace for creating, classifying, tracking, and resolving operational tickets.

The application uses Google Gemini to classify every new ticket, assign its priority, generate a concise summary, and recommend a next step. Tickets and their activity are persisted in PostgreSQL, while the complete environment runs locally with Docker Compose.

## Features

- Create tickets with a title, customer name, request description, and optional attachment URL or image.
- Automatically classify tickets into `Finance`, `Legal`, `Procurement`, or `Operations`.
- Automatically assign `High`, `Medium`, or `Low` priority.
- Generate a Spanish summary and a recommended next step with Gemini.
- Analyze an attached image together with the ticket description.
- View global and personal ticket metrics from the dashboard.
- Search and filter tickets by status, category, priority, or owner.
- Update ticket status, category, priority, and owner.
- Add comments from the ticket detail view.
- Review ticket activity through an audit log.
- Use a conversational AI assistant to query or propose ticket actions.
- Require explicit confirmation before the AI assistant creates or modifies tickets.
- Explore the application with administrator, support agent, and customer demo roles.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Backend | Node.js 20, Express 5, TypeScript, Zod |
| AI | Google Gemini 2.5 Flash |
| Database | PostgreSQL 15 |
| Infrastructure | Docker, Docker Compose |

## Architecture

```mermaid
flowchart LR
    U["User"] --> F["React + Vite frontend"]
    F -->|REST / JSON or multipart form data| B["Express API"]
    B -->|Structured prompts and optional image| G["Google Gemini"]
    G -->|Category, priority, summary, next step| B
    B -->|Tickets, comments, audit and chat data| P[("PostgreSQL")]
    B --> F
```

The project is divided into two applications:

- `frontend/`: React user interface, dashboard, ticket views, demo authentication, audit view, and AI assistant.
- `backend/`: REST API, request validation, Gemini integration, ticket workflows, audit logging, and database access.

PostgreSQL tables and indexes are initialized automatically when the backend starts. No manual migration command is required for a clean database.

## Ticket Creation and AI Data Flow

1. The user submits the ticket form from the React application.
2. The frontend sends the ticket as multipart form data to `POST /api/tickets`.
3. The backend validates the fields and stores the optional attachment URL. When an image is uploaded instead, it validates the file and generates its local URL.
4. The backend sends the title, request description, and optional image to Gemini.
5. Gemini returns structured JSON containing:
   - `category`
   - `priority`
   - `summary`
   - `next_step`
6. Zod validates the AI response before it is used.
7. The ticket and its AI-generated values are saved in PostgreSQL in a transaction.
8. Audit entries record the ticket creation and AI classification.
9. The created ticket is returned to the UI and displayed in the detail view.

## Prerequisites

- Docker Desktop or Docker Engine
- Docker Compose v2
- A Google Gemini API key

The Gemini key is necessary to demonstrate the real AI classification flow. Without a key, ticket creation uses the local classification fallback included in the backend.

## Setup

### 1. Clone or download the repository

Open a terminal in the project root, where `docker-compose.yml` is located.

### 2. Create the environment file

macOS or Linux:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### 3. Configure Gemini

Open `.env` and add a valid API key:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_ASSISTANT_MODEL=gemini-2.5-flash
```

### 4. Start the complete application

```bash
docker compose up --build
```

Docker Compose starts PostgreSQL, the Express API, and the React application. On the first run, image downloads and dependency installation may take a few minutes.

### 5. Open the application

- Web application: [http://localhost:5173](http://localhost:5173)
- Backend API: [http://localhost:5000/api](http://localhost:5000/api)

## Demo Users

Authentication is provided as a local demo flow so each application role can be reviewed quickly.

| Role | Email | Password | Access |
| --- | --- | --- | --- |
| Administrator | `admin@myhelpdesk.com` | `admin123` | All tickets, ticket management, audit log, and AI assistant |
| Support agent | `agente@myhelpdesk.com` | `agente123` | All tickets, ticket management, and AI assistant |
| Customer | `cliente@demo.com` | `cliente123` | Own tickets, comments, and AI assistant |

The login screen also displays these credentials and can populate them automatically.

## Suggested Demo Walkthrough

1. Sign in as the administrator.
2. Select **Nuevo Ticket**.
3. Enter a title, customer name, and detailed request.
4. Optionally provide an HTTP/HTTPS attachment URL or upload an image of up to 10 MB.
5. Create the ticket and wait for Gemini to classify it.
6. Open the created ticket and review its category, priority, summary, and recommended next step.
7. Change the status and assign a responsible owner.
8. Add a comment from the conversation section.
9. Return to the ticket list to verify the updated values and timestamps.
10. Open **Auditoría** to review the recorded activity.

## AI Usage

### Automatic classification

Gemini 2.5 Flash receives the ticket title and description and is instructed to return JSON with a fixed category and priority vocabulary. User-facing summary and next-step fields are generated in Spanish. When an image is attached, it is included in the same multimodal classification request.

### Conversational assistant

The assistant interprets Spanish or English requests and can:

- Create a ticket proposal.
- Summarize a ticket.
- Report ticket workload.
- Propose changes to one or multiple tickets.
- Provide troubleshooting follow-up guidance.

Any create or update action is stored as a pending proposal and requires confirmation in the UI before the backend applies it.

### Reliability controls

- JSON response mode for ticket classification.
- Zod validation for AI output and API input.
- Fixed category and priority values.
- Local keyword-based classification fallback when Gemini is unavailable.
- Explicit user confirmation before conversational actions mutate data.
- Database transactions for ticket updates and audit records.

## API Overview

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/tickets` | List all tickets |
| `POST` | `/api/tickets` | Create and classify a ticket |
| `GET` | `/api/tickets/:id` | Get a ticket and its comments |
| `PATCH` | `/api/tickets/:id` | Update status, owner, category, or priority |
| `POST` | `/api/tickets/:id/comments` | Add a comment |
| `GET` | `/api/audit-logs` | List audit records |
| `GET` | `/api/ai/history` | Get AI assistant conversation history |
| `POST` | `/api/ai/chat` | Send a message to the AI assistant |
| `POST` | `/api/ai/confirm` | Confirm or reject a proposed AI action |

Ticket creation uses `multipart/form-data` with these fields:

| Field | Required | Description |
| --- | --- | --- |
| `title` | Yes | Ticket title |
| `customer_name` | Yes | Customer name |
| `request_text` | Yes | Complete request description |
| `attachment_url` | No | HTTP/HTTPS URL for an attachment |
| `image` | No | JPEG, PNG, GIF, WebP, BMP, or AVIF image; maximum 10 MB |

`attachment_url` and `image` are mutually exclusive. When an image is uploaded, Gemini can analyze it as part of the classification request. A URL is stored as a ticket attachment and is not fetched by the backend.

## Database

The backend initializes these PostgreSQL tables:

| Table | Purpose |
| --- | --- |
| `tickets` | Ticket data, AI classification, assignment, and timestamps |
| `comments` | Ticket conversation history |
| `audit_logs` | Ticket creation and field-change records |
| `ai_chat_messages` | Per-user AI assistant history |
| `ai_pending_actions` | Confirmation-gated AI actions |

The `pgdata` Docker volume keeps database data between container restarts.

## Project Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── config/          # Environment validation
│   │   ├── database/        # PostgreSQL connection and schema initialization
│   │   ├── modules/
│   │   │   ├── assistant/   # Gemini classification and conversational assistant
│   │   │   ├── audit/       # Audit log endpoints and service
│   │   │   └── tickets/     # Ticket endpoints and business rules
│   │   ├── shared/          # Error and file helpers
│   │   ├── index.ts         # Express application entry point
│   │   └── routes.ts        # API routes
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/             # Main application composition
│   │   ├── features/        # Auth, tickets, dashboard, audit, and assistant
│   │   └── shared/          # API client, shared types, and components
│   ├── Dockerfile
│   └── package.json
├── .env.example
├── docker-compose.yml
└── README.md
```

## Useful Commands

Start or rebuild the application:

```bash
docker compose up --build
```

Start it in the background:

```bash
docker compose up --build -d
```

View service logs:

```bash
docker compose logs -f
```

Stop the application:

```bash
docker compose down
```

Stop the application and delete the local database volume:

```bash
docker compose down -v
```

## Quality Checks

Backend type check:

```bash
cd backend
npm install
npm run typecheck
```

Frontend type check, lint, and production build:

```bash
cd frontend
npm install
npm run typecheck
npm run lint
npm run build
```
