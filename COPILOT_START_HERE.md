# Copy this task into VS Code Copilot Chat in Agent mode

Build the CarePilot PATIENT FRONTEND in `web/` only. Read `contracts/API.md` and
`contracts/api.ts` first. The backend and integrations are owned by another coding
assistant; do not edit `server/`, `contracts/`, `evals/`, `.tools/`, `.data/`,
root configuration, or any credentials. You may create `web/package.json` and
other frontend configuration inside `web/`.

CarePilot helps a fictional patient book and reschedule appointments, avoid
calendar conflicts, and see verified confirmations and unfinished tasks. This is
a healthcare administration demo with synthetic data.

## Experience

Create a polished, full-screen 3D clinic interior, not a rotating object or a
generic dashboard. Use React + TypeScript + Vite, React Three Fiber/Drei for the
clinic scene, and Motion for interface transitions. Use compatible stable React
and renderer versions (React 19 with Fiber 9 is one supported pairing).

Use warm white, teal, soft blue, and light wood. Build a welcoming reception
desk, plants, windows, appointment board, and records area. Camera movement
between the areas should be smooth, brief, and purposeful. Keep appointment
text, forms, navigation, and chat in accessible HTML overlays with large controls
and good contrast. Include a simple 2D mode and respect reduced-motion settings.
No forced first-person movement, tiny controls, or long mandatory intro.

Create a friendly stylized virtual nurse/care guide. A well-made procedural or
SVG character with expressive idle, listening, working, pointing, and celebration
states is acceptable initially; do not block the UI on finding an external model.
She moves between fixed anchors: reception, appointments, records, confirmation.
She should be dismissible and never cover the main controls. Label her an AI care
guide. Text chat first; voice is optional later.

## Screens and behavior

- Reception: greeting, next appointment, clear Book / Reschedule actions.
- Appointments: readable appointment cards, calendar events, preferences, available
  slots. Show dates in America/Los_Angeles using the patient timezone.
- Records: masked insurance details and supplied clinic policy.
- Activity: actual task stages, needs-attention state, confirmed receipt, optional
  browser-viewer and trace links when returned by the backend.
- Care guide: send chat to `/api/assistant/messages`; handle 503 with a clear
  connection-pending message, without inventing an assistant answer.

Read live data from the API. Use `/api/tasks` to request booking/rescheduling.
Stream named `task` SSE events and close the stream on `end`. Refresh appointments
after a confirmed task. Never directly change provider records, mark a request
confirmed using a timer, invent a receipt, or call OpenAI/Notte from the browser.
Health flags currently show disconnected integrations; render that truthfully.

Use a dedicated typed API module and Vite proxy from `/api` to
`http://127.0.0.1:8000`. Read TypeScript definitions from `../contracts/api.ts`.
Offline fixtures are permitted solely in an explicitly labeled development
preview. Default to the live API, and never auto-switch to fixture success after
an API error. All demo patient data is synthetic; do not request real health data.

Do not add service API keys or read `.env`, credential files, browser profiles,
or secret stores. Do not run git reset/clean or overwrite another assistant's
files. If an API change is needed, report it instead of changing the contract.

Deliver a frontend that runs with `npm run dev -- --host 127.0.0.1 --port 5173`
from `web/`. Run `npm run build`, fix errors, then report changed files, startup
commands, completed features, and remaining limitations.

