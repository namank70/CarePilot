# Private integration setup

Copilot builds `web/` in VS Code. Keep that running while setting up these backend
pieces. None of the scripts reads saved browser profiles or payment details.
Credentials are entered through hidden terminal prompts, never pasted into chat
or written into source files.

## 1. Enable the AI care guide in Windows

The nurse endpoint is implemented and tested with a simulated OpenAI response.
A real model call still needs your key. Stop any existing backend occupying port
8000, then run these commands from the project folder in PowerShell:

```powershell
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-backend.ps1
```

Enter the OpenAI **API key** at the hidden prompt. Press Enter to leave the AI
disconnected instead. This key lives only in that process and its child backend;
stopping the script restores the prior process value. No file is created for it.
The model defaults to `gpt-6.1-terra`; `CAREPILOT_OPENAI_MODEL` can change it.
The old `gpt-5-mini` model shut down on December 11, 2026. The default was updated
using OpenAI's migration guidance: https://developers.openai.com/api/docs/deprecations
For a private model-access check before startup, use:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-backend.ps1 -SelectModel
```

After the hidden key prompt, this reads OpenAI's model list and offers the current
care-guide candidates returned by the account. Press Enter for the first listed
model. No key or raw upstream error is printed. A real nurse reply still verifies
inference access. The supported choices use no reasoning effort for this short,
read-only task so the output budget goes to the visible reply.
The first actual nurse message tests the connection and uses API credits.

The guide receives the fictional patient's appointment records and can suggest a
navigation destination. It cannot create tasks or mutate bookings. The frontend
already has the matching API contract. `assistantConnected` means the SDK and
key are configured; it is not a verified balance or successful API call.

If a nurse message returns 502, the backend terminal now prints
`AI care guide unavailable:` followed by a fixed diagnostic category and guidance.
The categories distinguish authentication, permissions/model access, API billing
and limits, connectivity, request configuration, and an invalid model reply.
Raw SDK errors, request bodies, headers, and keys are not logged or returned.
The startup message confirms configuration only; a real reply confirms access.
After updating backend code, stop only that backend with Ctrl+C and run the
same startup command again, entering the key privately. Retry one nurse message
and share only the fixed diagnostic line if it fails.

## 2. Install the required sponsor stack in Ubuntu/WSL

The current smol package supports Linux and macOS, not native Windows. Its cloud
mode still uses that SDK. Keep the frontend/backend in Windows and use your
existing Ubuntu/WSL for Harbor and the Smol Cloud agent.

In a new VS Code terminal choose Ubuntu/WSL, or enter `wsl` from PowerShell. Then:

```bash
cd /mnt/c/Users/naman/Desktop/Base44YChackathon
bash scripts/setup-agent.sh
```

This creates the agent runtime at `~/.local/share/carepilot/agent-venv` in Ubuntu's
own filesystem, installs Harbor with smol and the traceroot plugin, and lists the
plugin. The Windows project stays in its existing location. This avoids writing
thousands of installed package files through `/mnt/c`. It starts no browser,
cloud machine, or model call.
If the environment has Python but lacks pip, the script repairs it in place with
`ensurepip`. If Ubuntu's venv support is missing, it prints the Ubuntu install
commands and stops. Python 3.12 or later is required.

This Linux installation has not been run from the assistant's Windows tool
environment. Report errors with keys omitted so we can resolve them.

If an earlier installation is still progressing in the project's `.agent-venv`,
let it finish. Do not start a second installation at the same time. The scripts
prefer an existing native Linux runtime, then an existing project runtime with a
Harbor executable; otherwise a fresh installation uses the native Linux path.
This lets a completed project installation be reused. Wait for installation to
finish before checking its Harbor CLI and traceroot plugin.

If an installation stops making progress and needs recovery, interrupt it once
and wait for the prompt before starting another setup. The old partial environment
is left intact. Pip may reuse cached downloads in a fresh installation. A custom
absolute path can be supplied through `CAREPILOT_AGENT_VENV` consistently for
setup and future runs; a path in Ubuntu's own filesystem is recommended.

Microsoft's WSL filesystem guidance recommends storing Linux workloads in the
Linux filesystem for performance:
https://learn.microsoft.com/en-us/windows/wsl/filesystems

## 3. First live connectivity test — run only when ready

The separate script below starts a real cloud run. It asks privately for:

| Prompt | Credential needed |
| --- | --- |
| traceroot project API key | Project key from traceroot Settings > API Keys |
| Notte API key | The Notte key you already tested |
| OpenAI API key | OpenAI platform API key |
| Smol Cloud token | Token for Smol Cloud, distinct from just having a subscription |

```bash
bash scripts/run-stack-smoke.sh
```

It runs the official, unchanged `example.com` connectivity task with an OpenAI
Codex agent inside Smol Cloud, Notte Hosted MCP, and the traceroot Harbor plugin.
The runner defaults to `openai/gpt-6.1-terra`; `CAREPILOT_AGENT_MODEL` can override
the provider/model ID. The task files remain unchanged; the retired model in the
old runner command was replaced.
Expected success is a verifier reward of 1 and a traceroot import receipt. Do not
report success until you see both. This is infrastructure verification, not an
appointment demo or an official patient benchmark score.

We have not run this script or started any Notte browser session. Do not paste
keys or full environment dumps into either coding assistant. For a failed browser
run, check Notte for an owned session left active and stop that session; do not
stop unrelated sessions.

### Prepare credentials while installation continues

Leave the installer running. In a second Ubuntu/WSL terminal, run:

```bash
cd /mnt/c/Users/naman/Desktop/Base44YChackathon
source ./scripts/prepare-sponsor-credentials.sh
```

This asks for the four credentials with hidden input and exports them only in
that terminal. It does not install anything, write credentials to disk, start
a browser or cloud machine, or make a model request. Keep this terminal open.
Already configured values are reused without displaying them. Close the terminal
or unset the four variables when finished to clear its prepared credentials.

After the separate installer finishes successfully, run
`bash scripts/run-stack-smoke.sh` in this same terminal. The connectivity test
reuses the prepared credentials. Preparing them is not a successful connection;
only the live test can confirm the services work together.

The Windows care-guide backend uses a separate process. It can be started now
using the hidden OpenAI key prompt in `scripts/start-backend.ps1` (section 1).

## 4. Remaining appointment-agent work

After connectivity works, provide controlled access to the synthetic clinic for
the remote browser, implement task dispatch and persisted-result verification,
connect the UI's activity stream, and add before/after browser evaluation cases.
The patient task endpoint remains `needs_attention` until this real worker is
connected. A successful connectivity test alone does not change that status.

References:
- https://github.com/traceroot-ai/traceroot-harbor/tree/6f4db5f81f420be104232ed3866d6f917923c45e/examples/smol-notte-smoke-test
- https://github.com/harbor-framework/harbor/blob/main/pyproject.toml
- https://github.com/traceroot-ai/traceroot-harbor/tree/main/examples/bayline-pay-rent
