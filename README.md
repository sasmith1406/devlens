# DevLens

**AI-powered software engineering intelligence platform.**

DevLens helps developers understand, analyze, and navigate unfamiliar codebases through AI-powered insights, repository exploration, architecture analysis, and code quality assessment.

## Features

- **Dashboard:** View repository statistics, code quality metrics, and analysis summaries.
- **Repositories:** Connect GitHub repositories and explore their source files.
- **Architecture:** Explore repository structure, dependencies, and architecture diagrams.
- **AI Chat:** Ask questions about your codebase and receive AI-generated explanations.
- **Analysis:** Generate AI-powered architecture analysis to understand codebase design and structure.
- **Code Quality:** Analyze source code and identify potential quality issues with AI-generated findings.

## Screenshots

### Dashboard
![Dashboard](screenshots/dashboard.png)

### Repositories
![Repositories](screenshots/repositories.png)

### Architecture
![Architecture](screenshots/architecture.png)

### AI Chat
![AI Chat](screenshots/ai-chat.png)

### Analysis
![Analysis](screenshots/analysis.png)

### Code Quality
![Code Quality](screenshots/code-quality.png)

## Tech Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| AI | Google Gemini API |
| Integration | GitHub API |
| Deployment | Vercel, Render, Neon |

## Project Structure

```text
DevLens/
├── backend/
│   ├── prisma/
│   │   └── migrations/
│   ├── src/
│   │   ├── lib/
│   │   ├── routes/
│   │   └── server.ts
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   └── lib/
│   └── package.json
│
└── README.md
```

## Getting Started

### Prerequisites

- Node.js and npm
- PostgreSQL database
- Google Gemini API key
- GitHub account

### 1. Clone the Repository

```bash
git clone https://github.com/sasmith1406/devlens.git
cd devlens
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a template.

Configure the following environment variables:

| Variable | Description |
|---|---|
| `PORT` | Backend server port (default: 5000) |
| `FRONTEND_URL` | Frontend origin allowed by CORS |
| `DATABASE_URL` | PostgreSQL connection string |
| `DATABASE_URL_UNPOOLED` | Optional direct database connection for Prisma migrations |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GITHUB_TOKEN` | Optional GitHub personal access token |

Apply database migrations:

```bash
npx prisma migrate deploy
```

Start the backend:

```bash
npm run dev
```

The backend runs at `http://localhost:5000` by default.

### 3. Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

## Validation

Run the following checks before deployment.

**Frontend:**

```bash
cd frontend
npm run lint
npm run build
```

**Backend:**

```bash
cd backend
npm run build
```

## Deployment

DevLens uses the following services for production deployment:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** Neon PostgreSQL

Production environment variables are configured through the respective deployment platforms.

## Project Status

DevLens has implemented its six core modules: Dashboard, Repositories, Architecture, AI Chat, Analysis, and Code Quality.

The application has been deployed with a production backend and PostgreSQL database. Development has focused on functionality, reliability, error handling, and code quality.

## Environment and Security

- Never commit `.env` or `.env.local` files.
- Keep API keys and database credentials private.
- Use `.env.example` as a configuration template.
- Configure production URLs through environment variables.

## License

No license has currently been specified.