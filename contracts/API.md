# CarePilot interface agreement - v0.1

Frontend owner: Copilot (`web/`). Backend/contract owner: this assistant.
All demo patient data is fictional. The fixed demo clock is December 13, 2026,
America/Los_Angeles. Display appointment dates with the patient's timezone.

| Method | Path | Response |
| --- | --- | --- |
| GET | `/api/health` | `Health` |
| GET | `/api/patient` | `Patient` |
| GET | `/api/appointments` | `Appointment[]` |
| GET | `/api/slots` | `Slot[]` |
| GET | `/api/records` | `CareRecord[]` |
| POST | `/api/tasks` | `Task` (202), body `TaskRequest` |
| GET | `/api/tasks/{id}` | `Task` |
| GET | `/api/tasks/{id}/events` | Server-sent events |
| POST | `/api/assistant/messages` | `AssistantReply`, body `{ "message": "..." }` |

Use `contracts/api.ts` for exact field names. Arrays are returned directly,
without an extra `data` envelope. Error responses use `{ "detail": ... }`.

Booking and rescheduling requests are asynchronous. Submit the natural-language
instruction; the UI must not create a local confirmation or mutate appointment
records directly. `appointmentId` is required for rescheduling/cancellation.
`preferredSlotId` is a preference, not proof that the slot was obtained.

SSE: use `EventSource(API.events(taskId))`; listen for named `task` events and
JSON-parse `event.data` as `TaskEvent`. On named `end`, close the EventSource.
`needs_attention`, `failed`, and `confirmed` are terminal states for this version.
The stream currently replays saved events and ends. It will remain open while
an actual worker runs once that integration is implemented.

Current implementation deliberately returns `needs_attention` for new tasks:
the smol/Notte worker has not been connected. It does not modify appointments.
The OpenAI care-guide endpoint is implemented and returns 503 without a configured
key, or 502 if the model request fails. It returns a read-only reply with `task:
null` when successful. `assistantConnected` indicates the SDK/key are configured,
not that billing or a model request has been verified.
Use the health flags to explain these states. Do not report a completed booking
or fabricate an AI reply when the integration is unavailable.

The independent provider portal is at `http://127.0.0.1:8000/clinic`.
It has working booking/rescheduling forms backed by SQLite. The eventual agent
will operate these forms through Notte. Patient UI code must never POST to
provider form endpoints; it submits `/api/tasks` requests instead.

Frontend development port: 5173. API port: 8000. Configure a Vite proxy for `/api`.
Keep all service API keys on the server/worker, never in `VITE_*` variables.

