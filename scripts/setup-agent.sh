#!/usr/bin/env bash
# Run from Ubuntu/WSL. Installs tools only; no browser, machine, or LLM is started.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
if [[ "$(uname -s)" != Linux && "$(uname -s)" != Darwin ]]; then
    echo 'Run this setup in Ubuntu/WSL, not Windows Git Bash.' >&2
    exit 1
fi
python3 -c 'import sys; assert sys.version_info >= (3,12), "Python 3.12 or later is required"'
source ./scripts/agent-env.sh
agent_env="$(carepilot_agent_env)"
agent_python="$agent_env/bin/python"
printf 'Agent runtime location: %s\n' "$agent_env"
mkdir -p -- "$(dirname -- "$agent_env")"
if [[ ! -x "$agent_python" ]]; then
    python3 -m venv "$agent_env" || {
        echo 'Ubuntu may need: sudo apt install python3-venv' >&2
        exit 1
    }
fi
# An interrupted venv creation can leave a working Python without pip.
# Repair it in place; preserve the environment and any existing packages.
if ! "$agent_python" -m pip --version >/dev/null 2>&1; then
    echo 'The agent environment has no pip. Repairing it with ensurepip...'
    if ! "$agent_python" -m ensurepip --upgrade; then
        echo '' >&2
        echo 'Ubuntu needs its virtual-environment support package.' >&2
        echo 'Run these commands, then retry this script:' >&2
        echo '  sudo apt update' >&2
        echo '  sudo apt install python3-venv' >&2
        echo '  bash scripts/setup-agent.sh' >&2
        exit 1
    fi
fi
"$agent_python" -m pip install \
    'harbor[smol]==0.28.0' \
    'traceroot-harbor @ git+https://github.com/traceroot-ai/traceroot-harbor.git@6f4db5f81f420be104232ed3866d6f917923c45e'
"$agent_env/bin/harbor" plugins list
echo 'Agent tools installed. No browser session or Smol machine has been started.'
