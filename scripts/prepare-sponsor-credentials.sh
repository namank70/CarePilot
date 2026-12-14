#!/usr/bin/env bash
# Source this in a private interactive terminal. No files or services are opened.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
    echo 'Run: source ./scripts/prepare-sponsor-credentials.sh' >&2
    exit 1
fi

carepilot_prepare_sponsor_credentials() {
    if [[ ! -t 0 ]]; then
        echo 'Use an interactive terminal so credentials can be entered privately.' >&2
        return 1
    fi
    local credential_name credential_label credential_value
    for credential_name in TRACEROOT_API_KEY NOTTE_API_KEY OPENAI_API_KEY SMOL_CLOUD_TOKEN; do
        case "$credential_name" in
            TRACEROOT_API_KEY) credential_label='traceroot project API key' ;;
            NOTTE_API_KEY) credential_label='Notte API key' ;;
            OPENAI_API_KEY) credential_label='OpenAI API key' ;;
            SMOL_CLOUD_TOKEN) credential_label='Smol Cloud token' ;;
        esac
        if [[ -n "${!credential_name:-}" ]]; then
            printf '%s already set; reusing it.\n' "$credential_label"
        else
            printf '%s (hidden): ' "$credential_label" >&2
            if ! IFS= read -r -s credential_value; then
                printf '\nCredential entry stopped.\n' >&2
                return 1
            fi
            printf '\n' >&2
            if [[ -z "$credential_value" ]]; then
                echo 'Empty credential; stopped. Source this script again to continue.' >&2
                return 1
            fi
            printf -v "$credential_name" '%s' "$credential_value"
            credential_value=''
        fi
        export "$credential_name"
    done
    echo 'Four credentials prepared in this terminal only. Keep it open.'
    echo 'No browser, cloud machine, model request, or installation was started.'
}

if carepilot_prepare_sponsor_credentials; then
    unset -f carepilot_prepare_sponsor_credentials
    return 0
else
    unset -f carepilot_prepare_sponsor_credentials
    return 1
fi
