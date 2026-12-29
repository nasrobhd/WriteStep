# Deployment

## Production requirements

- Node 22.13+ with built-in SQLite; Node 24 LTS is a suitable baseline.
- One running application instance and a writable persistent volume.
- HTTPS at the public origin for secure cookies, installation, and service workers.
- Outbound HTTPS to `generativelanguage.googleapis.com` if AI is enabled.
- A reverse proxy timeout longer than the 35-second model timeout.

## Build and run

```sh
npm ci
npm run build
npm start
```

Set `WRITESTEP_DATA_DIR` if using server sessions. Leave Gemini credentials unset for the school deployment. Set `PORT` if your host requires a different listening port. Serve the application at the root of its domain; base-path hosting is not configured.

For Docker:

```sh
docker build -t writestep .
docker run -p 3000:3000 --env-file .env.local -e WRITESTEP_DATA_DIR=/app/data -v writestep-data:/app/data writestep
```

Do not put API keys directly into a Docker build argument or image layer. Use runtime secrets/environment configuration.

## Persistent state and scale

Mount the SQLite directory onto durable storage. It contains anonymous server progression and rate limits, not learner paragraphs. Back it up using SQLite's backup tooling or while the service is stopped, including WAL consistency. The browser's IndexedDB remains the writing store.

Do not deploy unchanged on ephemeral/serverless storage or multiple independent replicas. Replace SQLite sessions and quota counters with a shared transactional store first. Set an infrastructure-level request limit and AI provider billing quota before opening a public deployment. Monitor aggregate HTTP error rates without logging paragraph content.

## Release checks

1. Run type checking, unit tests, a production build, and browser tests.
2. Configure a real provider key and model, then execute the live review checklist in `TESTING.md` before claiming model-quality validation.
3. Confirm a new browser can write, refresh, and complete a task without registration.
4. Confirm Task 4 and practice make no feedback requests.
5. Confirm the production service worker installs and the shell reloads offline.
6. Check native install behavior on your supported desktop/mobile browsers.
7. Verify the persistent disk, secret environment, HTTPS, and provider quota.

No deployment to an external host has been performed as part of this local implementation.

## Vercel deployment

Use Next.js with Node 24. Set WRITESTEP_SESSION_SECRET to a server-only random secret (32 bytes or more) for each deployment environment. This enables signed HTTP-only progress cookies across instances instead of persistent SQLite sessions. IndexedDB remains the source of the learner's text. SQLite in /tmp holds only per-instance counters on Vercel. These limits reset on cold starts and cannot enforce shared quotas. Vercel uses on-device feedback regardless of server keys. The npm prebuild step generates the worker from pinned dependencies. When changing the model, version its public filename, client URL and service worker cache together.
