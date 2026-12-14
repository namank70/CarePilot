import json
from types import SimpleNamespace
import sys

import pytest

from fastapi.testclient import TestClient

from server import guide
from server.app import create_app


def fake_openai(monkeypatch, output):
    calls = []

    class FakeClient:
        def __init__(self, **kwargs):
            self.options = kwargs

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        @property
        def responses(self):
            return self

        def create(self, **kwargs):
            calls.append(kwargs)
            return SimpleNamespace(output_text=json.dumps(output))

    monkeypatch.setitem(sys.modules, 'openai', SimpleNamespace(OpenAI=FakeClient))
    monkeypatch.setenv('OPENAI_API_KEY', 'test-value-never-a-real-key')
    monkeypatch.delenv('CAREPILOT_OPENAI_MODEL', raising=False)
    monkeypatch.setattr(guide, 'configured', lambda: True)
    return calls


def test_read_only_guide_uses_current_records_and_cannot_change_appointments(tmp_path, monkeypatch):
    calls = fake_openai(monkeypatch, {
        'message': 'Your recorded visit is Tuesday at 9:30 AM. Open appointments to request a change.',
        'navigateTo': 'appointments',
    })
    with TestClient(create_app(tmp_path / 'guide.sqlite3')) as client:
        before = client.get('/api/appointments').json()
        response = client.post('/api/assistant/messages', json={'message': 'Move my visit.'})
        assert response.status_code == 200
        assert response.json()['task'] is None
        assert response.json()['navigateTo'] == 'appointments'
        assert client.get('/api/appointments').json() == before
    request = calls[0]
    context = json.loads(request['input'])
    assert context['records']['appointments'] == before
    assert context['records']['workerConnected'] is False
    assert 'test-value-never-a-real-key' not in request['input']
    assert request['store'] is False
    assert request['model'] == 'gpt-6.1-terra'
    assert request['reasoning'] == {'effort': 'none'}


def test_model_cannot_inject_a_completed_task(tmp_path, monkeypatch):
    fake_openai(monkeypatch, {'message': 'Done', 'navigateTo': 'confirmation',
                             'task': {'status': 'confirmed'}})
    with TestClient(create_app(tmp_path / 'invalid.sqlite3')) as client:
        before = client.get('/api/appointments').json()
        response = client.post('/api/assistant/messages', json={'message': 'Move my visit.'})
        assert response.status_code == 502
        assert 'test-value-never-a-real-key' not in response.text
        assert client.get('/api/appointments').json() == before


def test_upstream_errors_are_private_and_do_not_change_appointments(tmp_path, monkeypatch, caplog):
    monkeypatch.setattr(guide, 'configured', lambda: True)

    def fail(*_args):
        raise RuntimeError('Upstream detail with private-key-value')

    monkeypatch.setattr(guide, 'answer', fail)
    with TestClient(create_app(tmp_path / 'errors.sqlite3')) as client:
        before = client.get('/api/appointments').json()
        response = client.post('/api/assistant/messages', json={'message': 'What is my appointment?'})
        assert response.status_code == 502
        assert 'private-key-value' not in response.text
        assert 'private-key-value' not in caplog.text
        assert 'care_guide_internal' in caplog.text
        assert client.get('/api/appointments').json() == before


@pytest.mark.parametrize(('status', 'code', 'expected_reason'), [
    (401, 'invalid_api_key', 'openai_authentication'),
    (403, None, 'openai_permission'),
    (404, 'model_not_found', 'openai_model_access'),
    (404, None, 'openai_resource_not_found'),
    (429, 'insufficient_quota', 'openai_quota'),
    (429, 'api_key_spend_limit_exceeded', 'openai_key_spend_limit'),
    (429, 'credit_balance_exhausted', 'openai_credit_balance'),
    (429, 'project_spend_limit_exceeded', 'openai_project_spend_limit'),
    (429, 'organization_spend_limit_exceeded', 'openai_organization_spend_limit'),
    (429, 'organization_usage_limit_exceeded', 'openai_organization_usage_limit'),
    (429, 'rate_limit_exceeded', 'openai_rate_limit'),
    (400, 'invalid_json_schema', 'openai_request'),
    (500, 'server_error', 'openai_service'),
])
def test_safe_provider_diagnostics_preserve_patient_state_and_hide_secrets(
    tmp_path, monkeypatch, caplog, status, code, expected_reason,
):
    marker = 'private-provider-detail-never-log-this'
    # Model the SDK's documented status/code attributes without importing the
    # entire optional SDK or contacting OpenAI during clinic tests.
    error = RuntimeError(marker)
    error.status_code = status
    error.code = code

    def fail(*_args):
        raise error

    monkeypatch.setattr(guide, 'configured', lambda: True)
    monkeypatch.setattr(guide, 'answer', fail)
    with TestClient(create_app(tmp_path / 'provider-errors.sqlite3')) as client:
        before = client.get('/api/appointments').json()
        response = client.post('/api/assistant/messages', json={'message': 'When is my visit?'})
        assert response.status_code == 502
        assert expected_reason in caplog.text
        assert expected_reason not in response.text
        assert marker not in response.text + caplog.text
        assert client.get('/api/appointments').json() == before


def test_timeout_guidance_does_not_include_private_error_text():
    error = TimeoutError('private-network-detail-never-log-this')
    reason = guide.safe_failure_reason(error)
    assert 'openai_timeout' in reason
    assert str(error) not in reason
