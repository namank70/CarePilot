#!/usr/bin/env bash
# Shared runtime location. Large Linux installs belong on the Linux filesystem.
carepilot_agent_env() {
    local native_location="${HOME}/.local/share/carepilot/agent-venv"
    local legacy_location="${PWD}/.agent-venv"
    local location
    if [[ -n "${CAREPILOT_AGENT_VENV:-}" ]]; then
        location="$CAREPILOT_AGENT_VENV"
    elif [[ -x "$native_location/bin/harbor" ]]; then
        location="$native_location"
    elif [[ -x "$legacy_location/bin/harbor" ]]; then
        # Reuse an existing install rather than discard completed work.
        location="$legacy_location"
    else
        location="$native_location"
    fi
    if [[ "$location" != /* ]]; then
        echo 'CAREPILOT_AGENT_VENV must be an absolute path.' >&2
        return 1
    fi
    printf '%s\n' "$location"
}
