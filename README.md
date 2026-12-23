# Text to Learn

[Connect Gemini, Atlas, Auth0, Render and Vercel](SETUP.md) · Run `npm run setup` for local credential entry and `npm run check:env` for a format check.

## Phase 3 learning tools

- Open **Ask tutor** and choose **GraphRAG**. The app uses hybrid retrieval to select up to two starting passages. It follows shared terms to other lessons or documents and ranks links by term rarity and heading matches. **Explore retrieval paths** shows candidate relationships. Source quotes show which passages support the answer.
- **Tutor team** adds three Gemini roles. A coach picks an approach, a writer supplies verbatim evidence and a reviewer evaluates support and relevance. Drafts stay hidden until checked. Failed checks return a source excerpt or a no-match response. The reviewer can make mistakes. This mode takes more time and model calls than standard tutoring.
- **Your learning path** estimates each lesson's mastery and the probability of a correct next answer. Bayesian knowledge tracing uses up to 240 recent assessment events, excluding same-item retries. The initial mastery, learning, guess and slip probabilities are 25%, 12%, 25% and 10%. These are fixed assumptions. The estimate breaks ties within existing review priorities.
- Open **AI evaluation dashboard** from the profile. Tutor traces show the eight latest requests in the selected scope, including cache hits, provider attempts, token counts, estimated cost and reviewer outcomes. The dashboard uses up to 5,000 recent events in 30 days. Reviewer acceptance excludes cached responses. Trace metadata omits prompts and answers.

Graph retrieval runs in the app by default. Optional server variables are `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` and `NEO4J_DATABASE`. The driver traverses a request-scoped subgraph of numeric IDs and weights in a transaction that rolls back. It requires write access. Connection failures fall back to the in-app graph.

## Interactive tools

Open **Learning studio** inside a course.

- **Viva** can read questions aloud and use browser speech recognition in English or Hindi. The browser may process speech remotely. Review the transcript before submitting. Typed answers remain available.
- **3D & video** uses a Gemini storyboard and a perspective canvas with four abstract models. Rotate by dragging, adjust the model, then record six seconds per scene in a visible tab. The downloaded video is captioned and silent. Preview and capture require Canvas and MediaRecorder.
- **Quiz arena** lets up to twelve authenticated learners join via game code. The host controls rounds. Only share codes with people who may see the quiz content. Scores are calculated on the server and do not change grades. Games expire after an hour or a restart and require a single backend instance.
- **Code** runs JavaScript locally. Python, Java and C++ require explicit consent to send source and standard input to Wandbox. Do not enter sensitive code. The app never executes these languages on Render.
- **Offline** stores a device copy of prepared lessons and quizzes. Open the offline library and install it from a compatible browser. Practice does not sync. Copies are available after logout to anyone using the browser and must be removed separately.
- **Certificate** issues a public, revocable verification URL after every lesson is marked complete and every lesson quiz answer is correct. The name is learner-supplied. A certificate is a completion record, not proof of identity or accreditation.
- **Portfolio** imports one public GitHub project per course. Export a standalone HTML portfolio containing the attached projects and personal reflections. No automatic publication.
- **Source uploads** can optionally send photos and up to five scanned PDF pages per file to Gemini for transcription. Review and edit the extracted text before creating a course.
- The Gemini tutor caches 256-dimensional document embeddings for 30 days in MongoDB Atlas. An index named ttl_semantic_v1 uses a filter scoped to owner, course, model and content. The deployment user needs permission to create a search index. The health endpoint reports atlasSearch readiness. Set ATLAS_SEARCH=false to use the in-process path. MiniLM remains local. If indexing is delayed, search falls back to cosine ranking.

## Phase 2 · Personal learning

Open **Learning twin** in the profile menu for a library view or from a course to set an exam date and replay history. These features run in the full Express app. The template demo keeps its original local quizzes.

- The digital twin tracks each lesson as a concept. Mastery includes quiz coverage and gives corrected answers 60% credit until a successful fresh check. Retained mastery discounts for the time since assessment. Exam readiness averages the retained estimates across all lessons, including untested lessons as zero once evidence exists. A forecast assumes no additional practice. It is a planning aid, not a predicted exam score.
- Choose text, diagram, example or exercise in the lesson. The selected format is recorded with first quiz attempts. The timer counts visible lesson time, pauses after 90 seconds of inactivity and syncs in 30-second batches, on switches and when answering. Closing a tab can lose unsynced seconds. Time per first answer is a pace estimate. The suggested format uses first-answer accuracy after two observations per eligible format, then study time as a tiebreaker. It is an observed association. New Gemini lessons use the course's suggested format, pace and practice ratio.
- Choose low or high confidence before submitting a quiz, starting check or fresh practice check. Confident mistakes get priority. Uncertain correct answers prompt a new verification question. The calibration panel groups recent responses and explains how to revisit them.
- The Time Machine keeps up to 240 submissions plus 120 active-day checkpoints per course. Checkpoints are taken on the first library load of a UTC day after quiz activity. History contains selected answers and explanations, with long strings shortened. Old grades remain available. Prior confidence and time are not inferred. Course deletion removes the attached profile and replay history.

## Phase 1 · Reliability and evaluation

Open the learner profile and select **AI evaluation dashboard**. The default view shows your own metrics by course. An administrator can enable the aggregate view by setting the server variable QUALITY_ADMIN_SUB to their exact Auth0 subject. This is disabled by default. The 30-day MongoDB event log stores identifiers, usage, timings, outcome counts and optional ratings, without question or answer text. The dashboard samples the latest 5,000 events. Cost is illustrative. Set EST_INPUT_PER_M, EST_OUTPUT_PER_M and EST_EMBED_PER_M to your USD rates per million tokens. Defaults of 0.25, 1.50 and 0.15 are example assumptions. Missing provider usage is excluded. Local inference has no external token charge. The keyword benchmark is a five-query regression fixture.

- **New lessons** undergo a structured AI review before storage. Up to three sentence IDs are matched to quotations from a fixed reference catalog in server/review.js. The server checks quote containment. The AI judges entailment and may err. Limited subject coverage, unavailable pages or missing quotes leave material flagged. A lesson may receive one prose revision and recheck for readability, completeness or difficulty. Contradictions and inconsistencies are flagged for review. Previously saved lessons are unchanged.
- **Tutor** offers Gemini retrieval, Hugging Face MiniLM retrieval with Gemini generation, and excerpts only. The last option uses server-side CPU inference with keyword fallback, without a Gemini call. Render warms up MiniLM after startup unless MINILM_WARMUP=false. The first use downloads the public quantized Xenova/all-MiniLM-L6-v2 model on the server. No Hugging Face key is required. CPU work is queued and bounded. Cold starts may fall back to keyword or Gemini retrieval. No course text is sent to Hugging Face.
- **Budgeting** caps model outputs by task. SIMPLE_MODEL controls the lighter tutor and review route. Follow-ups carry a short topic and prior question. Repeated passages are removed. The process-local cache stores successful cited answers for 30 minutes within the same owner, course content, level, engine and lesson. Paraphrase hits require cosine similarity of at least 0.92 and compatible terms. Exact matches skip retrieval. Restarts clear the cache.

## Learning studio

Open a course on the [full app](https://text-to-learn-gules.vercel.app) and expand Learning studio. The Pages demo includes the concept map, quiz analytics and JavaScript editor.

- **Sources** accepts up to four references including one public YouTube video. The browser extracts selectable text from PDF, Markdown or TXT files up to 10 MB each. The server asks Gemini for video notes. If a video is unavailable, upload a transcript. Each source is capped at 18,000 characters. Extracted text and notes are stored with the private course and sent to Gemini. Avoid confidential material.
- **Concept map** links modules to lessons and draws additional connections from shared title and topic terms. Select a node to explore related lessons. **Prepare lesson** starts generation in the background. Concurrent opens share the same job. Completed lessons persist in MongoDB. In-flight work is local to one server and can be retried after a restart.
- **Teach-back**, **Viva** and **Simulation** offer three rounds of written explanation, adaptive examination or scenario decisions. The latest score and suggested misconception correction per mode and lesson are saved. AI assessments and scenario consequences can be inaccurate.
- **Analytics** shows completion, quiz accuracy, review priorities and a 14-day interactive recall forecast. This heuristic uses elapsed time, mistakes and successful reviews. The forecast estimates recall and is not a validated measurement.
- **Code** runs JavaScript in a QuickJS WebAssembly worker with a 16 MB runtime limit and an interrupt timer. Use console.log for output. The guest has no browser or network bindings.
- **Study room** shares the last 50 board notes with signed-in participants holding the room code. Rooms support 12 live connections on one server and expire after an hour or a restart. Courses, files and quiz records remain separate.

## Interactive study tools

Use the moon button to switch the landscape, select a numbered stop to preview a lesson, and open Flashcards to retry missed cards during a session. Ask tutor searches only the selected course's available material. The Pages edition returns excerpts directly.

With Gemini configured, the tutor combines BM25 keyword rankings with cosine similarity over Gemini embeddings of documents and lesson passages. A bounded per-process cache reuses document vectors. If embedding calls fail, keyword retrieval still works. Tutor drafts stream before final citation checks. It sends up to four passages and one question to Gemini, then checks returned quotes against the corresponding passages. A missing match leads to abstention. Invalid citations or a provider error fall back to excerpts. Follow-up questions can include the previous topic. Answers can still be wrong. Exact quote checks don't prove a conclusion follows from the evidence.

The API scopes queries by authenticated owner, limits tutor requests per owner and screens common prompt injection and credential patterns. Pattern matching is incomplete. Avoid sending sensitive data. Run `npm run evals` for deterministic retrieval, abstention and guardrail tests with simulated generation. These checks do not measure live model quality.

Build a syllabus from a prompt, open a lesson, practice with four quiz questions, and save the lesson as a PDF.

[Open the public demo](https://vishalydv3406-rgb.github.io/text-to-learn/) · [Five-minute walkthrough](https://github.com/vishalydv3406-rgb/text-to-learn/releases/download/v1.0.0/Text-to-Learn.mp4)

## Try it

Enter **Digital photography for beginners**, select three modules, and generate the course. Open Aperture, answer a question, mark the lesson complete and return to the overview. Bookmark the course and reload Saved to check persistence. The three starter courses have illustrative progress and can be removed.

| Edition | Generation | Storage |
| --- | --- | --- |
| GitHub Pages | Templates in the browser | Local storage in this browser profile |
| Local Express | Templates by default, Gemini with a server key | MongoDB, one local workspace by default |
| Authenticated Express | Same generation choices | MongoDB keyed by the validated Auth0 subject |

The catalog covers Python, React Hooks, UI/UX design and photography. Matching prompts use the associated curriculum, with level-specific practice instructions. Other prompts without a key get a nine-lesson guided research plan with topic-based searches. Its quizzes cover study methods. Use Gemini for subject-specific explanations beyond the catalog. Review generated material before relying on it.

## Run the full app

Use Node 24, npm and a running MongoDB instance. The default database is `mongodb://127.0.0.1:27017/text_to_learn`. Run from the repository root.

```sh
npm ci
npm test
npm run build
npm start
```

Open [127.0.0.1 on port 5000](http://127.0.0.1:5000). For development, keep Express running and start `npm run dev` in a second terminal. Vite proxies API requests to port 5000. For a static build set VITE_DEMO=true at build time. Unset it for Express.

Copy .env.example to .env to override defaults. Restart the server after edits and rebuild when changing VITE variables. Only VITE variables are public. Never put API keys or database credentials in them.

- GEMINI_API_KEY enables new AI outlines and generates lessons when opened. GEMINI_MODEL, ASSESSMENT_MODEL, GEMINI_FALLBACK_MODEL, TTS_MODEL and EMBEDDING_MODEL override defaults in server/router.js and server/retrieval.js. Text requests can switch models on transient failures or model unavailability. Quota responses stop the request. The provider receives prompts and lesson context. Hinglish audio is requested only when the learner clicks Listen on an AI lesson. Model availability, quotas and charges depend on the provider.
- YOUTUBE_API_KEY enables server-side video searches. Without a result the reader still offers search links. Opening external resources shares the query with the destination.
- For local experiments with credentials, keep LOCAL_ONLY=true. The unauthenticated workspace is shared by anyone who can access the process. Do not expose it through a tunnel or reverse proxy.
- For personal accounts configure an Auth0 single-page app and an RS256 API. Use the frontend origin for callback, logout and web origins. Set AUTH0_ISSUER to the HTTPS tenant URL with trailing slash, AUTH0_AUDIENCE to the API identifier, VITE_AUTH0_DOMAIN to the bare domain, VITE_AUTH0_CLIENT_ID to the SPA client ID and VITE_AUTH0_AUDIENCE to the same identifier. Use the same origin consistently during development.

## Architecture

- **client/src/main.jsx** handles navigation, authentication, generation, search, bookmarks and progress. The static build uses hash routes. Express serves deep links including /course/:id and /courses/:id/module/:m/lesson/:l with zero-based positions.
- **client/src/Lesson.jsx** displays objectives, text, code when relevant, exercises, video, Hinglish speech and quizzes. html2canvas and jsPDF load on demand. Exported PDFs contain rasterized text and a quiz answer key.
- **shared/catalog.js and shared/course.js** provide the keyless curricula and generator used by both builds.
- **server/server.js** checks input, scopes queries by owner and stores modules and lessons inside each course. GET /api/courses lists courses and initializes examples. POST accepts topic, level and size (0 for automatic or 3). PATCH and DELETE /api/courses/:id update saved state and completion or remove a course.
- **server/services.js** validates model responses using Zod, fetches video IDs and converts speech PCM into WAV. POST /api/courses/:id/:m/:l/generate stores each generated lesson. Replace generate with audio to request narration.

## Deployment and verification

GitHub Actions runs curriculum tests and builds both editions. Only main publishes the static edition to Pages. The Pages site needs no secrets.

For a separate cloud backend, use render.yaml from the repository root with a reachable MongoDB database and the Auth0 settings above. Set CLIENT_ORIGIN to the exact frontend origin without a trailing slash. Leave LOCAL_ONLY unset. Add provider keys in the hosting dashboard. For Vercel import this same root, use vercel.json, set VITE_API_URL to the Render origin without a trailing slash and provide the three public Auth0 variables. Leave VITE_DEMO unset. Update Auth0 origins to match. Verify /api/health and test login before sharing the deployment.

Run `node check.mjs` with Edge installed and the unauthenticated test server running. It creates a temporary photography course, checks mobile navigation, completion after reload and a PDF download, then deletes that course. An optional URL argument tests the static demo. Test on a disposable database when experimenting with changes. The default CI suite does not contact paid services.

## Learning Lab · Phases 3–6

Open **Lab** or follow **Learning Lab** from a lesson in the authenticated app. Select a course and lesson. The demo has no Lab. AI tools reuse the existing Gemini and TTS settings. No new account or database migration is required.

- **Plan** works back from goals, finds term overlap across courses, searches personal notes and sources, and proposes a dependency order. Applying a valid permutation changes the planner only. It preserves original lesson identifiers, quiz history and links. The 14-day schedule recalculates when opened using available minutes, deadlines and learning evidence. It prioritizes earlier deadlines. A block is a recommendation, not proof of study. A lesson stays eligible until practice changes its evidence.
- **Explore** offers a multi-turn debate, changed assumptions, five perspectives, chapter-based narration and interest analogies. Generate a transcript before audio. The WAV combines separately narrated chapters in one voice, including scripted dialogue. Browser playback uses available local voices. Generated media is temporary. Download audio or save the transcript.
- **Apply** queries Crossref using the entered topic or DOI. Findings depend on available abstracts. The mentor can read a public source file from the default branch of GitHub via owner/repository/path, up to 12,000 characters. It reviews text only. Milestones are per course. Career analysis compares user-provided skills and job text. Industry scenarios are illustrative unless independently verified.
- **Team** makes eight sequential role calls with prior results and lesson evidence. The final mentor reconciles the other outputs. Verification checks consistency with the lesson. External fact checking is outside this workflow. Model usage and provider limits apply. Completed stages remain visible if later stages fail.

AI actions send entered text, selected reading, course outline and learning evidence to Gemini. Avoid confidential input. Only research searches contact Crossref and only explicit public file paths contact GitHub. Vault search, schedule calculations and course matching run in the browser. Notes, deadlines and project lists are stored on the private course. Removing that course removes its Lab records. Weekly minutes belong to the signed-in user. Generated outputs stay in the current tool until saved to the vault. Changes of tool or lesson discard unsaved drafts.

## Phase 4 teaching and evaluation

- **Ask tutor → Tutor team** can use reviewer feedback, retrieve another passage and rewrite once. Both drafts go through citation matching and review. An unavailable reviewer or repeated rejection returns course evidence. Repair starts only within the first 40 seconds.
- **Ask tutor → Agentic RAG** plans up to three course searches and combines their results with the original graph retrieval. The writer sees up to four passages. The reviewer checks for unsupported claims and unresolved contradictions. Open Research plan to see the searches. The tutor cannot browse external sites.
- **Misconception review** groups quiz misses, missed practice checks and explicit Still unclear flags by lesson. Two signals suggest a recurring gap. Teach me again requests an example and transfer exercise. A correct fresh check or Dismiss hides earlier signals without changing grades. The course retains the last 12 flag IDs and times per lesson. These are heuristics, and repeated flags may describe different problems.
- **AI evaluation dashboard → Run live benchmark** uses three fixed programming questions once per minute per learner. It runs independently of personal courses and analytics. Estimated costs use configured rates. The reference checks use expected terms, matching citations and reviewer decisions rather than comprehensive semantic scoring.
- Every npm build runs an offline retrieval, latency and citation regression gate. Builds with GEMINI_API_KEY also run the reviewed live suite. Use npm run evals:live in a server environment to test a candidate configuration before changing runtime settings. Never expose the key to the browser. The live suite requires all three top retrieval hits, two matching answers, rejection of a fabricated citation, a 30-second maximum per question and an estimated total of at most USD 0.03. Provider outages can block live builds.
