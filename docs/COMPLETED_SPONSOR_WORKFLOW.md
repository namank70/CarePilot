# CarePilot completed sponsor workflow

This is the target workflow for the fully integrated CarePilot release. It
shows where every sponsor fits, what data moves between components, and where
CarePilot verifies the result. The current repository contains the synthetic
clinic, API, frontend, evaluation foundations, and connectivity setup; the
live sponsor execution path remains the implementation milestone described in
`PROJECT_PLAN.md`.

## End-to-end chore graph

```mermaid
flowchart TD
    P[Patient request in CarePilot UI] --> O[OpenAI care guide
    interpret intent and constraints]
    O --> D[CarePilot task dispatcher]
    D --> S[smol machine
    run agent task]
    S --> N[Notte browser session
    operate provider portal]
    N --> C[Synthetic clinic API and SQLite state]
    C --> V[Independent verifier
    reload and confirm saved state]
    V --> T[traceroot trace
    actions, evidence, outcome]
    V --> R{Replacement confirmed?}
    R -->|Yes| A[Return confirmed appointment
    and evidence to patient]
    R -->|No| K[Keep original appointment
    return needs-attention result]
    A --> E[Evaluation record]
    K --> E
    E --> I[Improvement loop
    compare runs and repair failure mode]
    A -. optional .-> M[Primitive email confirmation]
    A -. optional .-> H[Photon patient message]
```

## Component and evidence graph

```mermaid
flowchart LR
    subgraph CarePilot[CarePilot control plane]
        UI[Patient experience]
        API[FastAPI task and care-guide API]
        VERIFY[Saved-state verifier]
        EVAL[Evaluation cases]
    end

    subgraph Sponsors[Sponsor services]
        OPENAI[OpenAI]
        SMOL[smol]
        NOTTE[Notte]
        TRACE[traceroot]
        PRIMITIVE[Primitive]
        PHOTON[Photon]
    end

    PORTAL[Provider portal]
    DB[(Synthetic clinic SQLite state)]

    UI --> API
    API --> OPENAI
    API --> SMOL
    SMOL --> NOTTE
    NOTTE --> PORTAL
    PORTAL --> DB
    DB --> VERIFY
    VERIFY --> TRACE
    VERIFY --> API
    EVAL --> SMOL
    API --> PRIMITIVE
    API --> PHOTON
    TRACE --> EVAL
```

## Reliability gates

1. OpenAI produces an actionable interpretation without changing appointment
   state by itself.
2. smol receives a bounded task and runs inside its machine environment.
3. Notte is limited to the provider portal and its allowed browser session.
4. The provider portal performs atomic, versioned booking and rescheduling.
5. The verifier checks the persisted appointment after browser actions finish.
6. CarePilot reports success only when the verifier confirms the replacement.
7. traceroot records the request, actions, verification evidence, and outcome.
8. Primitive and Photon run only after confirmed success and do not decide
   whether the appointment was saved.
9. Evaluation reruns the same cases against the improved agent and records the
   before-and-after result.

## Sponsor responsibilities

| Sponsor | Completed-workflow responsibility | Evidence |
| --- | --- | --- |
| OpenAI | Interpret the patient request and power the care guide | Structured task and response |
| smol | Execute the agent task in an isolated machine environment | Run result and task logs |
| Notte | Operate the provider website through a real browser | Browser action trace |
| traceroot | Capture traces and evaluation records | Trace and evaluation receipt |
| Primitive | Send an optional fictional confirmation email | Message receipt |
| Photon | Send an optional patient status message | Message receipt |

The clinic is intentionally synthetic and uses fictional records. No sponsor
credential, patient record, browser profile, or private key belongs in source
control.
