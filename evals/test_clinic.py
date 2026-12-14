from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from server.app import create_app
from server.clinic import Clinic, ClinicError


@pytest.fixture
def clinic(tmp_path):
    return Clinic(tmp_path / 'clinic.sqlite3')


def test_unavailable_replacement_preserves_original(clinic):
    clinic.change(operation_key='other-patient', action='book', slot_id='slot_thu_0830')
    before = clinic.appointment('apt_demo')
    with pytest.raises(ClinicError, match='no longer available'):
        clinic.change(operation_key='failed-change', action='reschedule', appointment_id='apt_demo',
                      slot_id='slot_thu_0830', expected_version=1)
    assert clinic.appointment('apt_demo') == before


def test_successful_reschedule_changes_one_record_and_releases_old_slot(clinic):
    result = clinic.change(operation_key='move-once', action='reschedule', appointment_id='apt_demo',
                           slot_id='slot_thu_0830', expected_version=1)
    assert result['slotId'] == 'slot_thu_0830'
    assert result['version'] == 2
    assert len(clinic.appointments()) == 1
    assert next(s for s in clinic.slots() if s['id'] == 'slot_tue_0930')['available']


def test_retried_submission_is_idempotent_and_stale_update_is_rejected(clinic):
    args = dict(operation_key='retry', action='reschedule', appointment_id='apt_demo',
                slot_id='slot_thu_0830', expected_version=1)
    first = clinic.change(**args)
    assert clinic.change(**args) == first
    with pytest.raises(ClinicError, match='Refresh'):
        clinic.change(operation_key='old-form', action='reschedule', appointment_id='apt_demo',
                      slot_id='slot_fri_1000', expected_version=1)
    assert clinic.appointment('apt_demo') == first


def test_two_simultaneous_bookings_cannot_take_the_same_slot(clinic):
    def book(index):
        try:
            clinic.change(operation_key=f'race-{index}', action='book', slot_id='slot_fri_1000')
            return 'booked'
        except ClinicError:
            return 'unavailable'
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(book, [1, 2]))
    assert sorted(results) == ['booked', 'unavailable']


def test_task_cannot_claim_success_without_worker_or_change_records(tmp_path, monkeypatch):
    monkeypatch.delenv('OPENAI_API_KEY', raising=False)
    app = create_app(tmp_path / 'api.sqlite3')
    with TestClient(app) as client:
        before = client.get('/api/appointments').json()
        response = client.post('/api/tasks', json={'action': 'reschedule', 'appointmentId': 'apt_demo',
                                                  'instruction': 'Move my visit to Thursday morning.'})
        assert response.status_code == 202
        task = response.json()
        assert task['status'] == 'needs_attention' and task['result'] is None
        assert client.get('/api/appointments').json() == before
        stream = client.get(f"/api/tasks/{task['id']}/events")
        assert 'event: end' in stream.text and 'No appointment was changed.' in stream.text
        assert client.post('/api/assistant/messages', json={'message': 'Is it booked?'}).status_code == 503


def test_provider_browser_form_persists_verified_change(tmp_path):
    app = create_app(tmp_path / 'portal.sqlite3')
    with TestClient(app) as client:
        assert client.get('/clinic/appointments/apt_demo/reschedule').status_code == 200
        result = client.post('/clinic/appointments/apt_demo/reschedule', data={
            'operation_key': 'browser-form', 'expected_version': '1', 'slot_id': 'slot_thu_0830'})
        assert result.status_code == 200 and 'Reschedule confirmed' in result.text
        assert client.get('/api/appointments').json()[0]['slotId'] == 'slot_thu_0830'
    restarted = Clinic(tmp_path / 'portal.sqlite3')
    assert restarted.appointment('apt_demo')['slotId'] == 'slot_thu_0830'

