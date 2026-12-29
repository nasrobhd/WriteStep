# WriteStep

[Classroom pilot guide](docs/CLASSROOM.md) · [Local 60-session rehearsal](scripts/classroom.mjs)

A functional, local-first educational writing application. Learners complete exactly four tasks, each with brainstorming, drafting, revising, and editing. AI support fades across Tasks 1–3; Task 4 and subsequent independent practice have no AI assistance.

## Run locally

Use Node.js **22.13 or newer** (Node 24 LTS recommended) and npm. SQLite uses Node's built-in `node:sqlite` module.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

On PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`. Open http://localhost:3000. No account or credentials are needed for the core writing workflow.

For the production app, including service-worker registration:

```sh
npm run build
npm start
```

## Classroom default

The Vercel app analyses English in a browser worker. It loads the model from the same site and sends no paragraphs, topics or progress to an AI endpoint. No key or school server is needed. The model uses winkNLP tags, quantized English word vectors and a limited set of teaching rules. It does not write or grade paragraphs. If the worker fails, a labelled basic check runs locally. See [pilot instructions](docs/CLASSROOM.md).

## Optional server configuration for separate deployments

Set the following **server-only** environment variables in `.env.local` or your host's secret configuration:

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini API credential. Never use a `NEXT_PUBLIC_` prefix. |
| `GEMINI_MODEL` | An available model supporting the `generateContent` API and structured JSON output; the example uses `gemini-2.5-flash`. Confirm availability for your account. |
| `WRITESTEP_DATA_DIR` | Writable persistent directory for the anonymous progression/rate-limit SQLite database; defaults to `.data`. |
| `AI_GLOBAL_REQUESTS_PER_MINUTE` | Per-instance AI quota guard; defaults to 120. Per-session quota is 8 requests/minute. |

AI feedback is a real server integration, not simulated output. The optional Gemini adapter requires explicit WRITESTEP_ENABLE_GEMINI=true on a separate self-hosted adult deployment. Do not enable it for this classroom. Self-hosted deployments can also use a loopback Ollama model. **Live AI quality and exhaustive detection have not been verified with real credentials.** Tests use explicitly labelled fixtures at the provider boundary, never a fake production fallback.

The adapter follows [Gemini structured output documentation](https://ai.google.dev/gemini-api/docs/structured-output). The rest of the application depends on an `AnalysisProvider` interface, so another provider can be integrated without changing the pedagogy. See [architecture](docs/ARCHITECTURE.md) for security and scaffolding details.

## What is implemented

- Welcome, four-task pathway, custom topics, editable/reorderable notes and supporting sentences.
- Component and whole-paragraph editing with a preserved canonical paragraph.
- Recursive stage navigation and separate revising/editing checklists using the supplied wording.
- IndexedDB autosave, reopening at the current stage, a discreet saving indicator, stale-feedback handling, and storage failure messages.
- Optional saved-paragraph library with reading, copying, confirmed deletion, and exportable progress backups.
- Sequential unlocking independent of saving a paragraph. Final completion, Finish, and unlimited independent practice.
- Server-side progress validation, structured AI analysis, category-based non-corrective feedback, fading policies, deterministic formatting checks, rate limiting, and timeouts.
- Original vector panda in seven poses, replaceable brand assets, responsive green design, local fonts, keyboard focus, and accessible native checkboxes/dialogs.
- PWA manifest, regular and maskable icons, offline app-shell caching. The public model is cached. Student texts are never added to the service worker cache.
- Clearly labelled Teacher Dashboard and Revision History **demonstrations only**.

## Project structure

```text
src/app/                  Next.js pages, styles, and API routes
src/components/           Learner interface and original panda illustrations
src/lib/model.ts          Task progression and paragraph synchronization
src/lib/checklists.ts     Exact revising and editing checklist text
src/lib/storage.ts        Versioned IndexedDB persistence
src/lib/ai/               Provider adapter, schemas, taxonomy, fading policies
src/lib/server/           Anonymous session database and request safeguards
public/                   PWA manifest, service worker, replaceable icons
tests/                    Unit/policy/provider and browser integration tests
docs/                     Architecture, pedagogy, testing, and deployment notes
```

## Tests

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser tests run against a production server, starting one if necessary. Run them with **no live AI credentials**: the default browser test expects the on-device check. Test sessions create only anonymous progression records in the configured database. See [testing](docs/TESTING.md).

## Install and use offline

Visit the production app over HTTPS (localhost is also supported). Use the in-app Install WriteStep button when the browser offers installation, or the browser's Install/Add to Home Screen command. On iOS, use Safari's Share menu. Visit once online and let the service worker finish caching before going offline. Writing, checklists, completion, and the library run locally; device checks also work offline after the model has been cached.

## Deployment and limitations

Deploy to a **single Node service with persistent disk**, not an ephemeral serverless instance. [Deployment instructions](docs/DEPLOYMENT.md) include Docker and environment setup.

The referenced PDF and two visual reference images were not included in the provided attachment. Implementation follows the supplied written specification, palette, and checklist wording. Exact visual matching to those missing references is pending.

Progress is specific to this browser/profile. Clearing site data, private browsing, storage eviction, or switching devices can remove or hide local work; export a backup before changing devices. There is no account synchronization. Backup export is JSON; import it in My Paragraphs on an empty browser profile. Server progression records contain only an anonymous ID and completion count, not a writing backup.

This is a learning tool, not a secure examination platform. Server validation rejects nonsequential/malformed progress and restricts feedback to the stored current task, but cannot prove that a human performed each step on a client-owned offline device. AI detection is probabilistic; there is no guarantee of perfect or exhaustive review. See the architecture document for additional boundaries.
