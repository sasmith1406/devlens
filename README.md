# DevLens

**AI-powered software engineering intelligence platform.**

DevLens helps developers understand, analyze, and navigate unfamiliar codebases using AI-powered insights and repository analysis.

## Features

- **Dashboard:** View repository statistics and code quality metrics.
- **Repositories:** Connect GitHub repositories and explore their files.
- **Architecture:** Explore repository structure, dependencies, and generated architecture diagrams.
- **AI Chat:** Ask questions about your codebase using AI.
- **Analysis:** Generate AI-powered architecture analysis.
- **Code Quality:** Analyze code quality and identify potential issues.

## Tech Stack

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS

### Backend
- Node.js
- Express
- TypeScript
- Prisma ORM
- PostgreSQL

### AI and Integrations
- Google Gemini API
- GitHub API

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

## Prerequisites

- Node.js and npm
- PostgreSQL database
- Google Gemini API key
- GitHub account

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/sasmith1406/devlens.git
cd devlens
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a template.

Configure the following variables:

| Variable | Description |
|---|---|
| `PORT` | Backend server port. Defaults to `5000`. |
| `FRONTEND_URL` | Frontend origin allowed by CORS. |
| `DATABASE_URL` | PostgreSQL connection string. |
| `GEMINI_API_KEY` | Google Gemini API key. |
| `GITHUB_TOKEN` | Optional GitHub personal access token. |

Apply database migrations:

```bash
npx prisma migrate deploy
```

Start the backend:

```bash
npm run dev
```

The backend runs at `http://localhost:5000` by default.

### 3. Configure the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create a `.env.local` file containing:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

## Validation

Run frontend checks:

```bash
cd frontend
npm run lint
npm run build
```

Run the backend build:

```bash
cd backend
npm run build
```

## Environment and Security

- Never commit `.env` or `.env.local` files.
- Keep API keys and database credentials private.
- Use `.env.example` as a configuration template.
- Configure production frontend and backend URLs through environment variables.

## Project Status

DevLens is under active development. Features and documentation may evolve as the project progresses.

## License

No license has currently been specified.