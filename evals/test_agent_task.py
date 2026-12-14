import json
from pathlib import Path
import subprocess
import tomllib

import pytest
from fastapi.testclient import TestClient

from agent.render_task import render_task
from server.app import create_app
from server.clinic import Clinic


ROOT = Path(__file__).resolve().parents[1]


def grade(tmp_path, before, after):
    config = tmp_path / 'expected.json'
    snapshot = tmp_path / 'after.json'
    config.write_text(json.dumps({'before': before, 'appointmentId': 'apt_demo',
                                 'expectedSlotId': 'slot_thu_0830'}), encoding='utf-8')
    snapshot.write_text(json.dumps(after), encoding='utf-8')
    result = subprocess.run(['node', str(ROOT / 'agent' / 'grade-reschedule.mjs'), str(config), str(snapshot)],
                            check=True, capture_output=True, text=True, timeout=15)
    return json.loads(result.stdout)


@pytest.mark.parametrize('scenario', ['unchanged', 'correct', 'wrong_slot', 'duplicate'])
def test_verifier_requires_actual_saved_change(tmp_path, scenario):
    clinic = Clinic(tmp_path / 'clinic.sqlite3')
    before = clinic.snapshot()
    if scenario != 'unchanged':
        clinic.change(operation_key='move', action='reschedule', appointment_id='apt_demo', expected_version=1,
                      slot_id='slot_fri_1000' if scenario == 'wrong_slot' else 'slot_thu_0830')
    if scenario == 'duplicate':
        clinic.change(operation_key='extra', action='book', slot_id='slot_tue_0930')
    report = grade(tmp_path, before, clinic.snapshot())
    assert report['passed'] is (scenario == 'correct')
    assert report['reward'] == (1 if scenario == 'correct' else 0)


def test_provider_snapshot_is_read_only_and_matches_saved_records(tmp_path):
    with TestClient(create_app(tmp_path / 'snapshot.sqlite3')) as client:
        visits = client.get('/api/appointments').json()
        snapshot = client.get('/clinic/state').json()
        assert snapshot['dataMode'] == 'synthetic'
        assert snapshot['appointments'] == visits
        assert snapshot['slots'] == client.get('/api/slots').json()
        assert snapshot['patient']['calendarEvents']
        assert client.get('/api/appointments').json() == visits


def test_renderer_builds_harbor_task_without_network_or_service_keys(tmp_path, monkeypatch):
    monkeypatch.delenv('NOTTE_API_KEY', raising=False)
    clinic = Clinic(tmp_path / 'render.sqlite3')
    target = render_task(output=tmp_path / 'task', portal_url='https://clinic.example.invalid/clinic',
                         before=clinic.snapshot(), appointment_id='apt_demo', expected_slot_id='slot_thu_0830',
                         instruction='Move my visit to Thursday morning.')
    config = tomllib.loads((target / 'task.toml').read_text(encoding='utf-8'))
    assert config['environment']['mcp_servers'][0]['name'] == 'notte'
    assert '${NOTTE_API_KEY}' in (target / 'task.toml').read_text(encoding='utf-8')
    assert (target / 'tests' / 'grade-reschedule.mjs').read_bytes() == (ROOT / 'agent' / 'grade-reschedule.mjs').read_bytes()
    assert 'separate verifier reads' in (target / 'instruction.md').read_text(encoding='utf-8')
    with pytest.raises(FileExistsError):
        render_task(output=target, portal_url='https://clinic.example.invalid/clinic', before=clinic.snapshot(),
                    appointment_id='apt_demo', expected_slot_id='slot_thu_0830', instruction='Move it.')


def test_renderer_rejects_non_synthetic_or_local_remote_browser_target(tmp_path):
    clinic = Clinic(tmp_path / 'invalid.sqlite3')
    with pytest.raises(ValueError, match='HTTPS'):
        render_task(output=tmp_path / 'bad', portal_url='http://127.0.0.1:8000/clinic', before=clinic.snapshot(),
                    appointment_id='apt_demo', expected_slot_id='slot_thu_0830', instruction='Move it.')
    snapshot = clinic.snapshot()
    snapshot['dataMode'] = 'real'
    with pytest.raises(ValueError, match='synthetic'):
        render_task(output=tmp_path / 'real', portal_url='https://clinic.example.invalid/clinic', before=snapshot,
                    appointment_id='apt_demo', expected_slot_id='slot_thu_0830', instruction='Move it.')
