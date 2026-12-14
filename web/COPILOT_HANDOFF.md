# CarePilot handoff

Updated: 2026-12-13

## Current state

- The frontend lives in this directory. From here, run `npm run dev -- --host
  127.0.0.1 --port 5173`; `npm run build` currently passes.
- The 3D clinic has no nurse figure in the background, as requested. Mira's
  separate chat and guide controls remain.
- Activity includes a user-triggered, locally rendered sponsor workflow
  walkthrough labeled “Preview.” It does not call Smol Cloud, Notte, or
  traceroot, send a task, upload evidence, or alter appointment state.
- The shared browser currently reports the API as offline. Backend requests
  returned HTTP 500 during the latest browser check; no backend changes were
  made in this frontend task.
- The local project directory is not a Git checkout. The supplied GitHub
  repository currently has no commits or branches. No commit or push was made.

## WSL setup issue

The user reported that the package installation completed, followed by
`scripts/setup-agent.sh: line 33: pip: command not found`.

Read-only checks found:

- WSL system Python is 3.14.4 and `python3 -m pip` is unavailable.
- The project's `.agent-venv` has pip 25.1.1.
- In the current shared copy, line 33 of `scripts/setup-agent.sh` is `fi`;
  installation uses the environment's Python with `-m pip`, not a bare `pip`
  command. The reported error may have come from an older script version or a
  different command.
- A local `harbor plugins list` check did not finish promptly, so plugin
  availability is not yet verified.

Before reinstalling anything, compare the WSL script with the current shared
copy and check the existing environment:

```bash
cd /mnt/c/Users/naman/Desktop/Base44YChackathon
grep -n 'pip\|harbor' scripts/setup-agent.sh
.agent-venv/bin/python -m pip --version
.agent-venv/bin/harbor plugins list
```

Do not paste credential values, shell environment dumps, or `.env` contents
into chat.

## Sponsor and appointment-agent status

The project notes describe smol, Notte, and traceroot as the required combined
stack. Notte CLI authentication was previously reported as verified, but a
combined sponsor run has not been verified. The setup script installs Harbor
and the traceroot plugin; the separate smoke script starts a Smol Cloud run,
uses Notte Hosted MCP at `example.com`, calls OpenAI, and uploads a trace to
traceroot.

That smoke test checks connectivity only. It does not operate the CarePilot
provider portal or complete a patient appointment. The real appointment worker
still needs controlled browser access to the synthetic clinic, task dispatch,
persisted-state verification, and evaluation. Until that is connected, the
backend remains authoritative and may report `needs_attention`.

The user clarified that the services in question are Smol Cloud, traceroot, and
Notte. The user authorized one paid connectivity smoke test, but it has not been
run from this assistant session. It requires private credentials in an
interactive terminal; do not ask the user to paste those credentials into chat.
The user can run `bash scripts/run-stack-smoke.sh` from their WSL terminal after
the current `.agent-venv` is ready.

Never present a simulation as a real sponsor connection or a verified booking.
Any future simulation must be clearly labeled as simulated/preview and must
not produce a success-shaped live task result.

## Ownership and references

The frontend owner works only in `web/`. Ask the user before changing backend,
provider portal, agent, evaluation, contract, or root setup files.

- [Project overview](../README.md)
- [Integration setup](../INTEGRATION_SETUP.md)
- [Agent preparation and verification](../agent/README.md)
- [Frontend instructions](../COPILOT_START_HERE.md)
