# CarePilot browser-agent preparation

The official stack smoke test is in `stack-smoke/`. It only verifies connectivity.
`render_task.py` separately prepares a real rescheduling task for Harbor using
Notte Hosted MCP and a provider website with working forms.

The new task has not been run with a browser or Smol Cloud. Remote access and
actual task dispatch from the patient API are still pending.

## Persisted evidence

The provider exposes read-only `/clinic/state` snapshots containing matching
appointments and slot availability from one SQLite read transaction. No API key
or real patient record is returned. Keep the current server on loopback until a
controlled synthetic-world gateway is ready; the chat API must not be exposed
through a general public tunnel.

After an eventual browser run, the task verifier independently fetches that
provider snapshot. It checks the original record ID, target slot, version change,
new confirmation, old slot release, new slot reservation, unchanged surrounding
records, and absence of extra bookings. An agent-written answer is not evidence.

`grade-reschedule.mjs` is the single grading implementation used both by offline
tests and the generated Harbor verifier. This grades saved clinic state; browser
tool use and sponsor execution must also be shown in the actual run trace.

## Task preparation

Capture the initial `/clinic/state` before any change. Supply that JSON and an
externally reachable HTTPS URL ending in `/clinic` to the renderer. The remote
Notte browser cannot reach the laptop's loopback address.

```powershell
& .\.venv\Scripts\python.exe -m agent.render_task --help
```

Rendering only writes a fresh task directory. It makes no model, browser, or
cloud calls and accepts no service credentials. The output uses an environment
placeholder for the Notte key, resolved privately when Harbor actually runs.

The default `verified` policy explicitly checks the calendar, preserves the old
visit, reloads saved confirmation, and checks uncertain results before retrying.
A `baseline` policy provides the same patient request and constraints with more
general workflow instructions. Run them on equivalent freshly seeded worlds to
measure any real before/after difference. No improvement or benchmark score has
been measured yet.

For the default fictional calendar, a useful case is: move the Tuesday visit to
the earliest available weekday morning afterward, avoiding the Wednesday work
meeting. Thursday at 08:30 is the expected result in the seeded environment.
