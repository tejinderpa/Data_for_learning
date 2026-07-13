# SyntheticEngine

AI-assisted synthetic data generation platform: design multi-table schemas, generate realistic datasets with referential integrity, preview in a playground, and export to CSV / JSON / Excel / SQL.

## Quick start

### Prerequisites

- **Python 3.11+** (3.13 works)
- **Node.js 18+**
- Optional: **Google AI API key** for AI schema / mentor / experiment features

### 1. Backend

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
# source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Windows; or: cp .env.example .env
# Edit .env and set GOOGLE_API_KEY if you want AI features

uvicorn app.main:app --reload --port 8000
```

API: [http://localhost:8000](http://localhost:8000)  
Docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### 2. Frontend

```bash
cd frontend
npm install
copy .env.example .env.local   # optional; defaults to localhost:8000
npm run dev
```

App: [http://localhost:3000](http://localhost:3000)

### Happy path

1. Open the app → pick an industry **template** (e.g. E-commerce)
2. Tweak fields on the **Canvas**, or link tables in **Graph View**
3. **Playground** → generate a sample (set row count)
4. **Export Dataset** → choose format, row count, CSV options → download

Optional **Seed** in the top bar makes generation reproducible.

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `GOOGLE_API_KEY` | For AI features | Gemini API key |
| `SUPABASE_URL` | Optional | Pipeline upload destination |
| `SUPABASE_KEY` | Optional | Supabase service key |

### Frontend (`frontend/.env.local`)

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_API_URL` | No | Default `http://localhost:8000/api/v1` |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Client Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Client Supabase anon key |

## Project structure

```
backend/app/
  api/routes.py          # HTTP API
  core/pipeline.py       # Generation pipeline
  core/relational_generator.py
  generators/            # Field type plugins
frontend/
  app/page.tsx           # Main shell
  store/schema.ts        # Schema + API client
  components/            # Canvas, export, experiment, …
```

## Features

- Multi-table schemas with PK/FK integrity
- Distributions, noise, missing values, formulas, constraints
- Industry templates + learning scenarios
- AI prompt → schema (Gemini)
- Playground preview + ML experiment lab
- Export CSV (ZIP for multi-table), JSON, Excel, SQL

## Notes

- Without `GOOGLE_API_KEY`, core generate/export still works; AI endpoints return an error toast.
- Supabase pipeline upload is optional and fails soft if not configured.
