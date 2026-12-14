# CarePilot

A personal agent for appointment booking, rescheduling, and a verified patient
checklist. The patient experience will be an immersive clinic with a virtual
care guide. All patient and provider records in this prototype are synthetic.

## Current checkpoint

Implementation and ownership plan: `PROJECT_PLAN.md`.

- Shared API agreement and TypeScript definitions are ready for frontend work.
- FastAPI backend exposes fictional patient, appointments, slots, and records.
- Independent provider portal has real booking/rescheduling forms and persistent
  SQLite state. Rescheduling is atomic, versioned, and idempotent.
- The OpenAI care-guide endpoint is implemented; use the private startup prompt
  in `INTEGRATION_SETUP.md` to configure your key. Live model access is untested.
- The smol/Notte scheduling worker is NOT connected yet. Task requests return
  `needs_attention`; chat returns 503 when no key is configured. No fake completions.
- An unchanged official sponsor connectivity task and Ubuntu/WSL setup scripts
  are ready. No sponsor cloud run has been started.
- A CarePilot-specific Harbor task renderer and independent saved-state verifier
  are ready in `agent/`. The provider's read-only `/clinic/state` is the evidence
  source. Browser execution, remote access, and patient-task dispatch are pending.
- Copilot owns `web/`; see `COPILOT_START_HERE.md` for the complete UI assignment.
- Copilot's initial frontend is implemented and its production build passes.
  To preview it, run `npm run dev -- --host 127.0.0.1 --port 5173` from `web/`.
- No browser session is started by setup or backend startup.

## Run the backend in Windows PowerShell

From this project folder:

```powershell
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
& .\.venv\Scripts\python.exe -m uvicorn server.app:app --host 127.0.0.1 --port 8000
```

`requirements-lock.txt` records the exact versions used for the verified starter.
Use `-r requirements-lock.txt` in place of `-r requirements.txt` to reproduce them.

Patient API: http://127.0.0.1:8000/api/health
API explorer: http://127.0.0.1:8000/docs
Provider test portal: http://127.0.0.1:8000/clinic

Keep the development server on loopback. Connecting a remote Notte browser to
the synthetic clinic will need a controlled, authenticated connection; opening
localhost alone does not expose the portal to Notte. The remote-worker setup is
the next integration milestone. No real patient records should be used.

## Verify the safety-critical clinic behavior

```powershell
& .\.venv\Scripts\python.exe -m pytest evals -q
```

Checks cover an unavailable replacement preserving the old visit, one-record
rescheduling, duplicate/stale submissions, concurrent slot claims, persistent
browser form changes, and truthful behavior while integrations are disconnected.

## Sponsor integration plan

The completed sponsor architecture and data flow are documented in
[`docs/COMPLETED_SPONSOR_WORKFLOW.md`](docs/COMPLETED_SPONSOR_WORKFLOW.md).

### Completed sponsor connection and workflow

```mermaid
flowchart TD
    P[Patient request] --> UI[CarePilot patient experience]
    UI --> O[OpenAI
    understand request and constraints]
    O --> API[CarePilot task dispatcher]
    API --> S[smol
    run agent in isolated machine]
    S --> N[Notte
    control provider browser]
    N --> PORTAL[Synthetic provider portal]
    PORTAL --> DB[(Clinic state and appointments)]
    DB --> V[CarePilot verifier
    confirm saved state]
    V --> T[traceroot
    trace actions and evaluation]
    V --> RESULT{Confirmed?}
    RESULT -->|Yes| C[Return confirmation and evidence]
    RESULT -->|No| SAFE[Keep original appointment
    report needs attention]
    C --> P
    SAFE --> P
    C -. optional .-> PR[Primitive
    confirmation email]
    C -. optional .-> PH[Photon
    patient status message]
    T --> E[Before-and-after evaluation]
    E --> S
```

The core path is OpenAI → CarePilot → smol → Notte → provider portal →
persisted clinic state → verifier → traceroot evidence → patient result.
Primitive and Photon are downstream notification channels only: they run after
the appointment is verified and cannot determine whether the chore succeeded.

1. smol machines: execute the actual task agent in the sandbox/cloud.
2. Notte: operate the provider portal through its browser.
3. traceroot: record and replay task runs and evaluation results.
4. OpenAI: model reasoning and the care-guide conversation via the backend.
5. Primitive email: optional confirmation-mail workflow after the core works.
6. Photon: optional single-channel patient messaging after the core works.

Subscriptions/credits and API authentication do not establish this full stack.
Only Notte CLI authentication has been verified so far, using private terminal
input. No keys are included in the project or archive.

## Scope and evidence

The initial provider portal is our custom synthetic environment. It is not an
unmodified run of the organizers' benchmark. Report future custom evaluation
results separately from official benchmark scores.

Official starter: https://github.com/traceroot-ai/traceroot-harbor/tree/main/examples/smol-notte-smoke-test
Official multi-service browser example: https://github.com/traceroot-ai/traceroot-harbor/tree/main/examples/bayline-pay-rent
Official benchmark: https://github.com/traceroot-ai/personal-agent-bench
FastAPI: https://fastapi.tiangolo.com/
React Three Fiber: https://r3f.docs.pmnd.rs/
Motion: https://motion.dev/docs/react

