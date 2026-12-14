# CarePilot collaboration

The user delegates the patient frontend to VS Code Copilot. Work only in `web/`.
Read `COPILOT_START_HERE.md`, `contracts/API.md`, and `contracts/api.ts` first.
Another assistant owns server code, provider portal, evaluation, contracts, and
root setup. Ask through the user before changing those files.

All data is synthetic. Never inspect or print secrets, `.env` contents, browser
profiles, saved payment details, or credential stores. No API keys in frontend
code or VITE_* variables. Backend task state is authoritative; do not simulate
successful live operations. Build readable controls over an immersive clinic
scene and support reduced motion and a simple view.

