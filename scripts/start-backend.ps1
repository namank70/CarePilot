param([int]$Port = 8000, [switch]$SelectModel)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$python = Join-Path (Get-Location) '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) { throw 'Run the backend installation steps in README.md first.' }
$previous = [Environment]::GetEnvironmentVariable('OPENAI_API_KEY', 'Process')
$previousModel = [Environment]::GetEnvironmentVariable('CAREPILOT_OPENAI_MODEL', 'Process')
$privateKey = Read-Host 'OpenAI API key for the AI care guide (hidden; blank skips AI)' -AsSecureString
try {
    $entered = [System.Net.NetworkCredential]::new('', $privateKey).Password
    if ([string]::IsNullOrWhiteSpace($entered)) {
        Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
        Write-Host 'Starting clinic with the care guide disconnected.'
    } else {
        $env:OPENAI_API_KEY = $entered.Trim()
        if ($SelectModel) {
            $modelHeaders = @{ Authorization = "Bearer $($env:OPENAI_API_KEY)" }
            try {
                $modelList = Invoke-RestMethod -Uri 'https://api.openai.com/v1/models' -Method Get -Headers $modelHeaders -TimeoutSec 30
            } catch {
                throw 'OpenAI model lookup failed. Check API key and project permissions. Private upstream details were withheld.'
            } finally {
                $modelHeaders.Clear()
            }
            $modelIds = @($modelList.data | ForEach-Object { $_.id })
            $choices = @(@('gpt-6.1-terra', 'gpt-6-luna', 'gpt-5.4-mini') | Where-Object { $_ -in $modelIds })
            if ($choices.Count -eq 0) {
                throw 'None of the current care-guide models was listed for this API account. Check the project model-access settings.'
            }
            Write-Host ('Care-guide models returned by OpenAI: ' + ($choices -join ', '))
            $chosenModel = Read-Host "Model (press Enter for $($choices[0]))"
            if ([string]::IsNullOrWhiteSpace($chosenModel)) { $chosenModel = $choices[0] }
            $chosenModel = $chosenModel.Trim()
            if ($chosenModel -notin $choices) { throw 'Choose one of the listed care-guide model IDs.' }
            $env:CAREPILOT_OPENAI_MODEL = $chosenModel
        } elseif ([string]::IsNullOrWhiteSpace($env:CAREPILOT_OPENAI_MODEL) -or $env:CAREPILOT_OPENAI_MODEL -in @('gpt-5-mini', 'gpt-5-mini-2025-08-07')) {
            $env:CAREPILOT_OPENAI_MODEL = 'gpt-6.1-terra'
        }
        Write-Host "Care-guide model: $($env:CAREPILOT_OPENAI_MODEL)"
        Write-Host 'Starting clinic with OpenAI configured. The first message will test the connection.'
    }
    $entered = $null
    & $python -m uvicorn server.app:app --host 127.0.0.1 --port $Port
    if ($LASTEXITCODE -ne 0) { throw 'The backend did not start. If the port is occupied, stop the existing backend first.' }
} finally {
    [Environment]::SetEnvironmentVariable('OPENAI_API_KEY', $previous, 'Process')
    [Environment]::SetEnvironmentVariable('CAREPILOT_OPENAI_MODEL', $previousModel, 'Process')
    $entered = $null
    $privateKey.Dispose()
}
