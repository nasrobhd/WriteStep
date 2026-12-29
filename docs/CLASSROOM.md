# Running a WriteStep classroom trial

## Before the session

Give each learner a different browser profile. A shared profile shows the last learner’s work. Use an ordinary browser window, allow site storage, and open the site while online. Do not enter real names, addresses or sensitive information in writing tasks. WriteStep is for formative practice. The teacher and history demonstrations show sample data only.

Use a separate teacher profile to test the four tasks. Try navigating from Editing back to Brainstorming, then return to Editing. Check the saved status after refreshing. The final task and independent practice provide no automated feedback.

## Collecting work

Students can save a completed paragraph to My Paragraphs and download its text for voluntary submission through the school's usual channel. A progress backup includes private work from multiple tasks. Keep it private. To move devices, open My Paragraphs in an empty browser profile and import the JSON backup (up to 5 MB). Fresh reviews can be requested after import. No account or cloud backup is provided.

## Feedback options

The hosted app runs the English checker on the learner’s device. There are no AI accounts, keys, or inference quotas. Open it online once before class, then try Check My Paragraph using a fictional example. Allow time for the model download and first check. Look for “On-device language check” in the feedback. “Basic check · No AI” means only the fallback rules ran. Do not count these as model reviews in a study.

The model suggests questions about a possible topic shift, detects some simple subject–verb and article patterns and supplements the formatting and repetition checks. It can miss errors or flag relevant details, especially with rare words or indirect examples. It cannot judge meaning reliably. Teachers should verify feedback before drawing conclusions. Task 4 and independent practice have no automated review. Students should use a personal browser profile and avoid personal details even with local feedback. Anyone using the same browser profile can see saved drafts.

For a school-hosted model, install Ollama on the same machine as the Node server. Configure Ollama with OLLAMA_NO_CLOUD=1 and keep it bound to loopback. Choose a locally installed instruction model that supports structured JSON. Set OLLAMA_MODEL to its local name in the Node environment before building and serving. Leave Gemini credentials unset. Serve WriteStep via HTTPS inside the school network. The Vercel deployment cannot access the school machine's loopback address. The adapter uses an 18-second timeout. A failed or invalid model review falls back to the labelled basic check. Validate model quality with a teacher using anonymized examples before involving students.

Do not configure Gemini for this under-18 cohort. No remote fallback runs when the model cannot load.

## Rehearsal

Run npm test, npm run build and npm run test:e2e. The build generates and checks the browser worker. The offline test exercises it with the network disconnected. The privacy test checks for unexpected requests during writing. The older classroom.mjs script measures the optional server endpoints only. Test with school devices before the lesson and stagger the initial downloads if the classroom connection is limited.
