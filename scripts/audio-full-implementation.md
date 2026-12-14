# CarePilot — fully implemented sponsor-ready narration

CarePilot completes a real appointment chore from request to verified result.

The patient asks to move a dental cleaning to another weekday morning, avoid a work meeting, and keep the current visit if no replacement can be confirmed.

CarePilot interprets the request, checks the relevant constraints, and sends the task to its agent environment. smol runs the task agent, and Notte operates the provider website through a real browser session.

The agent searches the available slots, selects a matching replacement, submits the change, and verifies the saved appointment after the page updates. The original appointment is released only after the replacement is confirmed. If the replacement disappears or the browser response is uncertain, CarePilot checks the saved state, preserves the original visit when necessary, and reports exactly what requires attention.

OpenAI powers the care-guide conversation and task interpretation. traceroot records the run, including the request, browser actions, verification step, outcome, and any retry. The patient can see the confirmation and the evidence for the completed chore.

CarePilot also evaluates its reliability. We compare the initial agent with the improved agent on the same task cases, review the traces, repair a measured failure mode, and show the before-and-after success results. The evaluation covers booking, rescheduling around a conflict, unavailable replacements, uncertain responses, duplicate prevention, and truthful failure handling.

This is an end-to-end live workflow in a controlled synthetic clinic with fictional records. The agent completes the chore unaided, the saved state proves the result, and the trace explains how the result is reached.

CarePilot turns a stressful administrative task into a verified action the patient can trust.
