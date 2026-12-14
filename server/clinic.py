"""Persistent synthetic clinic records. No real patient data or payments.

Rescheduling keeps the existing booking until the replacement slot can be
committed in a transaction. Versions and idempotency keys prevent stale or
repeated browser submissions from producing duplicate changes.
"""
from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4


class ClinicError(Exception):
    def __init__(self, message: str, status: int = 409):
        self.status = status
        super().__init__(message)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Clinic:
    def __init__(self, path: str | Path):
        self.path = str(path)
        Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS slots (
                    id TEXT PRIMARY KEY, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
                    provider TEXT NOT NULL, visit_type TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS appointments (
                    id TEXT PRIMARY KEY, slot_id TEXT NOT NULL REFERENCES slots(id),
                    status TEXT NOT NULL CHECK(status IN ('confirmed','cancelled')),
                    confirmation_code TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
                    updated_at TEXT NOT NULL
                );
                CREATE UNIQUE INDEX IF NOT EXISTS one_active_booking_per_slot
                    ON appointments(slot_id) WHERE status = 'confirmed';
                CREATE TABLE IF NOT EXISTS operations (
                    operation_key TEXT PRIMARY KEY, request TEXT NOT NULL, response TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS tasks (
                    id TEXT PRIMARY KEY, request TEXT NOT NULL, status TEXT NOT NULL,
                    created_at TEXT NOT NULL, updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS events (
                    sequence INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT NOT NULL,
                    status TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL
                );
            """)
            slots = [
                ('slot_tue_0930', '2026-12-15T09:30:00-08:00', '2026-12-15T10:30:00-08:00'),
                ('slot_wed_1100', '2026-12-16T11:00:00-08:00', '2026-12-16T12:00:00-08:00'),
                ('slot_thu_0830', '2026-12-17T08:30:00-08:00', '2026-12-17T09:30:00-08:00'),
                ('slot_fri_1000', '2026-12-18T10:00:00-08:00', '2026-12-18T11:00:00-08:00'),
            ]
            db.executemany(
                'INSERT OR IGNORE INTO slots VALUES (?, ?, ?, ?, ?)',
                [(sid, start, end, 'Dr. Morgan Lee', 'dental_cleaning') for sid, start, end in slots],
            )
            # A fixed demo clock makes the scene and evaluation reproducible.
            # Seed once: do not undo a user's demo changes on server restart.
            if not db.execute('SELECT 1 FROM operations WHERE operation_key = ?', ('__seed__',)).fetchone():
                db.execute('INSERT INTO appointments VALUES (?, ?, ?, ?, ?, ?)',
                           ('apt_demo', 'slot_tue_0930', 'confirmed', 'CP-DEMO-001', 1, now()))
                db.execute('INSERT INTO operations VALUES (?, ?, ?)', ('__seed__', '{}', '{}'))

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA foreign_keys = ON')
        try:
            with db:
                yield db
        finally:
            db.close()

    def _slots(self, db) -> list[dict]:
        rows = db.execute("""
            SELECT s.*, a.id AS occupied_by FROM slots s
            LEFT JOIN appointments a ON a.slot_id = s.id AND a.status = 'confirmed'
            ORDER BY s.starts_at
        """).fetchall()
        return [dict(id=r['id'], startsAt=r['starts_at'], endsAt=r['ends_at'],
                     provider=r['provider'], visitType=r['visit_type'],
                     available=r['occupied_by'] is None) for r in rows]

    def slots(self) -> list[dict]:
        with self.connect() as db:
            return self._slots(db)

    def _appointment(self, db, appointment_id: str) -> dict:
        r = db.execute("""
            SELECT a.*, s.starts_at, s.ends_at, s.provider, s.visit_type
            FROM appointments a JOIN slots s ON s.id = a.slot_id WHERE a.id = ?
        """, (appointment_id,)).fetchone()
        if not r:
            raise ClinicError('Appointment not found.', 404)
        return dict(id=r['id'], slotId=r['slot_id'], startsAt=r['starts_at'], endsAt=r['ends_at'],
                    provider=r['provider'], visitType=r['visit_type'], status=r['status'],
                    confirmationCode=r['confirmation_code'], version=r['version'],
                    updatedAt=r['updated_at'])

    def appointment(self, appointment_id: str) -> dict:
        with self.connect() as db:
            return self._appointment(db, appointment_id)

    def _appointments(self, db) -> list[dict]:
        ids = [r[0] for r in db.execute('SELECT id FROM appointments ORDER BY updated_at DESC')]
        return [self._appointment(db, aid) for aid in ids]

    def appointments(self) -> list[dict]:
        with self.connect() as db:
            return self._appointments(db)

    def snapshot(self) -> dict:
        """One read transaction: the verifier sees matching visits and availability."""
        with self.connect() as db:
            db.execute('BEGIN')
            return {'dataMode': 'synthetic', 'appointments': self._appointments(db),
                    'slots': self._slots(db)}

    def change(self, *, operation_key: str, action: str, slot_id: str | None = None,
               appointment_id: str | None = None, expected_version: int | None = None) -> dict:
        """Called by the synthetic provider portal, never by the patient UI.

        The eventual worker must use Notte to operate the provider forms. These
        methods define real state changes in that controlled demo environment.
        """
        if not operation_key or operation_key == '__seed__':
            raise ClinicError('A unique operation key is required.', 422)
        request = json.dumps([action, slot_id, appointment_id, expected_version])
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            existing = db.execute('SELECT request, response FROM operations WHERE operation_key = ?',
                                  (operation_key,)).fetchone()
            if existing:
                if existing['request'] != request:
                    raise ClinicError('This operation key belongs to a different request.')
                return json.loads(existing['response'])
            if action not in ('book', 'reschedule', 'cancel'):
                raise ClinicError('Unknown appointment action.', 422)
            if action != 'book':
                original = self._appointment(db, appointment_id or '')
                if original['status'] != 'confirmed':
                    raise ClinicError('The appointment is no longer active.')
                if original['version'] != expected_version:
                    raise ClinicError('The appointment changed. Refresh before continuing.')
            if action in ('book', 'reschedule'):
                if not db.execute('SELECT 1 FROM slots WHERE id = ?', (slot_id,)).fetchone():
                    raise ClinicError('Appointment slot not found.', 404)
                occupied = db.execute("SELECT id FROM appointments WHERE slot_id = ? AND status = 'confirmed'",
                                      (slot_id,)).fetchone()
                if occupied:
                    raise ClinicError('That appointment time is no longer available.')
            stamp = now()
            code = 'CP-' + uuid4().hex[:10].upper()
            if action == 'book':
                appointment_id = 'apt_' + uuid4().hex[:12]
                db.execute('INSERT INTO appointments VALUES (?, ?, ?, ?, ?, ?)',
                           (appointment_id, slot_id, 'confirmed', code, 1, stamp))
            elif action == 'reschedule':
                # Slot validation and the change happen in the same transaction.
                db.execute('UPDATE appointments SET slot_id = ?, confirmation_code = ?, version = version + 1, updated_at = ? WHERE id = ?',
                           (slot_id, code, stamp, appointment_id))
            else:
                db.execute("UPDATE appointments SET status = 'cancelled', confirmation_code = ?, version = version + 1, updated_at = ? WHERE id = ?",
                           (code, stamp, appointment_id))
            result = self._appointment(db, appointment_id)
            db.execute('INSERT INTO operations VALUES (?, ?, ?)',
                       (operation_key, request, json.dumps(result)))
            return result

    def create_task(self, request: dict) -> dict:
        # Fail closed until a real smol/Notte worker is connected.
        task_id = 'task_' + uuid4().hex[:12]
        stamp = now()
        with self.connect() as db:
            db.execute('INSERT INTO tasks VALUES (?, ?, ?, ?, ?)',
                       (task_id, json.dumps(request), 'needs_attention', stamp, stamp))
            for status, message in [
                ('queued', 'Request received.'),
                ('needs_attention', 'The smol/Notte worker is not connected yet. No appointment was changed.'),
            ]:
                db.execute('INSERT INTO events(task_id, status, message, created_at) VALUES (?, ?, ?, ?)',
                           (task_id, status, message, stamp))
        return self.task(task_id)

    def task(self, task_id: str) -> dict:
        with self.connect() as db:
            r = db.execute('SELECT * FROM tasks WHERE id = ?', (task_id,)).fetchone()
            if not r:
                raise ClinicError('Task not found.', 404)
            return dict(id=r['id'], request=json.loads(r['request']), status=r['status'],
                        createdAt=r['created_at'], updatedAt=r['updated_at'],
                        result=None, traceUrl=None, browserViewerUrl=None)

    def events(self, task_id: str) -> list[dict]:
        self.task(task_id)
        with self.connect() as db:
            rows = db.execute('SELECT * FROM events WHERE task_id = ? ORDER BY sequence', (task_id,)).fetchall()
            return [dict(sequence=r['sequence'], taskId=r['task_id'], status=r['status'],
                         message=r['message'], timestamp=r['created_at']) for r in rows]

