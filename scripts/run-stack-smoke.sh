#!/usr/bin/env bash
# Explicitly running this script starts the paid-service connectivity test.
# It never logs into a browser or reads saved credential files.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
source ./scripts/agent-env.sh
agent_env="$(carepilot_agent_env)"
if [[ ! -x "$agent_env/bin/harbor" ]]; then
    echo 'First run: bash scripts/setup-agent.sh (inside Ubuntu/WSL).' >&2
    exit 1
fi
if [[ ! -t 0 ]]; then
    echo 'Run in an interactive terminal so keys can be entered privately.' >&2
    exit 1
fi
echo 'This runs one Smol Cloud agent, starts a Notte browser at example.com,'
echo 'uses OpenAI, and uploads the test trace/result to your traceroot project.'
echo 'Keys are entered with hidden input and are not written to project files.'
trap 'unset TRACEROOT_API_KEY NOTTE_API_KEY OPENAI_API_KEY SMOL_CLOUD_TOKEN' EXIT
source ./scripts/prepare-sponsor-credentials.sh
unset NOTTE_API_KEY_FILE
export NOTTE_API_URL='https://api.notte.cc' NOTTE_REQUEST_ORIGIN='cli'
export TRACEROOT_HOST_URL='https://app.traceroot.ai'
"$agent_env/bin/harbor" run -p ./agent/stack-smoke -e smol --ek target=cloud \
    -a codex -m "${CAREPILOT_AGENT_MODEL:-openai/gpt-6.1-terra}" --plugin traceroot -y
