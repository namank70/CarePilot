# CarePilot implementation plan

## Product and demo story

CarePilot completes appointment administration across a patient dashboard and
a separate provider portal. A patient asks: "Move my dental cleaning to another
weekday morning, avoid my work meeting, and keep my current visit if you cannot
confirm a replacement." The agent checks the calendar, operates the clinic
website, verifies the saved appointment, and returns a confirmation with evidence.

Use a custom, working clinic website with fictional records. This is a real
browser workflow in a synthetic environment. Describe that accurately during
the presentation. Do not imply access to a hospital system or real patient data.

## Ownership

| Owner | Files | Responsibility |
| --- | --- | --- |
| VS Code Copilot | `web/` | 3D clinic, nurse character, accessible panels, API client, task activity |
| Backend assistant | `server/`, future `agent/`, `evals/`, `contracts/`, root setup | Clinic state, agent execution, sponsor integrations, verification |
| Naman | Private account setup and product decisions | Enter credentials privately, launch Copilot, review the experience, present the demo |

Both coding assistants work in this same project folder. Copilot consumes the
shared contract and reports requested API changes rather than editing it.
The application runs from VS Code; Base44 is outside the current plan.

## Build order

1. **Foundation: ready.** Persistent clinic forms, patient API, shared TypeScript
   contract, UI assignment, and six passing backend checks. No worker is connected.
2. **Frontend: initial implementation completed by Copilot.** The React clinic,
   nurse character, navigation, typed API client, task activity, and simple view
   are present. Production build passes. Live scheduling and model calls still
   depend on backend integration and credentials.
3. **First live agent run: next backend milestone.** Configure private service
   credentials, establish controlled access from the remote browser to the test
   portal, run the agent in smol, and use Notte for the actual website actions.
   Verify persisted confirmation before reporting success. Notte browser sessions
   remain unstarted until that step is authorized.
   The CarePilot task renderer and independent saved-state verifier are prepared;
   they do not claim a live browser result. See `agent/README.md`.
4. **Conversation and evidence.** The read-only OpenAI care-guide endpoint and
   hidden-key startup script are implemented; a live model call is pending.
   See `INTEGRATION_SETUP.md` for private setup and the prepared official stack
   connectivity test. Add traceroot traces for checking, action, verification,
   failure, and retry. Return real viewer/trace links when available.
5. **Evaluation and repair.** Run the same browser task cases against an initial
   agent and an improved agent. Record failures, apply one concrete improvement,
   then rerun and compare. Local clinic tests are not agent benchmark scores.
6. **Presentation.** Rehearse a live reschedule, show the saved receipt and trace,
   then demonstrate a failure that preserves the original appointment. Prepare
   an honest explanation of the custom environment and measured improvement.

## Sponsor roles

The event guidance reviewed for this project calls for smol, Notte, and traceroot
in the same working run. Credits alone do not satisfy integration.

| Tool | Implementation that demonstrates actual use |
| --- | --- |
| smol | Execute the task agent in its machine environment |
| Notte | Read and operate the provider website through the browser |
| traceroot | Capture execution traces and evaluation evidence for the live run |
| OpenAI | Interpret requests and power the nurse/care-guide conversation through the server |
| Primitive | Optional: receive or process a fictional confirmation email after the core works |
| Photon | Optional: one patient messaging channel after the core works |

Do not add optional integrations just to display more logos. The core scheduling
workflow and proof of reliability take precedence.

## Evaluation cases to implement for the browser agent

| Case | Evidence required |
| --- | --- |
| Book an available visit | Saved appointment and confirmation visible after reload |
| Reschedule around a calendar conflict | Conflict avoided; replacement verified; original slot released |
| Replacement becomes unavailable | Original appointment remains confirmed; patient gets a clear explanation |
| Retry after uncertain browser response | No duplicate booking; existing receipt checked before another action |
| Optional sensitive field appears | Leave it empty; record that it was unnecessary |
| Portal fails or times out | No invented success; explicit needs-attention result |

These agent cases are planned, not completed. Current tests validate the clinic
backend's behavior; browser execution and before/after results are still pending.

## What makes the project competitive

The winning story to aim for is a finished chore with visible proof: a patient
can trust both the confirmed result and the agent's admission that something
needs attention. Show one meaningful before/after reliability improvement with
traces. Use the immersive clinic and moving nurse to make the workflow clear and
memorable, while keeping text, buttons, and forms easy to use.

Core demo scope is booking and rescheduling. Voice, additional specialties,
messaging, and elaborate 3D assets are stretch work. The care guide explains
appointment information and navigation; it does not diagnose or invent clinical
findings.
