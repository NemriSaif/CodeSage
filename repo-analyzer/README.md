# 🧙 CodeSage

**AI-Powered Repository Intelligence Platform**

Analyze any GitHub repository for code quality, security vulnerabilities, architecture insights, and get AI-powered explanations — all in one place.

> Built as a portfolio project showcasing full-stack development with NestJS, Next.js, and OpenAI integration.

## 🏗️ Project Structure

```
codesage/
├── apps/
│   ├── web/                    # Next.js Frontend
│   │   ├── app/               # App Router pages
│   │   ├── components/        # React components
│   │   └── lib/               # Utilities
│   │
│   └── api/                    # NestJS Backend
│       ├── src/
│       │   ├── repo/          # Repository cloning & detection
│       │   ├── analysis/      # Static analysis (ESLint, Semgrep)
│       │   ├── ai-runtime/    # OpenAI explanations
│       │   ├── report/        # Report aggregation & storage
│       │   └── common/        # Shared utilities
│       └── prisma/            # Database schema
│
├── packages/
│   └── shared/                 # Shared types & utilities
│
├── docker-compose.yml
└── package.json               # Workspace root
```

## 🚀 Tech Stack

- **Frontend**: Next.js 14, Tailwind CSS, shadcn/ui, Mermaid.js
- **Backend**: NestJS, TypeScript, REST API
- **Database**: PostgreSQL, Prisma ORM
- **AI**: OpenAI API
- **Static Analysis**: ESLint, Semgrep
- **Infrastructure**: Docker, docker-compose

## 📋 MVP Features

- [x] Accept public GitHub repository URL
- [x] Clone repository locally
- [x] Detect language & framework
- [x] Run ESLint static analysis
- [x] Run Semgrep security scan
- [x] Build basic dependency graph
- [x] Generate architecture summary
- [x] Identify top 5 risks
- [x] AI-powered explanations
- [x] Web dashboard display

## 🏃 Quick Start

```bash
# 1. Start the database
docker-compose -f docker-compose.dev.yml up -d

# 2. Install dependencies
npm install

# 3. Setup environment
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY

# 4. Run database migrations
npm run db:migrate

# 5. Start development servers
npm run dev:api     # NestJS backend at http://localhost:4000
npm run dev:web     # Next.js frontend at http://localhost:3000
```

## 🔗 Integration with Existing CodeSage

This backend (`repo-analyzer/`) is designed to replace the Supabase edge functions
in the main CodeSage project. The existing React frontend in `../src/` can be
migrated to Next.js or connected to this NestJS API.

**Migration Path:**
1. Existing components in `../src/components/` → Port to `apps/web/src/components/`
2. Supabase functions → Already replaced by NestJS modules
3. Keep the excellent UI/UX from the original project

## 📚 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/repos/analyze` | Start repository analysis |
| GET | `/api/repos/:id/status` | Get analysis status |
| GET | `/api/repos/:id/report` | Get full analysis report |
| GET | `/api/health` | Health check |

## 📄 License

MIT
