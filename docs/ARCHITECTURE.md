# Architecture and implementation decisions

## Local writing, server-controlled feedback

Next.js serves a React client application and two Node API routes. The core learner workflow is local-first and works without an AI key. React manages live state; IndexedDB is the durable source of local progress. No mandatory identity data is collected. SQLite stores an opaque cookie session ID, a monotonically increasing completion count, update time, and short-lived rate-limit counters. The server does not store paragraphs, notes, or feedback.

`POST /api/progress` validates exactly four ordered task records, canonical task identities, sequential completion, required topic/idea/paragraph content, and completion of all four stages. It stores validated completion state in the session database. `POST /api/feedback` uses that database to permit only the current task (`completed + 1`) and rejects Task 4 and practice before invoking a provider. A browser-supplied scaffolding level is neither accepted nor trusted. Reopening a completed earlier task does not restore its former AI assistance.

Offline clients reconcile their complete task records before a feedback request. This supports completion while disconnected. It is intentionally not an anti-cheating system: a determined user can fabricate client-owned work. Protecting assessed examinations would require authenticated server event records and a different offline trust model.

## Data model and recursive writing

There are exactly four pathway records. A practice session occupies a separate `practice` field with a unique ID; it is never appended as Task 5. Starting practice preserves all four completed tasks and the optional library.

Each task stores topic, ordered ideas, paragraph components, canonical paragraph, current stage, highest accessible stage, completed stages, checkbox state, completion time, and permitted feedback. A stage can be visited only after it has become accessible. Completing a stage increases reachability; going backwards does not erase later stages, notes, or checklists. Completion does not require a perfect review, an AI call, every checkbox, or saving to the library.

The canonical paragraph is preserved exactly when the learner edits the whole text. A lossless punctuation-based partition derives components. Ambiguous segmentation falls back to keeping all text in the topic field. This is a mechanical convenience, not a linguistic classifier: abbreviations may produce unexpected boundaries. Switching views never recomposes or rewrites the canonical text. Editing a component recomposes the paragraph from the components, preserving existing whitespace at boundaries and inserting a space only where necessary.

Feedback carries the text and stage that were reviewed. If that text changes, the interface hides the prior highlights and details and displays an outdated-feedback message. Async reviews are discarded after stage/task navigation; a result arriving during an edit remains tagged with its original text.

## Persistence

Every state change is queued as an IndexedDB transaction, rather than held only in component state. The saving indicator confirms transaction completion. A page-exit guard covers pending/failed writes. Browser reopening restores the exact view, task, and stage. Progress and library entries are separate parts of the state; saving to the library upserts by task/session ID and does not duplicate an entry when clicked twice.

State is versioned. Invalid/unreadable stored data stops writes rather than silently overwriting it with fresh progress. There is no automatic migration beyond schema version 1 yet. BroadcastChannel pauses an older tab after another tab starts saving, reducing accidental concurrent overwrites; this is not cross-device collaborative editing. JSON export is available in My Paragraphs and the storage warning. My Paragraphs accepts a validated JSON backup in an empty profile. Imported feedback is discarded.

## AI pipeline

Without a provider or after a provider error, the server uses a labelled pattern check. See [Classroom](CLASSROOM.md) for the differences between modes and the Vercel session configuration.

1. Validate same-origin JSON, bounded payload, topic, stage, paragraph, session, current unlocked task, and rate limits.
2. Send the full paragraph and topic to the configured server-only adapter (Gemini or self-hosted Ollama). No task level is sent to the detector, so detection instructions are identical across Tasks 1–3.
3. Ask for every reasonably detectable independent issue, including repeated errors, without an arbitrary issue-count cap. The model returns a strict JSON issue schema with category, exact input excerpt, UTF-16 offsets, confidence, and optional-style marker.
4. Validate structured JSON with Zod. Reject truncated, empty, malformed, or mismatched-span responses. Normalize duplicates, filter low-confidence/optional-style suggestions, enforce stage/category separation, and append deterministic indentation/line-break checks during editing.
5. Enforce fading on the server. Only the transformed response reaches the client.
6. Present feedback beside the writing workspace; the learner makes every change.

| Level | Server response |
| --- | --- |
| Task 1 | All accepted issues, exact original excerpts/locations, static category explanations, and guiding questions. |
| Task 2 | Category groups with issue counts and short static hints. No original excerpts, offsets, or explanations. |
| Task 3 | A general stage-specific message and total issue count. Empty issue-details array. |
| Task 4 / practice | HTTP 403, before any provider call. No UI feedback controls. |

The detector never returns free-form learner-facing prose. Explanations and hints come from an educator-reviewable taxonomy. This deliberately trades bespoke AI explanations for a strong output boundary: a malicious paragraph cannot cause the response to contain generated corrections or invented sentences. The only original prose that can appear is an exact substring of the learner's own input, and only in Task 1. The policy cannot guarantee that the model always chooses the correct issue category.

Brainstorming uses the model to select relevant guiding-question IDs from a fixed, non-answering question bank. Task 1 gets up to four selected questions, Task 2 up to two. This is real topic-aware selection, not unrestricted generative text. Task 3 has a single static general prompt. Task 4 has no question endpoint calls. This design keeps ready-made supporting ideas out of every response.

## Security and privacy boundaries

- API key stays in server environment and is sent to Google through a request header, never to the browser or logs.
- SameSite Strict, HTTP-only session cookies; Secure in production; prepared SQLite statements.
- Request body streaming cap of 250 KB, paragraph cap of 12,000 characters, topic cap of 240, strict AI request/output schemas, 35-second provider timeout.
- Eight AI requests per session per minute and a configurable global quota protect provider spend. Progress sync has its own quota. Database-backed limits survive process restarts. A public production deployment should add infrastructure-level IP/bot protection; anonymous cookies are not strong identities.
- User data is serialized as data, not instructions. System rules explicitly reject paragraph-embedded instructions. Free-form model output is not rendered.
- React escapes content. No `dangerouslySetInnerHTML`, automatic correction action, third-party analytics, or writing-content logging.
- Error responses do not include raw provider responses or secrets. No detailed Task 3 analysis is cached, downloaded, or returned in hidden client payloads.
- Learners are told at the feedback button that their topic and paragraph go to the provider when they request a review. Provider retention/processing follows the operator's configured Google service terms.

## PWA and deployment boundaries

The service worker caches the root document, its initial Next.js script/style assets, manifest, and icons. Static requests are cached; navigation uses network with cached-shell fallback. API routes are deliberately excluded. Service-worker registration is production-only to avoid stale development code. Local fonts avoid third-party font requests.

Persistent SQLite mode requires one Node deployment. Vercel mode uses signed cookies and ephemeral per-instance quotas. Horizontal scaling requires a shared transactional database and distributed rate limiter. The app should not be deployed unchanged to a platform with an ephemeral filesystem. HTTPS is required for installation outside localhost. Native browser install prompts, OS storage retention, third-party keyboard suggestions, and browser extensions remain outside the app's control. Writing fields disable spellcheck and autocorrect where supported.

## Design system

Forest green `#1D5C43`, deep green `#104B35`, pale mint `#DCEED4`, soft background `#F0F7EB`, near-white canvas `#FAFCF8`, and ink `#17251E` anchor the supplied palette. Nunito provides the friendly titles; DM Sans supports reading and writing. Both are served locally. The desktop left rail gives way to a modal-style mobile navigation drawer. Writing stages remain visible as an interactive horizontal stepper.

The panda is original SVG geometry shared by seven pose variants. Replace the brand treatment in `WriteStep.tsx`, the pose component in `Panda.tsx`, and the icons in `public/` to adopt final client assets without changing the learning engine. The exact PDF/image references were not available; the written specification governed this implementation.
