# CarePilot — current video narration

CarePilot is a personal care assistant for appointment administration.

The patient starts in an immersive clinic experience and asks for help moving a dental cleaning to another weekday morning while avoiding a work meeting.

CarePilot explains the request, shows the available appointment information, and keeps the patient in control of the decision.

Behind the experience is a synthetic clinic with fictional patient and provider records. The provider portal supports booking and rescheduling, and the backend protects the existing appointment when a replacement is unavailable.

The workflow is designed around a trustworthy outcome. A successful change is only reported after the saved appointment can be verified. If an external service is unavailable or the result cannot be confirmed, CarePilot says that it needs attention instead of inventing a success.

The interface makes the work easy to follow: the patient sees the care guide, the appointment details, the activity, and the confirmation state in one place.

The current build includes the patient experience, the provider workflow, the shared API contract, persistent clinic state, and safety-focused evaluation tests. The live smol, Notte, and traceroot execution path is the next integration step, so this recording shows the product experience and the working synthetic clinic foundation without claiming a completed sponsor run.

The goal is simple: make appointment administration feel calm, visible, and dependable.
