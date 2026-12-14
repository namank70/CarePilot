"""CarePilot development API. Bind to loopback; integrations are not connected yet."""
from __future__ import annotations

import html
import json
import logging
from pathlib import Path
from urllib.parse import parse_qs
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse

from server.clinic import Clinic, ClinicError
from server.models import ChatRequest, TaskRequest
from server import guide


def create_app(db_path: str | Path | None = None) -> FastAPI:
    clinic = Clinic(db_path or Path(__file__).resolve().parents[1] / '.data' / 'clinic.sqlite3')
    app = FastAPI(title='CarePilot API', version='0.1.0', description='Synthetic patient and clinic data only. Browser worker integration is pending.')
    app.state.clinic = clinic
    app.add_middleware(CORSMiddleware, allow_origins=['http://localhost:5173', 'http://127.0.0.1:5173'],
                       allow_methods=['GET', 'POST'], allow_headers=['Content-Type'])

    @app.exception_handler(ClinicError)
    async def clinic_error(_request: Request, exc: ClinicError):
        return JSONResponse(status_code=exc.status, content={'detail': str(exc)})

    @app.get('/api/health')
    def health():
        return {'service': 'carepilot', 'status': 'ok', 'apiVersion': '0.1.0', 'dataMode': 'synthetic',
                'workerConnected': False, 'assistantConnected': guide.configured(),
                'demoClock': '2026-12-13T12:00:00-08:00'}

    @app.get('/api/patient')
    def patient():
        return {'id': 'patient_demo', 'name': 'Alex Rivera', 'timezone': 'America/Los_Angeles',
                'dataMode': 'synthetic', 'insurance': {'provider': 'Demo Dental PPO', 'memberIdMasked': 'DEMO-****-4201'},
                'preferences': {'weekdayMornings': True, 'shareOptionalSensitiveFields': False},
                'calendarEvents': [{'id': 'cal_demo', 'title': 'Work meeting',
                                    'startsAt': '2026-12-16T10:30:00-08:00', 'endsAt': '2026-12-16T12:00:00-08:00'}]}

    @app.get('/api/appointments')
    def appointments():
        return clinic.appointments()

    @app.get('/api/slots')
    def slots():
        return clinic.slots()

    @app.get('/api/records')
    def records():
        return [
            {'id': 'record_demo_insurance', 'title': 'Insurance details on file', 'kind': 'insurance',
             'summary': 'Fictional Demo Dental PPO membership. Only the masked member ID is shown in the patient app.'},
            {'id': 'record_demo_policy', 'title': 'Rescheduling policy', 'kind': 'clinic_policy',
             'summary': 'Keep the existing appointment until the new slot can be confirmed. Verify the confirmation after every change.'},
        ]

    @app.post('/api/tasks', status_code=202)
    def create_task(body: TaskRequest):
        if body.appointmentId:
            clinic.appointment(body.appointmentId)
        return clinic.create_task(body.model_dump())

    @app.get('/api/tasks/{task_id}')
    def task(task_id: str):
        return clinic.task(task_id)

    @app.get('/api/tasks/{task_id}/events')
    def events(task_id: str):
        saved = clinic.events(task_id)
        def stream():
            for event in saved:
                yield f"id: {event['sequence']}\nevent: task\ndata: {json.dumps(event)}\n\n"
            yield 'event: end\ndata: {}\n\n'
        return StreamingResponse(stream(), media_type='text/event-stream', headers={'Cache-Control': 'no-cache'})

    @app.post('/api/assistant/messages')
    def assistant(body: ChatRequest):
        if not guide.configured():
            raise HTTPException(503, detail='The OpenAI care-guide integration is not connected yet. Appointment records remain available.')
        try:
            return guide.answer(body.message, {
                'patient': patient(), 'appointments': clinic.appointments(),
                'slots': clinic.slots(), 'records': records(), 'workerConnected': False,
            })
        except Exception as exc:
            # Emit fixed operator guidance only. SDK messages and tracebacks may
            # contain credentials, patient input, headers, or request bodies.
            logging.getLogger('uvicorn.error').warning('AI care guide unavailable: %s', guide.safe_failure_reason(exc))
            raise HTTPException(502, detail='The care guide could not respond. Please try again. Your appointments have not changed.') from None

    def page(title: str, body: str, status: int = 200):
        return HTMLResponse(f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(title)} | Demo Clinic</title>
        <style>body{{font:17px system-ui;background:#f1f7f7;color:#123637;margin:0}}main{{max-width:760px;margin:40px auto;padding:24px}}
        article{{background:white;border:1px solid #c8dcdc;border-radius:16px;padding:24px;margin:18px 0}}
        a{{color:#006e72}}label{{display:block;margin:16px 0 8px}}select,input,button{{font:inherit;padding:12px;border:1px solid #76999a;border-radius:8px}}
        button{{background:#087b7e;color:white;cursor:pointer}}.note{{color:#45696a}}nav a{{margin-right:20px}}</style></head>
        <body><main><p class="note">CarePilot provider portal - synthetic test environment</p><h1>{html.escape(title)}</h1>
        <nav><a href="/clinic">Appointments</a><a href="/clinic/book">Book a visit</a></nav>{body}</main></body></html>''', status_code=status)

    def appointment_card(appointment):
        a = appointment
        controls = '' if a['status'] != 'confirmed' else f'<p><a href="/clinic/appointments/{a["id"]}/reschedule">Reschedule appointment</a></p>'
        return f'''<article><h2>{html.escape(a['provider'])}</h2><p>Dental cleaning: {html.escape(a['startsAt'])}</p>
        <p>Status: <strong>{a['status']}</strong></p><p>Confirmation: <strong>{a['confirmationCode']}</strong></p>{controls}</article>'''

    @app.get('/clinic', response_class=HTMLResponse)
    def clinic_home():
        return page('Your appointments', ''.join(appointment_card(a) for a in clinic.appointments()))

    @app.get('/clinic/state')
    def clinic_state():
        # Read-only evidence for the evaluation verifier, never a mutation API.
        return {**clinic.snapshot(), 'patient': patient()}

    @app.get('/clinic/book', response_class=HTMLResponse)
    def book_form():
        options = ''.join(f'<option value="{s["id"]}">{s["startsAt"]} - {html.escape(s["provider"])}</option>' for s in clinic.slots() if s['available'])
        return page('Book a dental cleaning', f'''<article><form method="post" action="/clinic/book">
        <input type="hidden" name="operation_key" value="{uuid4().hex}"><label for="slot">Available time</label>
        <select id="slot" name="slot_id" required>{options}</select><p><button type="submit">Confirm booking</button></p></form></article>''')

    async def form_data(request: Request):
        if 'application/x-www-form-urlencoded' not in request.headers.get('content-type', ''):
            raise ClinicError('Use the clinic booking form.', 415)
        raw = await request.body()
        if len(raw) > 16384:
            raise ClinicError('Form is too large.', 413)
        return {k: v[-1] for k, v in parse_qs(raw.decode(), keep_blank_values=True).items()}

    @app.post('/clinic/book', response_class=HTMLResponse)
    async def book_submit(request: Request):
        f = await form_data(request)
        try:
            result = clinic.change(operation_key=f.get('operation_key', ''), action='book', slot_id=f.get('slot_id'))
            return page('Booking confirmed', appointment_card(result))
        except ClinicError as exc:
            return page('Booking needs attention', f'<article><p>{html.escape(str(exc))}</p><a href="/clinic/book">Choose another time</a></article>', exc.status)

    @app.get('/clinic/appointments/{appointment_id}/reschedule', response_class=HTMLResponse)
    def reschedule_form(appointment_id: str):
        a = clinic.appointment(appointment_id)
        options = ''.join(f'<option value="{s["id"]}">{s["startsAt"]}</option>' for s in clinic.slots() if s['available'])
        return page('Reschedule appointment', appointment_card(a) + f'''<article><p>Your current appointment stays confirmed until this change succeeds.</p>
        <form method="post" action="/clinic/appointments/{a['id']}/reschedule"><input type="hidden" name="operation_key" value="{uuid4().hex}">
        <input type="hidden" name="expected_version" value="{a['version']}"><label for="slot">New appointment time</label>
        <select id="slot" name="slot_id" required>{options}</select><p><button type="submit">Confirm reschedule</button></p></form></article>''')

    @app.post('/clinic/appointments/{appointment_id}/reschedule', response_class=HTMLResponse)
    async def reschedule_submit(appointment_id: str, request: Request):
        f = await form_data(request)
        try:
            version = int(f.get('expected_version', ''))
            result = clinic.change(operation_key=f.get('operation_key', ''), action='reschedule',
                                   appointment_id=appointment_id, slot_id=f.get('slot_id'), expected_version=version)
            return page('Reschedule confirmed', appointment_card(result))
        except ValueError:
            return page('Change needs attention', '<p>Refresh the appointment before trying again.</p>', 422)
        except ClinicError as exc:
            return page('Change needs attention', f'<article><p>{html.escape(str(exc))}</p><a href="/clinic">Check the current appointment</a></article>', exc.status)

    return app


app = create_app()

