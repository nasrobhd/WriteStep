# Testing procedures

WriteStep includes automated unit/policy/provider tests and Playwright end-to-end browser tests.

## Automated unit and scaffolding tests

```sh
npm run typecheck
npm test
```

Vitest runs:

- `tests/pathway.test.ts` — topic validation, paragraph component/whole-paragraph synchronization, recursive stage navigation, sequential task unlocking, rejection of skipping locked tasks, optional paragraph saving, independent practice isolation, and server-side completion validation.
- `tests/scaffolding.test.ts` — server-side AI scaffolding policy enforcement using identical sample paragraphs across Tasks 1, 2, and 3, comprehensive multi-error detection, duplicate removal, deterministic formatting/indentation checks, stage separation (Revising vs. Editing), rejection of Task 4 / practice requests, prompt-injection resistance via static taxonomy mapping, and malformed provider response handling.

## End-to-end browser tests

Run against a production build with **no live AI credentials** so the default test confirms the on-device model and a separate test forces a rule-based fallback and verifies that learners can keep writing without losing work:

```sh
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright covers (`tests/e2e/learning.spec.ts`):

- Full four-task learning workflow (topic selection, brainstorming add/edit/reorder/delete, drafting components and whole-paragraph synchronization, revising and editing checklists).
- Recursive navigation from Editing back to Brainstorming and returning without losing content or checklist state.
- Automatic IndexedDB persistence across reload and browser restart.
- Optional saving to My Paragraphs, reading, cancellation and confirmation of deletion.
- Complete absence of `/api/feedback` requests during Task 4 and independent practice.
- Final completion screen wording (`Congratulations! You have completed the WriteStep learning pathway.`), `Practise Again`, and `Finish`.
- Offline shell reload and PWA manifest/icon availability.
- Mobile (390px), tablet (768px), and desktop (1440px) responsiveness with zero horizontal overflow, hidden closed mobile drawer, and labelled demonstration views (`Teacher Dashboard · Demo`, `Revision History · Demo`).

## Live AI validation checklist (when credentials are configured)

Live AI feedback has **not** been tested with real `GEMINI_API_KEY` credentials in this environment. Before claiming live model-quality validation, configure `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env.local` and verify:

1. Identical multi-error sample paragraphs submitted in Tasks 1, 2, and 3 show decreasing specificity while maintaining comprehensive issue counts.
2. Task 1 highlights exact problematic text with category, static explanation, and guiding question.
3. Task 2 shows category counts and short hints with no exact text excerpts or locations.
4. Task 3 shows only a general message and issue count with no categories, excerpts, or hints.
5. Task 4 and independent practice show no AI controls and make zero `/api/feedback` requests.
6. Prompt-injection text embedded inside a paragraph never causes generated corrections or rewritten sentences.
7. Revising feedback focuses on ideas/organization/coherence, while Editing feedback focuses on language accuracy and conventions.
8. Editing a paragraph marks prior feedback as outdated and hides stale highlights.
9. Simulated network/API errors preserve learner writing and allow task completion.
