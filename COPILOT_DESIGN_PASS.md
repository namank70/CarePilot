# CarePilot: mature clinic, fluid navigation, and Mira

Work only in `web/`. Read the existing frontend and shared API contract first.
The patient workflows and prior reliability/performance fixes must keep working.
Another assistant owns the backend, sponsor integrations, and shared contracts.

The user finds the current 3D clinic too childish. Make a substantial visual
improvement to the architecture, lighting, proportions, movement, and care-guide
identity. A color change alone will not address the request.

## 1. A convincing modern clinic interior

Aim for a calm architectural visualization of a welcoming contemporary outpatient
clinic: warm off-white plaster, pale oak, light stone, muted teal accents, glass
partitions, and restrained brushed-metal details. Keep the room visibly present
around the readable interface panels.

Use plausible human scale for reception furniture, chairs, doors, windows,
planters, cabinetry, and wall signage. Give the space architectural depth with
window reveals, wall and floor junctions, a ceiling/lighting treatment, and
distinct reception, appointment, and records areas. Prefer a few convincing
objects over many rounded decorative blocks. Refine plant silhouettes too.

Frame the interior from approximately human eye level rather than the current
high, distant view. Make each tab's composition feel like visiting a destination
inside the same coherent clinic. Keep key geometry and the guide visible without
covering the forms. Use warm natural daylight, material roughness variation,
soft shadows, and controlled reflections. Keep text and colors clear.

Use the existing Three.js stack. Procedural architecture is appropriate. Do not
block the pass on external assets, paid models, new accounts, or new services.
Check the result in the browser and iterate on visible proportions and lighting.

## 2. Smooth, coordinated tab transitions

The current scene interpolates camera position but calls lookAt with a new target
immediately. Interpolate BOTH camera position and the look-at target. Keep camera
state alive across tabs and let a new tab click smoothly redirect movement from
the current pose. Avoid resetting the whole Canvas for navigation.

Give the active navigation indicator a subtle shared-layout movement. Coordinate
the content-panel crossfade/short slide with the clinic camera movement. Target
roughly 250–350 ms for panel transitions and 600–800 ms for camera travel, with
restrained easing. Keep the panel dimensions stable and avoid a blank beat
between exit and entrance. Inputs and navigation must stay responsive.

Preserve form drafts, task state, SSE connections, chat history, and focused-input
usability during navigation. Rapid clicks must end on the latest chosen tab.
Respect reduced motion with immediate changes or a brief opacity transition.

## 3. Give the AI care guide a coherent identity

Name: **Mira**. Role label: **AI care guide**.

Create an original, polished SVG portrait/avatar component for an adult female
care guide with teal scrubs and warm, calm features. Use natural proportions,
clean shapes, and restrained shading. It must remain legible in a small round
frame. This is a designed fictional assistant, not a real clinician's photograph.

Replace the existing placeholder question marks/generic avatar with the same
portrait consistently in:
- The launcher: portrait + **Chat with Mira**, with **AI care guide** as supporting text.
- The small guide badge: **Mira** and the actual connection state.
- The chat header: portrait + **Mira**, with **Your AI care guide** beneath it.
- Assistant-message avatars where useful, without crowding conversation text.

Use one frontend constant/config for the name and one reusable avatar component.
The chat welcome can read: "Hi, I'm Mira, your AI care guide. I can help you find
appointment details and navigate your care space." This is static UI copy, not
a fabricated model response. Keep backend message content untouched.

Align the 3D guide's hair, uniform, and colors with the portrait. Improve the
existing figure toward realistic adult proportions and restrained gestures.
Prefer subtle breathing and attentive poses over constant floating/bobbing.
Keep her dismissible and her movement among the clinic anchors purposeful.
While a real task is active, show a restrained working state. A newly verified
success may get a brief smile/nod; keep status tied to actual backend data.

Retain the AI identity and appointment-administration scope. Do not imply Mira
is a licensed nurse, a human clinic employee, or has completed an unverified action.
Connection text must follow the current API flags and request errors.

## 4. Preserve the working foundation

- Keep lazy scene loading, Simple view unmounting the Canvas, and WebGL fallback.
- Preserve keyboard focus, chat Escape behavior, reduced motion, readable text,
  and usable mobile layouts. The launcher and chat must not cover primary actions.
- Keep the typed API client, verified-only receipts, task-status recovery,
  appointment/slot refreshes, and stale-slot validation unchanged in behavior.
- Keep secrets out of frontend code and keep backend/contracts unchanged.
- Keep this pass focused on the user's requested visual design and motion.

Run `npm run build`. Browser-review desktop and mobile, every tab, rapid tab
switching, chat open/close, reduced motion, Simple view, and return to 3D. Verify
that the API still supplies the data and that no success state is invented.
Report the design changes, checks actually completed, bundle impact, and any
remaining visual compromises.
