# OS3 — Complete Technical Knowledge Report

> **Read-only analysis.** No application source file was modified. The only file created by this analysis is this report.
>
> Analysis date: 2026-12-15
> Branch: `feature/os3-security-analysis`
> Commit analyzed: `368df7b` (Merge pull request #17 from KR0079384/features/cli-reference)

---

## 1. Project Overview

**OS3 – Open Source Security Score** is a developer-first, pre-installation software supply-chain security platform. It inspects npm package dependencies **before installation**, aggregates OSV vulnerability data, computes a 0–100 security score, surfaces "attack paths" through transitive dependencies, and exposes the results through:

- A React + TypeScript + Vite web dashboard (Firebase Hosting project `os3org-6c6ed`).
- A standalone Python CLI published on PyPI as `os3-security` (`os3 scan/graph/check-install`).
- A Python FastAPI backend that powers the web scan and AI Copilot endpoints.

**Core intent (per README/master-context):** detect known CVEs, identify attack paths via transitive dependencies, produce a security score, and (for the CLI) flag fake/low-trust packages — all without installing the target.

**Critical reality check (verified by execution):**

- The **CLI works end-to-end** against live npm + OSV (`os3 scan lodash` produced a coherent 78/100 MODERATE RISK report in ~2s).
- The **backend starts only with UTF-8 mode on Windows** (`PYTHONUTF8=1`) because `rag_pipeline.py` prints an emoji under the default cp1252 codepage. Without it the process crashes on import.
- The **backend severity classifier is demonstrably wrong**: it misclassifies CVSS vectors by crude string heuristics and over-counts "critical", producing `score=0 / Critical Risk` for `lodash` (CLI correctly reports a much better score). See §19.
- Three pages (`Explore.tsx`, `Compare.tsx`, `Intelligence.tsx`) are **cricket-player analysis UI with no routes** — unrelated dead code.
- `backend/api/copilot.py` imports `services.rag_pipeline`, which loads a sentence-transformer model at import time (heavy startup, network dependency on HuggingFace).

---

## 2. Complete Directory Structure

188 tracked files (per `git ls-files`). Directory tree (source only; `node_modules/`, `backend/venv/`, `dist/`, `.firebase/` cache, `os3_security.egg-info/` shown separately in §3).

```
OS3/
├── .github/
│   ├── workflows/
│   │   ├── validate_navigation.yml
│   │   └── workflows.md
│   └── (wiki navigation)
├── backend/
│   ├── api/
│   │   ├── copilot.py
│   │   ├── scan.py
│   │   └── api.md
│   ├── services/
│   │   ├── dependency_analyzer.py
│   │   ├── attack_path_detector.py
│   │   ├── osv_service.py
│   │   ├── npm_service.py
│   │   ├── rag_pipeline.py
│   │   ├── ollama_client.py
│   │   └── services.md
│   ├── data/
│   │   ├── os3_context.json
│   │   ├── vulnerabilities.json
│   │   └── (data wiki)
│   ├── main.py
│   ├── score_cli.py
│   ├── requirements.txt
│   ├── test_attack_detector.py
│   ├── test_dependencies.py
│   ├── test_osv.py
│   ├── test_recursive.py
│   └── venv/                     # excluded (local virtualenv)
├── os3-cli/
│   ├── os3/
│   │   ├── cli.py
│   │   ├── scan.py
│   │   ├── __init__.py
│   │   ├── os3.md
│   │   ├── engine/
│   │   │   ├── osv.py
│   │   │   ├── __init__.py
│   │   │   └── engine.md
│   │   └── backend/              # embedded copy of backend services
│   │       ├── main.py
│   │       ├── requirements.txt
│   │       ├── api/scan.py
│   │       ├── services/
│   │       │   ├── dependency_analyzer.py
│   │       │   ├── dependency_graph.py
│   │       │   ├── dependency_service.py
│   │       │   ├── npm_service.py
│   │       │   ├── osv_service.py
│   │       │   └── services.md
│   │       └── test_*.py, attack_path_test.py
│   ├── pyproject.toml
│   ├── setup.py
│   ├── requirements.txt
│   ├── MANIFEST.in
│   ├── os3-cli.md
│   ├── os3_security.egg-info/    # excluded (build artifact)
│   └── .gitignore
├── docs/
│   ├── desktop.md
│   └── docs.md
├── public/
│   ├── os3-logo.png
│   ├── os3-logo.svg
│   ├── favicon.ico
│   ├── placeholder.svg
│   ├── robots.txt
│   └── public.md
├── scripts/
│   ├── validate_wiki.py
│   └── scripts.md
├── src/
│   ├── pages/
│   │   ├── Landing.tsx  Desktop.tsx  Scan.tsx  Dashboard.tsx
│   │   ├── DependencyGraph.tsx  Vulnerabilities.tsx  AICopilot.tsx
│   │   ├── Recommendations.tsx  CLIReference.tsx  NotFound.tsx
│   │   ├── Explore.tsx  Compare.tsx  Intelligence.tsx   # cricket, unrouted
│   │   └── pages.md
│   ├── components/
│   │   ├── Navigation.tsx  NavLink.tsx  PageTransition.tsx
│   │   ├── Scoreboard.tsx  ScoreBar.tsx  DependencyGraph.tsx
│   │   ├── ui/               # ~44 shadcn/Radix primitives
│   │   └── ui.md
│   ├── lib/
│   │   ├── firebase.ts  utils.ts  lib.md
│   ├── services/
│   │   ├── api.ts  services.md
│   ├── hooks/
│   │   ├── use-mobile.tsx  use-toast.ts  hooks.md
│   ├── data/
│   │   ├── players.ts  data.md
│   ├── assets/
│   │   ├── cyber-bg-video.mp4  cricket-stadium-video.mp4
│   │   ├── cricket-stadium-bg.jpg  assets.md
│   ├── App.tsx  main.tsx  index.css  vite-env.d.ts  src.md
├── index.html
├── package.json / package-lock.json / bun.lock / bun.lockb
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── vite.config.ts  tailwind.config.ts  postcss.config.js
├── eslint.config.js  components.json
├── firebase.json  .firebaserc  .firebase/ (excluded cache)
├── primary.md  AGENTS.md  README.md
├── os3_project_master_context.md
├── report.json / report.txt
└── .gitignore
```

**Folder hierarchy (top-level):** `.github`, `backend`, `docs`, `os3-cli`, `public`, `scripts`, `src`, plus root config/docs and `.git`, `.firebase`, `dist` (excluded).

---

## 3. Total File and Folder Count

| Metric | Count |
|---|---|
| Tracked files (`git ls-files`) | **188** |
| Tracked directories | ~40 |
| `src/**` files | 91 |
| `os3-cli/**` files | 36 |
| `backend/**` files | 25 |
| `public/**` files | 6 |
| `.github/**` | 3 |
| `docs/**` | 2 |
| `scripts/**` | 2 |
| Root-level files/config | ~24 |

**File-type breakdown (tracked):** .tsx 70, .py 38, .md 29, .txt 10, .json 10, .ts 9, .js 2, .css 2, .svg 2, .mp4 2, plus 1 each of .ico/.png/.jpg/.cache/.lock/.lockb/.firebaserc/.yml/.toml/.html/.in/extensionless.

**Excluded from primary inventory (reported separately):**
- `node_modules/` — JS dependencies (huge, not source).
- `backend/venv/` — Python virtualenv (~3,300 dirs; contains torch/transformers/faiss etc.).
- `dist/` — Vite build output (currently the only ignored non-venv entry).
- `.firebase/` — Firebase Hosting cache (`hosting.*.cache`).
- `os3-cli/os3_security.egg-info/` — setuptools build metadata (PKG-INFO, SOURCES.txt, entry_points.txt, etc.).
- `__pycache__/`, `.pytest_cache/` — Python caches.

`backend/venv` and `os3_security.egg-info` are untracked but present on disk; they are excluded as dependency/build artifacts per the task rules.

---

## 4. Technology Stack

### Frontend (`src/`, root npm project)
| Concern | Technology | Version / notes | Files |
|---|---|---|---|
| Framework | React 18 | `react@^18.3.1`, `react-dom@^18.3.1` | `src/main.tsx`, `src/App.tsx` |
| Language | TypeScript | `typescript@^5.8.3`; `strict:false`, `noImplicitAny:false`, `noUnusedLocals:false` in `tsconfig.app.json` | all `src/**/*.ts(x)` |
| Build | Vite | `vite@^7.3.1`, `@vitejs/plugin-react-swc` | `vite.config.ts` |
| Routing | React Router DOM | `react-router-dom@^6.30.1` | `src/App.tsx` |
| Styling | Tailwind CSS | `tailwindcss@^3.4.17` + `tailwindcss-animate`, `autoprefixer`, `postcss` | `tailwind.config.ts`, `postcss.config.js`, `src/index.css` |
| UI primitives | Radix UI (many packages) + shadcn-style `src/components/ui/*` | `@radix-ui/react-*` (~25 packages) | `src/components/ui/*.tsx` |
| Variants/helpers | `class-variance-authority`, `clsx`, `tailwind-merge` | — | `src/lib/utils.ts` (`cn`) |
| Animations | Framer Motion | `framer-motion@^11.18.2` | pages, `PageTransition.tsx` |
| Charts | Recharts | `recharts@^2.15.4` | `src/pages/Dashboard.tsx` |
| Graphs | **ReactFlow is a dependency but NOT used**; DependencyGraph uses hand-rolled SVG | `reactflow@^11.11.4` (unused in practice) | `src/pages/DependencyGraph.tsx` |
| Data fetching | TanStack Query (`@tanstack/react-query@^5.83.0`) provided via `QueryClientProvider`; **effectively unused** (pages use `fetch`/local state) | `src/App.tsx` |
| Forms/validation | `react-hook-form`, `@hookform/resolvers`, `zod` present; **not used by any page** | — |
| Notifications | `sonner` (`<Sonner/>`) + custom `toaster`/Radix Toast | `src/App.tsx`, `components/ui/toaster.tsx` | |
| Tooltips | Radix Tooltip via `TooltipProvider` | `src/App.tsx` | |
| Icons | `lucide-react` | — | many |
| Firebase (client) | `firebase@^12.19.0` (Firestore) | `src/lib/firebase.ts`, `Scoreboard.tsx` | |
| Other installed-but-unused | `cmdk`, `vaul`, `embla-carousel-react`, `react-day-picker`, `react-hook-form`, `input-otp`, `react-resizable-panels`, `next-themes`, `date-fns`, `@radix-ui/react-*` many | — | — |
| Theme | Custom dark "cyber" palette in `src/index.css` (`--primary: 57 255 136` neon green, `--neon-red`, `--score-*`, `--cyber-grid` class) | `src/index.css`, `tailwind.config.ts` | |

> `tsconfig.app.json` is deliberately loose (`strict:false`, `noImplicitAny:false`, `noUnusedLocals:false`), which is why `any` and empty-interface lint errors do not break the build.

### Backend (`backend/`, Python 3.10 venv)
| Concern | Technology | Version / notes | Files |
|---|---|---|---|
| Framework | FastAPI + Uvicorn | `fastapi==0.110.0`, `uvicorn[standard]==0.29.0` | `backend/main.py`, `api/*` |
| Validation | Pydantic v2 | `pydantic==2.6.4` | `api/scan.py` (`PackageRequest`), `api/copilot.py` (`QuestionRequest`, `AnswerResponse`) |
| HTTP | `requests` | `requests==2.31.0` | `npm_service.py`, `osv_service.py`, `ollama_client.py` |
| Embeddings | `sentence-transformers` (all-MiniLM-L6-v2) | unpinned | `rag_pipeline.py` |
| Vector store | `faiss-cpu` (IndexFlatL2, in-memory) | unpinned | `rag_pipeline.py` |
| Numerics | `numpy` | unpinned | `rag_pipeline.py` |
| AI runtime | Ollama (`llama3:8b`) via HTTP | — | `ollama_client.py` |
| Firebase (server, legacy) | `firebase-admin` + Firestore | **not in requirements.txt**, needs `serviceAccountKey.json` | `score_cli.py` (broken/missing secret) |

### CLI (`os3-cli/`)
| Concern | Technology | Files |
|---|---|---|
| CLI framework | Typer | `os3/cli.py` |
| Styling | Rich (Console, Table, Panel, Tree) | `os3/cli.py` |
| HTTP | `requests` | `os3/scan.py`, `os3/engine/osv.py`, `cli.py` |
| Packaging | setuptools; `pyproject.toml` (name `os3-security`, version 0.2.0) **and** legacy `setup.py`; entry point `os3 = os3.cli:app` | `pyproject.toml`, `setup.py` |
| Runtime deps | `typer`, `rich`, `requests` | `pyproject.toml`, `requirements.txt` |
| Embedded backend | Copied FastAPI services under `os3/backend/` (duplicated, see §19) | `os3/backend/**` |

### External services
- **npm Registry** `https://registry.npmjs.org` — package metadata + dependency lists.
- **npm downloads** `https://api.npmjs.org/downloads/point/last-week/{pkg}` (CLI only).
- **OSV** `https://api.osv.dev/v1/query` — vulnerability advisories (both backend and CLI).
- **Ollama** `http://127.0.0.1:11434/api/generate` — local LLM `llama3:8b` (backend Copilot).
- **Firebase Firestore** — `scores` collection read by `Scoreboard.tsx` (client) and written by legacy `score_cli.py` (server, not wired into API).

### Technology-stack summary table

| Layer | Primary tech | Status |
|---|---|---|
| Frontend | React 18 + TS + Vite + Tailwind + Radix/shadcn + Framer Motion + Recharts | Fully implemented |
| Backend API | FastAPI + Pydantic + requests | Implemented; **broken at runtime on Windows without UTF-8**; severity logic buggy |
| AI/RAG | sentence-transformers + FAISS + Ollama llama3:8b | Implemented; heavy startup, HF download, model must be installed |
| Security engine | OSV API + npm registry | Implemented (CLI solid; backend severity buggy) |
| CLI | Typer + Rich + requests | Fully implemented and verified working |
| Database | Firebase Firestore (client read + legacy server write) | Partial / legacy; not integrated into scan flow |
| Hosting | Firebase Hosting (`dist`, SPA rewrite) | Config present |

---

## 5. Dependency Analysis

### Root `package.json` (frontend)
- **Scripts:** `dev` (vite, port **8080**, host `::`), `build` (`vite build`), `build:dev`, `lint` (`eslint .`), `preview`.
- **Dependencies actually used by app code:** react, react-dom, react-router-dom, framer-motion, recharts, lucide-react, clsx, tailwind-merge, class-variance-authority, firebase, sonner, @tanstack/react-query (provider only), several @radix-ui/* (used by `components/ui`).
- **Dependencies installed but effectively unused:** `reactflow` (DependencyGraph uses SVG), `react-hook-form`/`zod`/`@hookform/resolvers`/`@radix-ui/react-form` pieces, `cmdk`, `vaul`, `embla-carousel-react`, `react-day-picker`, `input-otp`, `react-resizable-panels`, `next-themes`, `date-fns`, `@radix-ui/react-menubar/navigation-menu/etc.`.
- **DevDependencies:** vite, @vitejs/plugin-react-swc, typescript, eslint + plugins, tailwindcss, autoprefixer, postcss, @types/*, `lovable-tagger` (dev-only tagger).
- **Working-tree change (uncommitted):** `firebase` bumped `^12.12.1` → `^12.19.0`; `package-lock.json` updated accordingly.

### `backend/requirements.txt`
```
fastapi==0.110.0
uvicorn[standard]==0.29.0
pydantic==2.6.4
requests==2.31.0
sentence-transformers
faiss-cpu
numpy
```
- `firebase-admin` (needed by `score_cli.py`) is **not** listed; `serviceAccountKey.json` is gitignored and absent → `score_cli.py` cannot run as-is.
- Unpinned `sentence-transformers`/`faiss-cpu`/`numpy` → non-reproducible.

### `os3-cli/`
- `pyproject.toml`: `os3-security` 0.2.0, requires-python >=3.9, deps typer/rich/requests, script `os3=os3.cli:app`.
- `setup.py`: same version/name, `find_packages()`, entry point `os3=os3.cli:app`, `python_requires>=3.8`. **Duplicate packaging sources** (pyproject + setup.py) — risk of divergent metadata.
- `os3-cli/requirements.txt`: typer/requests/rich. `os3-cli/os3/backend/requirements.txt`: fastapi/uvicorn/pydantic/requests (embedded backend, not installed with CLI).

### Duplicates / drift (important)
These are **byte-identical** between `backend/` and the embedded `os3-cli/os3/backend/`:
- `api/scan.py` == `os3/backend/api/scan.py`
- `services/dependency_analyzer.py` == `os3/backend/services/dependency_analyzer.py`
- `services/npm_service.py` == `os3/backend/services/npm_service.py`
- `services/osv_service.py` == `os3/backend/services/osv_service.py`

The CLI's real code path does **not** use these; it uses `os3/scan.py` + `os3/engine/osv.py`, which are separate (and better) implementations. The embedded backend is effectively dead weight inside the CLI distribution.

### Validation performed (read-only, executed)
- `python -m py_compile` on **all** backend and CLI Python files: **OK** (no syntax errors). `scripts/validate_wiki.py`: OK.
- `npx tsc -p tsconfig.app.json --noEmit`: **no output → passes**.
- `npx eslint .`: **9 errors, 7 warnings** (see §19).
- Live `os3 scan lodash`: works (78/100).
- Live backend `/api/expand-node?package=express`: returns 28 nodes/edges.
- Live backend `/api/scan-package lodash`: **returns score 0 / Critical Risk with deps 0** (bug, §19).
- Live backend with `PYTHONUTF8=1`: starts, `/api/copilot/health` OK.

---

## 6. File-by-File Explanation

Legend: **Used** = on a live code path; **Partial** = exists but broken/legacy; **Dead** = unrouted/unused; **Duplicate** = copy.

### Root / config
- **`primary.md`** — Repository map + navigation table + agent navigation rule. Docs only.
- **`AGENTS.md`** — Agent instructions (context discovery, wiki maintenance). Docs only.
- **`README.md`** — Marketing/overview + setup + architecture diagram (claims FAISS/Ollama/Firebase). Partially aspirational (see §11).
- **`os3_project_master_context.md`** — LLM context/roadmap doc; describes *intended* algorithms (score formula, multi-ecosystem) that differ from actual code. Docs only.
- **`package.json`** — Frontend manifest (see §5). **Used.**
- **`package-lock.json`, `bun.lock`, `bun.lockb`** — Lockfiles (npm + bun). `bun.lock*` appear unused by the configured scripts (npm/vite). **Unused/duplicate.**
- **`vite.config.ts`** — Vite config: dev server `host:"::", port:8080`, `@`→`./src` alias, `lovable-tagger` in dev. **Used.**
- **`tsconfig.json` / `tsconfig.app.json` / `tsconfig.node.json`** — TS configs; app config is lax (see §4). **Used for typecheck/build.**
- **`tailwind.config.ts`** — Tailwind theme (cyber/neon/score palettes, animations). Uses `require("tailwindcss-animate")` in an ESM file → lint error. **Used.**
- **`postcss.config.js`** — Tailwind + Autoprefixer. **Used.**
- **`eslint.config.js`** — ESLint flat config. **Used.**
- **`components.json`** — shadcn component registry metadata. Config.
- **`index.html`** — Vite HTML entry (`#root`, loads `/src/main.tsx`). **Used.**
- **`firebase.json`** — Hosting: public `dist`, SPA rewrite to `/index.html`. **Used (deploy).**
- **`.firebaserc`** — default project `os3org-6c6ed`. Config.
- **`.gitignore`** — Excludes node_modules/dist/venv/serviceAccountKey.json etc. Config.
- **`report.json`, `report.txt`** — Sample CLI output for `express`. **Stale/buggy** (score 0, leaks Rich tags — see §19).
- **`os3_project_master_context.md`, `primary.md`, `AGENTS.md`, `README.md`** — docs.

### Frontend — app shell
- **`src/main.tsx`** — `createRoot(...).render(<App/>)` + imports `index.css`. Entry.
- **`src/App.tsx`** — Wraps `QueryClientProvider`, `TooltipProvider`, `Toaster`, `Sonner`, `BrowserRouter`; defines `AnimatedRoutes` with `AnimatePresence mode="wait"` keyed on `location.pathname`; routes: `/`, `/desktop`, `/scan`, `/dashboard`, `/graph`, `/vulnerabilities`, `/copilot`, `/recommendations`, `/cli-reference`, `*`→NotFound. **Used.** (Note: `Explore/Compare/Intelligence` not routed.)
- **`src/index.css`** — CSS variables for cyber theme (`--primary` neon green, `--neon-red/yellow/cyan`, `--score-*`, chart, sidebar), `.cyber-grid`, etc. **Used** (styling).
- **`src/vite-env.d.ts`** — Vite client types. Config.
- **`src/lib/utils.ts`** — `cn()` = `twMerge(clsx(inputs))`. **Used** everywhere.
- **`src/lib/firebase.ts`** — Initializes Firebase with a **hard-coded** config (apiKey, projectId `os3org-6c6ed`, etc.) and exports `db` (Firestore). **Used** by `Scoreboard.tsx`. **Security concern:** web API keys in client source are semi-public by design but the project id/app config is committed; note that Firebase web config is not a secret, but no security rules are evidenced here.
- **`src/services/api.ts`** — Frontend API client + TypeScript types. Exports `scanPackage(packageName)` → `POST http://127.0.0.1:8000/api/scan-package` `{package_name}`; returns `ScanResponse` or a zero/"Error" fallback on failure. Defines many types (`ScanResponse`, `WorkspaceFinding`, `DependencyItem`, `PolicyEvaluation`, `WorkspaceProject`, `WorkspaceScanResult`, `Severity`, `Vulnerability`, `DependencyGraph`, `GraphNode/Edge`). **Used** by `Scan.tsx`, `Desktop.tsx`. The extra Workspace types are largely for `Desktop.tsx` demo data.
- **`src/components/Navigation.tsx`** — Fixed top bar; logo link `/`; nav items (Home, Desktop, Scan, Dashboard, Dependency Graph, Vulnerabilities, AI Copilot, Recommendations, CLI Reference). Active state via `useLocation`. **Used.**
- **`src/components/NavLink.tsx`** — Small nav link helper (used by `ui/navigation-menu.tsx` pattern). Minor.
- **`src/components/PageTransition.tsx`** — Framer Motion wrapper for route transitions. **Used** by pages.
- **`src/components/ScoreBar.tsx`** — `ScoreBar` (colored horizontal bar via `metric-bar`/classes) and `ScoreDisplay`; color thresholds 80/65/50/35. **Used** by `Explore.tsx`, `Intelligence.tsx` (dead pages) and possibly others.
- **`src/components/Scoreboard.tsx`** — Firestore live listener: `query(collection(db,"scores"), orderBy("security_score","desc"))`, `onSnapshot`, renders a table of package/score/risk/AnalysedBy. **Used** by `Dashboard.tsx`. Depends on `scores` docs written by legacy `score_cli.py`.
- **`src/components/DependencyGraph.tsx`** — Small presentational graph component (different from the page). Check usage: not referenced by routed pages (the page is `pages/DependencyGraph.tsx`). Likely **unused/duplicate**.
- **`src/components/ui/*`** (~44 files) — shadcn/Radix primitives (button, card, input, table, tabs, dialog, dropdown-menu, sidebar, tooltip, toast, etc.). **Used** across pages. Two lint errors (`command.tsx`, `textarea.tsx` empty interface) and several fast-refresh warnings.

### Frontend — pages (routed)
- **`src/pages/Landing.tsx`** — Marketing hero + 6 feature cards + CTA + footer. Animated network nodes, video bg, stats "50K+/12K+/99.2%" (marketing claims, not telemetry). Links to `/scan`, `/dashboard`. **Used** (`/`).
- **`src/pages/Scan.tsx`** — Input package → `scanPackage()` → shows gamified "Cyber Scanner Console" (fake progress intervals, random XP/threats, rotating radar) then a "Scan Complete" card → `navigate("/dashboard", {state:{...}})` passing dependencies/vulnerabilities/score/status/graph/attackPaths/severity. **Important:** the progress/XP/threat UI is **decorative animation**, not real scan progress; results come from the API response. **Used** (`/scan`).
- **`src/pages/Dashboard.tsx`** — Reads `location.state`; **reimplements the scoring formula locally** (critical×15 + high×10 + medium×5 + low×2, attack×5, dep floor(deps/5), clamp 0). Renders circular score gauge, stat cards, Recharts severity bar chart, score-breakdown list, attack paths, `<Scoreboard/>`, and "View Dependency Graph" → `/graph` with state. **Used** (`/dashboard`). Duplicates backend/CLI scoring logic (drift risk).
- **`src/pages/DependencyGraph.tsx`** — Renders an SVG graph from `location.state.graph`; deterministic grid layout (root center, others in rows of 8); highlights attack edges/nodes red when `showAttackPaths`; clicking a node calls `GET /api/expand-node?package=...` and merges new nodes/edges (dedup by id/source/target). "Highlight Attack Paths" button. **Used** (`/graph`). Note: `expand-node` returns only the target's **direct** deps (one level), and the initial graph from `/api/scan-package` contains **only the root node** (see backend `scan.py`), so the graph starts nearly empty and grows on click.
- **`src/pages/Vulnerabilities.tsx`** — Static hardcoded list of 5 CVEs (lodash, qs, express, cross-spawn, follow-redirects) with severity/CVSS/fix; links to NVD. **No API call** — demo data. **Used** (`/vulnerabilities`) but static.
- **`src/pages/AICopilot.tsx`** — Chat UI; streams from `POST http://localhost:8000/api/copilot/ask-stream`; appends tokens; suggestions; auto-scroll; error message guides to run FastAPI+Ollama. **Used** (`/copilot`).
- **`src/pages/Recommendations.tsx`** — Static hardcoded "current → suggested" upgrade cards (lodash/qs/express/cross-spawn) + "Apply All Fixes" (non-functional button). **No API.** **Used** (`/recommendations`) but static.
- **`src/pages/CLIReference.tsx`** — Documentation page for CLI commands (scan/graph/check-install/check-python-installed) with synopsis/examples/sample output; copy-to-code-blocks; notes that output is illustrative. Static content derived from `os3-cli/os3/cli.py`. **Used** (`/cli-reference`).
- **`src/pages/Desktop.tsx`** (~1407 lines) — "Desktop" workspace/demo: preset projects, `generatePolicyEvaluation()` (rules: CVSS≥9 ceiling, zero-critical, no attack paths, license, provenance → ALLOW/WARN/BLOCK), a large **hardcoded** initial findings/dependencies/policy/graph dataset, `runWorkspaceScan()` calls `scanPackage(target)` and maps results into `WorkspaceFinding[]`/`DependencyItem[]`, plus fake stage progress. **Used** (`/desktop`). Most of the rich "workspace" UI is seeded demo data; live API only partially overrides it.
- **`src/pages/Explore.tsx`, `Compare.tsx`, `Intelligence.tsx`** — **Cricket player analytics** (batters/bowlers from `src/data/players.ts`) with search/filter/sort and score bars. **Not routed** (no entry in `App.tsx`) → dead/unrelated code. `Intelligence.tsx` describes "PULSE" cricket methodology. **Dead.**

### Frontend — hooks/data
- **`src/hooks/use-mobile.tsx`** — Mobile-viewport detection hook. Used by `ui/sidebar.tsx`.
- **`src/hooks/use-toast.ts`** — Toast state/hook (dual with `components/ui/use-toast.ts` — **duplicate**). Used by toast primitives.
- **`src/data/players.ts`** — Cricket batter/bowler data. Used only by dead pages.
- **`src/services/services.md`, `src/hooks/hooks.md`, `src/data/data.md`, `src/lib/lib.md`, `src/components/ui/ui.md`, `src/pages/pages.md`, `src/src.md`, etc.** — Per-directory wiki/index markdown (navigation). Docs; some describe files that don't exist (e.g. `services.md` mentions `api.ts` — which does exist — but `src/lib/api.ts` does not; docs drift).

### Backend — Python (`backend/`)
- **`backend/main.py`** — FastAPI app ("OS³ Security Scanner", v1.0.0); CORS allowlist `http://localhost:8080`,`http://127.0.0.1:8080` (note: Vite dev runs on **8080** here, but frontend fetches `127.0.0.1:8000`); includes `scan_router` and `copilot_router` under `/api`. `/` returns a message. **Used.** ⚠️ CORS does not include `:8000` (the backend's own port) — irrelevant for server-to-server but relevant if the frontend were served from 8000; the frontend calls 8000 directly, so CORS applies to the *browser origin* (5173/8080), which is **not** allowed → browser CORS may block cross-origin calls unless the dev server is 8080 and matches. This is a real config risk (see §19).
- **`backend/api/scan.py`** — `PackageRequest{package_name}`; `POST /api/scan-package`:
  1. `scan_dependency_tree(package)` (max_depth **2**, cycle-safe via `visited`).
  2. If `None` → `{"error":"package_not_found"}`.
  3. `collect_all_packages(tree)`; for each pkg `get_vulnerabilities(pkg)` (skip failures); accumulate `vulnerability_details`, vulnerable pkg names, and severity counts.
  4. `find_attack_paths(tree, vulnerable_packages)`.
  5. `calculate_security_score(severity, attack_paths, len(all_packages)-1)` — formula in §9.
  6. Status buckets: ≥80 Secure, ≥60 Moderate Risk, ≥40 High Risk, else Critical Risk.
  7. Returns package, score, status, dependencies_found (= n−1), dependencies list, vulnerability count, severity, details, attack paths, and a `graph` containing **only the root node** (no edges).
  `GET /api/expand-node?package=` → `get_dependencies(pkg)` and returns direct children as nodes/edges (one level). **Used** by frontend (with bugs noted).
- **`backend/api/copilot.py`** — `POST /api/copilot/ask` (RAG retrieve → build prompt → blocking Ollama → JSON `{answer, context_used}`) and `POST /api/copilot/ask-stream` (StreamingResponse of tokens, `X-Accel-Buffering: no`); shared `build_prompt`; `GET /api/copilot/health`. Catches exceptions and returns error text (stream endpoint returns a 200 streaming error). **Used** by AICopilot page.
- **`backend/services/npm_service.py`** — `package_exists` (GET registry, 200?) and `get_dependencies` (GET `/{pkg}`, returns `list(versions[dist-tags.latest].dependencies.keys())`; 404→None, other non-200→[]). **Used.**
- **`backend/services/osv_service.py`** — `classify_severity(cvss_vector)` crude heuristic (see §19 bug); `get_vulnerabilities(pkg, ecosystem="npm")` POSTs to OSV, counts severity by iterating `vulns[].severity[]` entries (not per vuln; empty severity skipped). Returns `{success, vulnerability_count, vulnerabilities[], severity}`. **Used but buggy.**
- **`backend/services/dependency_analyzer.py`** — `scan_dependency_tree(pkg, depth=0, max_depth=2, visited)` DFS with cycle guard and depth cap; `collect_all_packages(tree)` DFS set→list; `tree_to_graph(tree)` (defined but **unused** by API). **Used** (first two).
- **`backend/services/attack_path_detector.py`** — `find_attack_paths(tree, vulnerable_packages)`: DFS; a path is recorded when current node is vulnerable **and** ≥2 vulnerable nodes in chain **and** length ≥3. **Used.** (Note: requires a vulnerable root or an intermediate+leaf; single vulnerable node alone won't count unless chain has ≥2 vulnerable.)
- **`backend/services/rag_pipeline.py`** — Loads `all-MiniLM-L6-v2`, reads `backend/data/os3_context.json` + `vulnerabilities.json`, builds ~5+n documents, encodes, builds in-memory `faiss.IndexFlatL2`, `retrieve(query, top_k=4)`. **Used** by copilot. **Bugs:** emoji `print` breaks Windows non-UTF8 startup; model download at import; `vulnerabilities.json` data is not actually used by OSV (it's a static seed for RAG only).
- **`backend/services/ollama_client.py`** — `ask_ollama(prompt)` (blocking POST `/api/generate`, model `llama3:8b`, timeout 60) and `ask_ollama_stream(prompt)` (generator over NDJSON). Returns friendly error strings on connection/timeout. **Used** by copilot. Working-tree diff only adds trailing whitespace/newlines.
- **`backend/score_cli.py`** — Interactive script to write a score to Firestore `scores` using `firebase-admin` + `serviceAccountKey.json`. **Legacy/Broken:** dependency not in requirements, secret missing, unused by API.
- **`backend/data/os3_context.json`** — RAG seed (project/problem/solution/features/how_to_use/tech_stack). Used by `rag_pipeline`.
- **`backend/data/vulnerabilities.json`** — 8 hardcoded CVE records (lodash/axios/jsonwebtoken/express/moment/node-fetch/minimist/requests). Used **only** as RAG seed (not for live scanning). Note some version/CVE pairs are inaccurate.
- **`backend/test_*.py`** — Manual smoke scripts (attack detector, deps, osv, recursive) that print results; not pytest (no asserts). `attack_path_test.py` (only in CLI backend) has a **local reimplementation** of `find_attack_paths` with different semantics.
- **`backend/services/services.md`, `backend/api/api.md`** — Wiki index docs.

### CLI (`os3-cli/`) — the working scanner
- **`os3/cli.py`** — Typer app. Commands: `scan`, `graph`, `check-install`, `check-python-installed`. Helpers: `evaluate_package` (npm trust: downloads<100 → −40, <1000 → −20, versions<5 → −20; ≥40 HIGH RISK fake, ≥70 Trusted), `calculate_score` (ratio-based vuln penalty capped 40; dep penalty 10 if >50 deps / 5 if >20; attack penalty min(n*2,10); +5 trust boost if >20 deps; clamp 20–100), `risk_level` (**returns Rich markup strings — leaks into reports**), `generate_report` (JSON or text), `load_scan_result`, `fetch_npm_info`, `fetch_downloads`, `is_suspicious_package`. `scan` prints trust panel, report table, score breakdown, attack paths, top-3 vulns, optional `--report`, duration. **Used/verified working.**
- **`os3/scan.py`** — `run_package_scan(package, ecosystem="npm")`: bounded recursive tree (`max_depth=2`, `visited`), collect packages, per-pkg OSV via engine, parse/dedupe, count severity, find attack paths; returns dict with `package, dependencies[], vulnerability_details[], attack_paths[], severity, vulnerabilities`. **Used/verified.**
- **`os3/engine/osv.py`** — OSV client + normalization. `_bucket_from_cvss_score_string` (numeric thresholds ≥9 critical/≥7 high/≥4 medium), `_bucket_from_cvss_vector` (vector heuristic), `_severity_from_osv_record` (prefers `database_specific.severity` label, else max of CVSS buckets), `parse_vulnerabilities` (id/summary/severity), `count_severity`, `deduplicate_vulnerabilities` (by id), `get_vulnerabilities`. **Better than backend classifier** (picks max bucket, handles CVSS4 vectors). **Used.**
- **`os3/backend/**`** — Embedded copies of FastAPI app + services (`main.py`, `api/scan.py`, `services/*`, tests). **Dead** for CLI usage; duplicates backend (see §5).
- **`pyproject.toml` / `setup.py`** — Packaging (duplicate metadata; see §5).
- **`os3-cli/requirements.txt`, `os3-cli/os3/backend/requirements.txt`, `MANIFEST.in`, `.gitignore`** — Packaging/deps.

### Docs / scripts / CI
- **`scripts/validate_wiki.py`** — CI validator: every meaningful dir needs `<folder>.md` listing all child files/subdirs, `primary.md` links valid, no broken links, no stale entries. **Used** by GitHub Actions.
- **`.github/workflows/validate_navigation.yml`** — On PR to main: checkout + setup-python + run `validate_wiki.py`. **Used.**
- **`docs/desktop.md`, `docs/docs.md`, per-dir `*.md` wiki files** — Navigation/architecture docs (Obsidian-style). Not source.

---

## 7. System Architecture (actual, not aspirational)

```mermaid
flowchart TB
  subgraph FE["Frontend — React 18 + TS + Vite (src/)"]
    Routes["App.tsx / AnimatedRoutes<br/>React Router 6"]
    Pages["Pages: Landing, Scan, Dashboard,<br/>DependencyGraph, Vulnerabilities,<br/>AICopilot, Recommendations, CLIReference, Desktop"]
    ApiClient["services/api.ts<br/>scanPackage() fetch"]
    Firebase["lib/firebase.ts (Firestore)<br/>Scoreboard.tsx live 'scores'"]
    Routes --> Pages
    Pages --> ApiClient
    Dashboard --> Firebase
  end

  subgraph BE["Backend — FastAPI (backend/) :8000"]
    ScanAPI["api/scan.py<br/>/api/scan-package, /api/expand-node"]
    CopilotAPI["api/copilot.py<br/>/api/copilot/ask, /ask-stream, /health"]
    Main["main.py (CORS, routers)"]
    ScanAPI --> Main
    CopilotAPI --> Main
  end

  subgraph ENG["Security engine (Python)"]
    DepAn["services/dependency_analyzer.py<br/>tree max_depth=2"]
    NpmSvc["services/npm_service.py<br/>registry.npmjs.org"]
    OsvSvc["services/osv_service.py<br/>api.osv.dev (buggy classifier)"]
    Attack["services/attack_path_detector.py"]
    Score["calculate_security_score (in api/scan.py)"]
    DepAn --> NpmSvc
    DepAn --> OsvSvc
    OsvSvc --> Attack
    Attack --> Score
  end

  subgraph RAG["AI / RAG"]
    Rag["services/rag_pipeline.py<br/>MiniLM-L6-v2 + FAISS"]
    Ollama["services/ollama_client.py<br/>ollama.com localhost:11434 llama3:8b"]
    Rag --> Ollama
  end

  subgraph CLI["CLI — Typer/Rich (os3-cli/)"]
    Cli["os3/cli.py (scan/graph/check-install)"]
    CliScan["os3/scan.py + engine/osv.py<br/>independent path"]
    CliScan --> NpmExt["registry.npmjs.org / api.npmjs.org"]
    CliScan --> OsvExt["api.osv.dev"]
  end

  ApiClient -- "HTTP JSON" --> ScanAPI
  ApiClient -- "HTTP stream" --> CopilotAPI
  CopilotAPI --> Rag
  ScanAPI --> ENG

  classDef broken fill:#ffe0e0,stroke:#c33;
  class ScanAPI,OsvSvc,Rag broken;
```

Notes: The CLI does **not** talk to the backend — it is fully local (npm + OSV directly). The backend is only for the web + Copilot. `reactflow`, TanStack Query, react-hook-form/zod are installed but not on the live data path.

---

## 8. End-to-End Workflow

### A. Web scan (primary implemented flow)
1. User opens `/scan` (`Scan.tsx`), types a package, clicks **Scan** → `startScan()`.
2. `scanPackage(name)` in `src/services/api.ts` → `POST http://127.0.0.1:8000/api/scan-package` body `{"package_name": name}` (note hardcoded port 8000; dev server port 8080/5173 is the origin, so CORS must allow it — backend CORS only allows 8080/127.0.0.1:8080).
3. Backend `api/scan.py::scan_package`:
   a. `scan_dependency_tree(pkg)` — recursive, **max_depth 2**, cycle-safe → tree `{name, dependencies:[...]}`; `None` if package missing → `package_not_found`.
   b. `collect_all_packages(tree)` → unique list (root + depth ≤2 deps).
   c. For each package: `get_vulnerabilities(pkg)` → OSV POST → `{vulnerabilities[], severity{...}}` (backend classifier). Failures skipped.
   d. `find_attack_paths(tree, vulnerable_packages)`.
   e. `calculate_security_score(...)` (§9) → score; status buckets.
   f. Return JSON: `package, security_score, status, dependencies_found (n−1), dependencies[], vulnerabilities (count), severity{}, vulnerability_details[], attack_paths[][], graph{ nodes:[root only], edges:[] }`.
4. Frontend stores results and shows the **decorative** console animation (progress/XP/threats are fake timers, not tied to backend progress), then a "Scan Complete" card → **View Results** → `navigate("/dashboard", {state:{...}})`.
5. `Dashboard.tsx` recomputes score locally (same formula) and renders gauge, stats, Recharts severity chart, breakdown, attack paths, `<Scoreboard/>` (Firestore `scores`), and links to `/graph` with state.
6. `/graph` (`DependencyGraph.tsx`) renders the (root-only) SVG graph; clicking a node calls `GET /api/expand-node?package=X` to add its **direct** dependencies (one level). "Highlight Attack Paths" recolors attack edges/nodes.

**Important gaps:** the initial graph is root-only; expansion is shallow (direct deps only); severity/score on Dashboard are recomputed client-side and can diverge from backend if classifier logic changes; `Vulnerabilities` and `Recommendations` are static, not derived from the scan.

### B. AI Copilot flow
1. `/copilot` (`AICopilot.tsx`) sends `POST http://localhost:8000/api/copilot/ask-stream` `{question}` and streams tokens via `fetch` + `ReadableStream`.
2. `api/copilot.py::ask_copilot_stream` → `rag_pipeline.retrieve(question, top_k=4)` (FAISS over MiniLM embeddings of `os3_context.json` + `vulnerabilities.json`) → `build_prompt` → `ask_ollama_stream` (Ollama `/api/generate`, `llama3:8b`, stream) → NDJSON tokens returned as `text/plain`.
3. Non-stream `POST /api/copilot/ask` returns `{answer, context_used}` via blocking Ollama (60s).

### C. CLI flow (verified working)
1. `os3 scan <pkg> [--report file]` (`os3/cli.py`):
   - `evaluate_package` → npm trust (downloads/version count) panel.
   - `load_scan_result` → `run_package_scan` (`os3/scan.py`) → bounded tree (depth 2), per-pkg OSV (`os3/engine/osv.py`), parse/dedupe/count, attack paths.
   - `calculate_score` (ratio-based, §9) → `risk_level` → Rich tables/breakdown/top-3; `--report` writes JSON or text; prints duration.
2. `os3 graph <pkg>` → same scan → Rich `Tree` of first 15 deps.
3. `os3 check-install <pkg>` → scan + score → verdict (<40 warning, 40–69 moderate, ≥70 safe).
4. `os3 check-python-installed` → `python --version` subprocess.

### D. Backend startup
`uvicorn main:app --reload --port 8000` from `backend/`. **Requires UTF-8 mode on Windows** (see §19) or the emoji print in `rag_pipeline.py` raises `UnicodeEncodeError` at import. RAG model loads (~HF download on first run).

---

## 9. Security Scoring Methodology (actual code)

### Backend (`backend/api/scan.py::calculate_security_score`)
Inputs: `severity {critical,high,medium,low}`, `attack_paths` (list), `dependencies` (int = n−1).
```
vulnerability_penalty = critical*15 + high*10 + medium*5 + low*2
attack_penalty        = len(attack_paths) * 5
dependency_penalty    = int(dependencies / 5)      # floor
score = max(0, 100 - (vulnerability_penalty + attack_penalty + dependency_penalty))
```
- **No cap** on vulnerability penalty; score floors at 0.
- Status: ≥80 Secure, ≥60 Moderate Risk, ≥40 High Risk, else Critical Risk.
- **Bug:** severity counts come from a crude classifier that over-counts "critical" and counts OSV `severity[]` entries (not unique vulns) and skips entries with empty severity → wrong inputs (§19). For lodash it yields 4/3/3/1 → score 0.

### CLI (`os3/cli.py::calculate_score`)
Inputs: `dependencies` (list), counts C/H/M/L, `attack_paths`.
```
total = C+H+M+L
if total>0:
  vuln_penalty = (C/total)*40 + (H/total)*25 + (M/total)*15 + (L/total)*5   # ≤ 40
else: 0
dep_penalty = 10 if len(deps)>50 else 5 if len(deps)>20 else 0
attack_penalty = min(len(attack_paths)*2, 10)
score = 100 - vuln_penalty - dep_penalty - attack_penalty
trust_boost = 5 if len(deps)>20 else 0
score = clamp(score + trust_boost, 20, 100)
```
- Ratio-based (scale-invariant), capped vuln penalty 40, attack cap 10, clamp 20–100. This is why CLI lodash (1/4/5/0) → 78 while backend gave 0.

### Divergence / frontend duplicate
- `Dashboard.tsx` re-implements the **backend** formula (not CLI): c*15+h*10+m*5+l*2, attack*5, floor(deps/5), floor 0.
- `os3_project_master_context.md` claims a *different* formula (100 − vuln − attack − dep/5 + trust boost, critical −15 etc.) and "CLI ratio-based capped at 40" — partly matches CLI, but the doc is aspirational and not authoritative.

### Missing / not implemented (do not assume)
- No CVSS **numeric** parsing on the backend (string heuristic only); CLI parses numeric scores and prefers `database_specific.severity`.
- No CVSS environmental/threat metrics, no EPSS, no reachability/exploitability analysis, no KEV.
- No fix-version resolution (only text `fix` in static JSON; CLI shows OSV ids/summaries, no patched version ranges).
- No transitive depth > 2 on either path (max_depth=2), so deeper transitive vulns are missed.
- No fake-package detection in the **backend/web** (only CLI `evaluate_package` heuristics on downloads/versions).
- No SBOM (CycloneDX/SPDX), no CI gate, no GitHub Action.

---

## 10. Vulnerability Detection Workflow

1. **Package metadata:** npm registry `GET /{pkg}` → `dist-tags.latest` → `versions[latest].dependencies` (direct deps only; **no dev/optional/peer**, no version pinning resolution). Recursion depth capped at 2 with `visited` cycle guard.
2. **Vulnerability lookup:** OSV `POST /v1/query` `{"package":{"name,"ecosystem":"npm"}}` → `vulns[]`.
3. **Normalization:**
   - CLI: prefer `database_specific.severity` (MODERATE→MEDIUM, INFO/INFORMATIONAL/NONE→LOW, map HIGH/CRITICAL), else max of CVSS buckets from `severity[].score` (numeric thresholds or vector heuristics). Dedupe by `id`.
   - Backend: per-`severity[]` entry string heuristic; counts entries not vulns; skips empty.
4. **Aggregation:** severity totals, unique vulnerability details (CLI dedupes), vulnerable package set.
5. **Attack paths:** DFS; record chain when it contains ≥2 vulnerable nodes and length ≥3 (root vulnerable + vulnerable leaf, or two+ vulnerable along a chain).
6. **Score:** as §9.
7. **Remediation:** CLI shows top-3 id/summary/severity (no fix commands); web `Recommendations`/`Vulnerabilities` are static hardcoded data.

**Not implemented:** transitive depth beyond 2, version-range matching for "affects", fix-version resolution, ecosystem other than npm, malicious/typosquat detection in backend, reachability analysis, license checks (the Desktop policy *claims* a license rule but is hardcoded PASSED), OSV `affected`/ranges logic.

---

## 11. AI / RAG Architecture

- **Embedding:** `sentence-transformers` `all-MiniLM-L6-v2` (384-d), encoded at import in `rag_pipeline.py`.
- **Vector store:** in-memory `faiss.IndexFlatL2` over documents from `os3_context.json` (5 docs) + `vulnerabilities.json` (8 docs) = 13 docs. **No persistence/incremental build.**
- **Retrieval:** cosine/L2 top-k=4 via `index.search`.
- **LLM:** Ollama `http://127.0.0.1:11434/api/generate`, model `llama3:8b`, blocking or streaming (`stream:true`, NDJSON).
- **Prompt:** system-ish instruction + retrieved context + user question; asks for concise structured answer incl. risk/CVE/fix.
- **Integration:** only `/api/copilot/ask` and `/ask-stream`. Not wired into scan results (copilot doesn't receive the scan context; it only queries the static KB).
- **Limitations:** static knowledge base (not live OSV), 13 docs, model download at startup, no conversation memory (stateless), errors returned as text/200 in stream. `vulnerabilities.json` is a small inaccurate seed and is **not** the source of truth for scan findings.

---

## 12. Frontend Analysis

- **Routing:** `App.tsx` → React Router 6 `BrowserRouter` + `AnimatePresence mode="wait"` keyed by pathname. Routes listed in §6. `Explore/Compare/Intelligence` are **not** routed (dead).
- **Layout:** `Navigation` fixed header (no persistent sidebar; `ui/sidebar.tsx` exists but is unused by routes). Pages manage their own spacing (`pt-24` to clear header).
- **State:** local `useState`/`useLocation` state; no global store; TanStack Query provider present but unused. `Scan`→`Dashboard` passes results via router `state`; `Dashboard`→`Graph` passes `{graph, attackPaths}`.
- **Data fetching:** `src/services/api.ts::scanPackage` (fetch, hardcoded `127.0.0.1:8000`); AICopilot streams to `localhost:8000/api/copilot/ask-stream`; DependencyGraph fetches `/api/expand-node`; Scoreboard subscribes to Firestore `scores`.
- **Visualizations:** Dashboard circular SVG gauge + Recharts bar; DependencyGraph hand-rolled SVG (grid layout, attack highlighting, click-to-expand); `reactflow` installed but unused.
- **Styling/theme:** Tailwind + custom CSS variables in `src/index.css` (neon green primary, red/yellow/cyan accents, score colors, `--cyber-grid`), `tailwind.config.ts` extends colors/animations. Dark "cyber/terminal" aesthetic; Framer Motion for entrances/hover; animated bg video `src/assets/cyber-bg-video.mp4` (20 MB) on most pages.
- **Components:** shadcn/Radix primitives in `components/ui` (~44), shared `ScoreBar`/`ScoreDisplay`, `Scoreboard` (Firestore), `PageTransition`, `Navigation`. `Scoreboard` shows Firestore scores (legacy; unrelated to current scan results).
- **Responsive:** mostly responsive via Tailwind grid/sm/md/lg; SVG graph is fixed-width (1000px) in an `overflow-x-auto` container (scrolls on small screens). `use-mobile` hook supports sidebar (unused).
- **Static/demo pages:** `Vulnerabilities`, `Recommendations`, `Desktop` (mostly seeded data) do not reflect live scan for those views.

---

## 13. Backend Analysis

- **Entry:** `backend/main.py` — FastAPI, CORS (origins 8080/127.0.0.1:8080, credentials/methods/headers `*`), includes `scan` and `copilot` routers under `/api`, `/` health.
- **Routers:** `api/scan.py` (`/api/scan-package` POST, `/api/expand-node` GET), `api/copilot.py` (`/api/copilot/ask` POST, `/api/copilot/ask-stream` POST, `/api/copilot/health` GET).
- **Services:** npm_service, osv_service, dependency_analyzer, attack_path_detector, rag_pipeline, ollama_client (see §6).
- **Schemas:** Pydantic `PackageRequest`, `QuestionRequest`, `AnswerResponse`.
- **Models:** none (no DB models in the active path; Firestore used only by legacy `score_cli.py` and client `Scoreboard`).
- **DB operations:** none in scan path; Firestore read (client) / write (legacy script).
- **External integrations:** npm registry, OSV, Ollama, (Firestore legacy).
- **Middleware:** CORS only. No auth, no rate limiting, no request logging middleware (print statements used).
- **Exception handling:** scan endpoint has no global try/except (a dependency/OSV failure can raise or return partial); copilot catches and returns error text; streaming errors yield text.
- **Config:** constants (`OSV_API_URL`, `NPM_REGISTRY`, `OLLAMA_URL`, `MODEL`, CORS origins) hardcoded; no env/config file.
- **Background processing:** none (synchronous requests; RAG model loaded at import).

### API reference table (actual)

| Endpoint | Method | Purpose | Input | Output | Implementation File |
|---|---|---|---|---|---|
| `/api/scan-package` | POST | Scan npm package, score, attack paths | `{package_name}` | `{package, security_score, status, dependencies_found, dependencies[], vulnerabilities, severity{}, vulnerability_details[], attack_paths[][], graph{nodes,edges}}` | `backend/api/scan.py` |
| `/api/expand-node` | GET | Get direct deps of a node | `?package=<name>` | `{nodes[{id,type}], edges[{source,target}]}` | `backend/api/scan.py` |
| `/api/copilot/ask` | POST | RAG + Ollama non-stream answer | `{question}` | `{answer, context_used[]}` | `backend/api/copilot.py` |
| `/api/copilot/ask-stream` | POST | RAG + Ollama streamed answer | `{question}` | `text/plain` token stream | `backend/api/copilot.py` |
| `/api/copilot/health` | GET | Copilot health/model | — | `{status, model, rag}` | `backend/api/copilot.py` |
| `/` | GET | Service banner | — | `{message}` | `backend/main.py` |
| (CLI, no HTTP) | — | `os3 scan/graph/check-install` | package/args | Rich output / report file | `os3-cli/os3/cli.py` |

**Trace example (frontend → backend → back):** `Scan.tsx::startScan` → `api.ts::scanPackage` → `POST /api/scan-package` → `api/scan.py::scan_package` → services → JSON → `Scan` setState → `navigate('/dashboard',{state})` → `Dashboard` renders. (Verified: endpoint responds; but score/severity are buggy for some inputs.)

---

## 14. CLI Architecture

- **Framework:** Typer (`app = typer.Typer()`), commands registered with `@app.command()`. Entry point `os3 = os3.cli:app` (`pyproject.toml`/`setup.py`).
- **Commands:** `scan <package> [--report <file>]`, `graph <package>`, `check-install <package>`, `check-python-installed`.
- **Execution flow:** `cli.py` → trust eval → `load_scan_result` → `run_package_scan` (`os3/scan.py`) → engine (`os3/engine/osv.py`) → scoring → Rich rendering → optional report.
- **Package install checks:** `evaluate_package` (downloads/version heuristics) plus `is_suspicious_package` (name in test/example/demo/fake, length<2) and a low-dependency warning.
- **Dependency graph generation:** bounded DFS tree (depth 2) → package list; `graph` command renders Rich Tree (first 15). No graph file export.
- **Scan functionality:** full OSV-based scan, dedupe, severity counts, attack paths, score, report export (JSON/text).
- **Packaging:** setuptools via `pyproject.toml` and `setup.py` (duplicate); includes `os3/backend/**` via `package_data` (embedding dead backend).
- **Verified:** `os3 scan lodash` runs and produces a coherent report (~2s, live data).

---

## 15. Database and External Integrations

- **Firebase/Firestore:** client `src/lib/firebase.ts` (hard-coded web config, project `os3org-6c6ed`); `Scoreboard.tsx` live-reads `scores` ordered by `security_score desc`; legacy `backend/score_cli.py` writes to `scores` (needs `serviceAccountKey.json`, not in requirements, not present). **No security rules, indexes, or integration with scan results** — the board is not populated by scans.
- **Other databases:** none. FAISS index is in-memory/ephemeral.
- **External APIs:** npm registry, npm downloads (CLI), OSV, Ollama (local), HuggingFace Hub (model download), NVD (link only in UI).
- **Environment config:** none (no `.env`, no env loading). Secrets/credentials: Firebase web config is in source (not a secret per se); `serviceAccountKey.json` is gitignored and absent. `report.json/txt` are static samples.

---

## 16. Git Development History

- **Current branch:** `feature/os3-security-analysis`
- **HEAD:** `368df7b` — "Merge pull request #17 from KR0079384/features/cli-reference"
- **Recent history (newest→oldest):**
  - `368df7b` Merge PR #17 (cli-reference)
  - `ed96139` Revert "feat: bug fixes in @CLIReference.tsx"
  - `170234c` feat: bug fixes in @CLIReference.tsx
  - `03b2046` Just minor bug fixes
  - `003762b` Merge PR #14 (test/navigation)
  - `8b0f61c` Fix navigation metadata for backend services example file
  - `900bbdb` Merge branch main into test/navigation
  - `03ddca1` Merge PR #16 (important/documentation)
  - `8d87b81` feat: personal dashboard section for developers
  - `530e715` Merge PR #15 (implement/backend)
  - `f0f760c` feat: correct save from services.md
  - `3d1d9f7` feat: updated backend.md and validate_wiki.py
  - `7990f01` updated services.md
  - `98c847a` Example Test in the implement branch
  - `def3d23` fix: remove stale backend navigation metadata entry
  - `d0f798c` test: Dummy testing
  - `e1c3a19` feat: Updated the agents.md file and the CI File
  - `2098ac3` Merge PR #13 (implement/backend)
  - `ffcc9f1` creation: created an AGENTS.md file for instructions the agent or the llm
  - (`a75fc6b` Merge PR #12 … older)
- **Working tree:** 15 modified (uncommitted) files: `backend/services/ollama_client.py` (trailing newline/space only), `package.json` (firebase `^12.12.1`→`^12.19.0`), `package-lock.json`, `tailwind.config.ts`, and frontend pages/components (`Navigation.tsx`, `Scoreboard.tsx`, `index.css`, `CLIReference.tsx`, `Dashboard.tsx`, `DependencyGraph.tsx`, `Desktop.tsx`, `Landing.tsx`, `Recommendations.tsx`, `Scan.tsx`, `Vulnerabilities.tsx`). No untracked source files (only ignored `dist/`). No commits made by this analysis.
- **Milestones observed:** AGENTS.md + CI wiki validation; backend implementation + docs; "personal dashboard section for developers" (Desktop.tsx); CLI reference page (with a reverted commit then re-applied); ongoing navigation metadata fixes.
- **Caution:** commit messages ("bug fixes", "example test") do not guarantee correctness; runtime verification above is authoritative and found the backend severity/startup defects.

---

## 17. Current Implementation Status

| Module | Status | Files | Notes / remaining |
|---|---|---|---|
| CLI scan/graph/check-install | **Fully implemented & verified** | `os3/cli.py`, `os3/scan.py`, `os3/engine/osv.py` | Fix Rich-tag leak in reports; dedupe/correct severity is good |
| CLI packaging | Implemented (duplicate metadata) | `pyproject.toml`, `setup.py` | Consolidate; `os3/backend/**` embedded but unused |
| Backend scan API | Implemented but **buggy** | `backend/api/scan.py`, services | Fix severity classifier; return real graph/expansion; CORS/port alignment |
| Backend copilot (RAG+Ollama) | Implemented (works with UTF-8) | `backend/api/copilot.py`, `rag_pipeline.py`, `ollama_client.py` | UTF-8 startup fix; persist KB; wire scan context |
| Frontend scan→dashboard flow | Implemented | `Scan.tsx`, `Dashboard.tsx`, `services/api.ts` | Decorative progress; duplicate scoring; CORS |
| Dependency graph page | Implemented (limited) | `pages/DependencyGraph.tsx` | Root-only initial graph; shallow expand; SVG not ReactFlow |
| Vulnerabilities / Recommendations pages | Static demo data | `pages/Vulnerabilities.tsx`, `Recommendations.tsx` | Wire to scan results |
| Desktop workspace | Mostly seeded demo + partial live | `pages/Desktop.tsx` | Replace hardcoded findings with real scan mapping |
| AI Copilot page | Implemented | `pages/AICopilot.tsx` | Needs backend running + Ollama model |
| CLI reference page | Implemented docs | `pages/CLIReference.tsx` | Accurate to CLI |
| Firestore scoreboard | Legacy/partial | `components/Scoreboard.tsx`, `score_cli.py` | Not integrated; needs write path + rules |
| Explore/Compare/Intelligence | **Dead (cricket)** | those files + `data/players.ts` | Remove or repurpose; no routes |
| ScoreBar/ScoreDisplay | Utility | `components/ScoreBar.tsx` | Used by dead pages; verify usage |
| Wiki/CI validation | Implemented | `scripts/validate_wiki.py`, workflow | Runs in CI |

---

## 18. (Merged into status above — see §17)

---

## 19. Code Quality, Errors and Technical Debt (verified findings)

Severity: Critical / High / Medium / Low.

1. **[High] Backend severity misclassification & double counting** — `backend/services/osv_service.py::classify_severity`
   - Uses substring heuristics (`C:H/I:H/A:H`) instead of numeric CVSS; counts each `severity[]` entry not each vuln; skips empty severity; treats CVSS4 vectors poorly.
   - Evidence: `/api/scan-package lodash` → severity `4/3/3/1` (should be ~`1/4/5/0`) → score 0/Critical; CLI gives 78/Moderate.
   - Why: wrong scores/risk decisions in web UI.
   - Fix: port CLI logic (numeric thresholds, max bucket, dedupe, prefer `database_specific.severity`) into `osv_service`; count per vuln.
2. **[Critical] Backend fails to start on Windows without UTF-8** — `backend/services/rag_pipeline.py` (`print` with ✅ emoji)
   - `UnicodeEncodeError` under cp1252 → uvicorn exits on import. Evidence: starting `uvicorn main:app` crashes.
   - Fix: avoid emoji in prints / use `logging` with UTF-8, or document `set PYTHONUTF8=1`.
3. **[High] CORS/port mismatch** — `backend/main.py` allows only `:8080`/`127.0.0.1:8080`, while frontend calls `127.0.0.1:8000` and dev server may be 5173 (vite config says 8080).
   - Risk: browser CORS blocks scans/copilot in some setups.
   - Fix: align ports/origins; allow the actual dev origin and `127.0.0.1:8000` as needed; use env config.
4. **[High] `risk_level()` returns Rich markup** — `os3/cli.py::risk_level` returns `"[green]SECURE[/green]"` etc.
   - Leaks into JSON (`risk_level` field) and text reports. Evidence: `report.json` has `"[red]CRITICAL RISK[/red]"`.
   - Fix: return plain strings; apply Rich styling only at render time.
5. **[Medium] `calculate_security_score` can produce misleading 0 / no cap** — `backend/api/scan.py`
   - Uncapped vuln penalty floors at 0; small dep counts inflate relative penalty. Combine with #1.
   - Fix: cap/weight consistently with CLI; return breakdown.
6. **[Medium] `GET /api/scan-package` graph is root-only** — `backend/api/scan.py` builds `graph={nodes:[root],edges:[]}`; `tree_to_graph` exists but unused.
   - Why: graph page starts empty and relies on per-click expansion (shallow).
   - Fix: return full `tree_to_graph(tree)`; or implement recursive expansion.
7. **[Medium] `expand-node` returns only direct deps** — `backend/api/scan.py` (one level) and frontend merges by id/source/target. Depth-limited graph.
   - Fix: support depth param / return subtree.
8. **[Medium] Dead/unrelated cricket pages** — `src/pages/Explore.tsx`, `Compare.tsx`, `Intelligence.tsx`, `src/data/players.ts`.
   - Not routed; add bundle/complexity and confuse maintainers.
   - Fix: remove or clearly separate into another project.
9. **[Medium] Duplicate/missing backend in CLI** — `os3-cli/os3/backend/**` copies (and `attack_path_test.py` with a divergent local `find_attack_paths`); not used by CLI.
   - Fix: remove embedded backend from CLI package; share code via a package or duplicate deliberately.
10. **[Low] `score_cli.py` broken/legacy** — needs `firebase-admin` (not in requirements) and `serviceAccountKey.json` (absent); unused.
    - Fix: remove or add deps + secret handling; integrate into a real write path.
11. **[Low] `firebase.ts` hard-coded config** — web config in source. (Web config is not a secret, but no security rules evidenced; lock down Firestore rules.)
12. **[Low] `report.json`/`report.txt` stale & buggy** — score 0, Rich tags, likely old classifier output.
    - Fix: regenerate or remove.
13. **[Low] `src/components/DependencyGraph.tsx` duplicate/unused** vs page version.
14. **[Low] Toast hook duplicate** — `src/hooks/use-toast.ts` vs `src/components/ui/use-toast.ts`.
15. **[Low] Lockfile/tooling drift** — `bun.lock`/`bun.lockb` present but npm/vite used; `package-lock.json` modified uncommitted.
16. **[Low] ESLint errors** — `command.tsx`, `textarea.tsx` (`no-empty-object-type`); `Dashboard.tsx`, `Desktop.tsx`, `Scan.tsx` (`no-explicit-any`); `tailwind.config.ts` (`no-require-imports`). 9 errors/7 warnings. Build still passes (tsconfig lax; `vite build` not run here).
17. **[Low] Unused dependencies** — `reactflow`, TanStack Query (provider only), react-hook-form/zod, several Radix packages, `cmdk`, `vaul`, etc.
18. **[Low] Unpinned Python deps** — sentence-transformers/faiss-cpu/numpy unpinned (non-reproducible); `firebase-admin` missing from requirements.
19. **[Low] Duplicate packaging (pyproject + setup.py)** for CLI; version `0.2.0` in both.
20. **[Low] No tests that assert** — `test_*.py` are print-based smoke scripts; no pytest; no CI test job (only wiki validation). `attack_path_test.py` has divergent logic.

**Not claimed:** I did not run `npm run build` or `vite build`; I ran `tsc --noEmit` (passes) and `eslint` (9 errors/7 warnings). Backend was exercised live with `PYTHONUTF8=1` and without (crash reproduced).

---

## 20. Known Issues and Technical Debt (summary)

- Backend severity correctness (C1) and startup encoding (C2) are the top functional defects.
- Score logic differs between backend and CLI and is duplicated in the Dashboard — pick one canonical implementation and share it.
- Graph is root-only/shallow; consider returning the full tree and supporting depth.
- Static/demo pages (Vulnerabilities, Recommendations, Desktop findings) are not wired to scan output.
- Firestore is legacy/disconnected; either integrate (write on scan, rules, indexes) or remove.
- Dead cricket code and duplicated embedded backend/packages add noise.
- No real test suite; add pytest for scoring/severity/path logic and a CI build/lint/test job.

---

## 21. Future Development Roadmap (realistic, incremental)

1. **Stabilize backend (P0):** fix `osv_service` severity (port CLI logic, per-vuln counting, numeric CVSS, prefer db severity) and the UTF-8 startup print; align CORS/ports; add unified error handling. Files: `backend/services/osv_service.py`, `backend/services/rag_pipeline.py`, `backend/main.py`, `backend/api/scan.py`.
2. **Single canonical scoring:** implement scoring in one shared module (or CLI-used library), used by backend, Dashboard, and CLI; include a visible breakdown and consistent caps/clamps. Files: new `backend/services/scoring.py`, update `api/scan.py`, `Dashboard.tsx`, `os3/cli.py`.
3. **Fix reports:** `risk_level` plain strings; regenerate/remove `report.*`; add tests for report serialization. Files: `os3/cli.py`, `report.json/txt`.
4. **Graph completeness:** return full tree graph (`tree_to_graph`) and/or depth param; improve `expand-node`; optionally adopt ReactFlow (currently a dependency) for interactivity. Files: `backend/api/scan.py`, `pages/DependencyGraph.tsx`.
5. **Wire static pages to data:** `Vulnerabilities`, `Recommendations`, `Desktop` findings from scan response; remove/hardcode-free. Files: `pages/*.tsx`, `services/api.ts` (extend types).
6. **Firestore integration (optional):** write scan results to `scores` (or a new collection) server-side; add security rules; or remove Scoreboard/score_cli. Files: `Scoreboard.tsx`, `score_cli.py`, `lib/firebase.ts`.
7. **AI/RAG reliability:** make RAG lazy/robust (no import-time model load, cached index, graceful fallback if Ollama/model missing), persist KB, pass scan context into copilot. Files: `rag_pipeline.py`, `copilot.py`.
8. **Dead code removal:** delete/repurpose `Explore/Compare/Intelligence` + `players.ts`; remove unused embedded backend and duplicate toast/components; prune unused deps.
9. **Quality gate:** add `pytest` tests (severity bucketing, scoring, attack paths, dedupe) and a CI job running tsc, eslint (with rules), pytest, and `vite build`; fix the 9 lint errors. Files: `scripts/`, `.github/workflows`, configs.
10. **Security/robustness:** env-based config, request validation limits, timeouts/retries for OSV/npm, rate limiting, dependency pinning, remove hardcoded secrets; add Firestore rules if used.
11. **Feature extensions (only after P0):** multi-ecosystem (PyPI/Cargo/Go) via a shared analyzer interface; SBOM (CycloneDX/SPDX); CI gate/GitHub Action; fix-version resolution and remediation commands; deeper transitive depth; reachability/EPSS/KEV.

Dependency/risk notes: items 1–4 are low-risk, high-value and localized. Refactoring scoring risks UI/CLI divergence — migrate with tests. Replacing the graph lib or wiring Firestore touches more surfaces; do incrementally.

---

## 22. Important Files to Understand Before Making Changes

1. `backend/api/scan.py` — the scan orchestration + scoring + (buggy) graph/expansion.
2. `backend/services/osv_service.py` — severity classifier (root cause of wrong scores).
3. `os3/cli.py` + `os3/scan.py` + `os3/engine/osv.py` — the working CLI reference implementation.
4. `backend/services/rag_pipeline.py` + `backend/api/copilot.py` + `ollama_client.py` — AI path and the UTF-8 startup trap.
5. `src/services/api.ts` — the frontend/backend contract (types + `scanPackage`).
6. `src/pages/Scan.tsx` / `Dashboard.tsx` / `DependencyGraph.tsx` — UI flow and duplicate scoring.
7. `src/App.tsx` — routes (what is/isn't wired).
8. `backend/main.py` — CORS/ports/router registration.
9. `backend/services/dependency_analyzer.py` + `attack_path_detector.py` — tree/attack-path semantics (depth 2, ≥2 vuln rule).
10. `scripts/validate_wiki.py` + `.github/workflows/validate_navigation.yml` — CI expectations.

---

## 23. Overall Technical Assessment

OS3 is an early-stage but genuinely working **CLI-first** supply-chain security tool with a credible local scanner (npm metadata + OSV + attack-path heuristics + a ratio-based score) and an ambitious but unfinished **web/AI** layer. Strengths: the CLI is coherent and verified against live data; the architecture (React frontend ↔ FastAPI ↔ OSV/npm/Ollama/FAISS) is clear; the attack-path and bounded-tree ideas are sound; the repo has documentation/navigation discipline (`primary.md`, per-dir wikis, CI validation).

Main weaknesses: (a) the **backend severity classifier is incorrect**, producing misleading scores (e.g. lodash 0 vs CLI 78) and double counting; (b) **startup fragility** on Windows (emoji/encoding) and a **CORS/port mismatch**; (c) **scoring logic is split and inconsistent** across backend, CLI, and Dashboard; (d) the **graph is root-only/shallow**; (e) several screens are **static demo data** or **dead cricket code**; (f) Firestore is **legacy/disconnected**; (g) **no real test suite**, lint errors, duplicate packages, and unpinned deps; (h) the backend RAG loads a model at import and depends on Ollama/HF at runtime.

Before the next development task, understand: the exact scan/score/attack-path semantics (§9–§10), the frontend↔backend contract (`api.ts` ↔ `api/scan.py`), why the CLI works while the backend mis-scores, and the runtime caveats (UTF-8, CORS/ports, Ollama/model). Prioritize fixing the backend severity/startup and unifying scoring, then wiring data to static pages, before adding features.

---

## Appendix A — Verification Evidence (commands run, read-only)

- `python -m py_compile` on all backend/CLI Python and `scripts/validate_wiki.py` → OK.
- `npx tsc -p tsconfig.app.json --noEmit` → passes (no output).
- `npx eslint .` → 9 errors, 7 warnings (list in §19).
- `python -m os3.cli scan lodash` → runs, score 78/MODERATE, live OSV data (~2s).
- `os3.engine.osv` bucketing unit checks → numeric/vector/db_specific mapping correct.
- Backend `uvicorn` (system python) → crash on import (`sentence_transformers` missing; also emoji/cp1252). With `PYTHONUTF8=1` and venv → starts; `/api/copilot/health` OK; `/api/expand-node?package=express` → 28/28; `/api/scan-package lodash` → score 0, deps 0, severity 4/3/3/1 (bug confirmed).
- `git status`/`git log`/`git diff --stat` read-only.

## Appendix B — Files Not Read / Deliberately Exempt

- `node_modules/`, `backend/venv/`, `dist/`, `.firebase/`, `os3_security.egg-info/` — dependencies/build artifacts (excluded per rules).
- `src/components/ui/*` individual primitive bodies — read as a set (shadcn/Radix wrappers); only lint-relevant files noted.
- Binary assets (`cyber-bg-video.mp4`, logos, favicon, images) — not meaningfully source-analyzable.
- `os3-cli/os3/backend/test_*.py` and `attack_path_test.py` — read; the latter has a divergent local copy of `find_attack_paths` (dead).
- Wiki `.md` index files — skimmed for navigation; not authoritative over source (per AGENTS.md).