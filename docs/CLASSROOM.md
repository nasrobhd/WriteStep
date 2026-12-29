# Running a WriteStep classroom trial

## Before the session

Give each learner a different browser profile. A shared profile shows the last learner’s work. Use an ordinary browser window, allow site storage, and open the site while online. Do not enter real names, addresses or sensitive information in writing tasks. WriteStep is for formative practice. The teacher and history demonstrations show sample data only.

Use a separate teacher profile to test the four tasks. Try navigating from Editing back to Brainstorming, then return to Editing. Check the saved status after refreshing. The final task and independent practice provide no automated feedback.

## Collecting work

Students can save a completed paragraph to My Paragraphs and download its text for voluntary submission through the school's usual channel. A progress backup includes private work from multiple tasks. Keep it private. To move devices, open My Paragraphs in an empty browser profile and import the JSON backup (up to 5 MB). Fresh reviews can be requested after import. No account or cloud backup is provided.

## Feedback options

The default Basic check uses selected patterns only. Students send the active topic and text to the WriteStep server on request. The progress request contains placeholders for completed fields. The server does not store paragraphs in its progress database. No external AI model is called in basic mode. This mode is unsuitable for evaluating the accuracy or pedagogical effects of AI.

For a school-hosted model, install Ollama on the same machine as the Node server. Configure Ollama with OLLAMA_NO_CLOUD=1 and keep it bound to loopback. Choose a locally installed instruction model that supports structured JSON. Set OLLAMA_MODEL to its local name in the Node environment before building and serving. Leave Gemini credentials unset. Serve WriteStep via HTTPS inside the school network. The Vercel deployment cannot access the school machine's loopback address. The adapter uses an 18-second timeout. A failed or invalid model review falls back to the labelled basic check. Validate model quality with a teacher using anonymized examples before involving students.

For Gemini, check eligibility, student ages, consent, provider terms and data handling first. Configure both server variables and rebuild. Never add keys to the repository. Set provider-side limits before opening access. Per-instance counters on Vercel do not impose a shared quota. An anonymous session is not an authenticated student account.

## Rehearsal

Run npm test and npm run build, then node scripts/classroom.mjs. The script starts an isolated production server on loopback, disables providers and creates 60 independent sessions. Each submits progress, a revision check and an editing check. This measures the basic API only. Rehearse on the actual school network and model separately. For a first trial split the class into six groups of ten and stagger feedback requests. Allow students to continue writing if a check times out.
