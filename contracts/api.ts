/** CarePilot API v0.1. Backend owner maintains this file; Copilot consumes it. */
export type TaskAction = 'book' | 'reschedule' | 'cancel';
export type TaskStatus = 'queued' | 'checking' | 'booking' | 'verifying' | 'confirmed' | 'needs_attention' | 'failed';
export type NurseAnchor = 'reception' | 'appointments' | 'records' | 'confirmation';

export interface Appointment {
  id: string;
  slotId: string;
  startsAt: string;
  endsAt: string;
  provider: string;
  visitType: 'dental_cleaning';
  status: 'confirmed' | 'cancelled';
  confirmationCode: string;
  version: number;
  updatedAt: string;
}
export interface Slot {
  id: string;
  startsAt: string;
  endsAt: string;
  provider: string;
  visitType: 'dental_cleaning';
  available: boolean;
}
export interface Patient {
  id: string;
  name: string;
  timezone: string;
  dataMode: 'synthetic';
  insurance: { provider: string; memberIdMasked: string };
  preferences: { weekdayMornings: boolean; shareOptionalSensitiveFields: boolean };
  calendarEvents: { id: string; title: string; startsAt: string; endsAt: string }[];
}
export interface Health {
  service: 'carepilot'; status: 'ok'; apiVersion: '0.1.0'; dataMode: 'synthetic';
  workerConnected: boolean; assistantConnected: boolean; demoClock: string;
}
export interface CareRecord {
  id: string; title: string; kind: 'insurance' | 'clinic_policy'; summary: string;
}
export interface TaskRequest {
  action: TaskAction;
  instruction: string;
  appointmentId?: string | null;
  preferredSlotId?: string | null;
}
export interface Task {
  id: string;
  request: TaskRequest;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  result: Appointment | null;
  traceUrl: string | null;
  browserViewerUrl: string | null;
}
export interface TaskEvent {
  sequence: number; taskId: string; status: TaskStatus; message: string; timestamp: string;
}
export interface AssistantReply {
  message: string;
  navigateTo: NurseAnchor | null;
  task: Task | null;
}
export interface APIError { detail: string | unknown[] }

/** Relative paths; Vite should proxy /api to http://127.0.0.1:8000. */
export const API = {
  health: '/api/health',
  patient: '/api/patient',
  appointments: '/api/appointments',
  slots: '/api/slots',
  records: '/api/records',
  tasks: '/api/tasks',
  task: (id: string) => `/api/tasks/${encodeURIComponent(id)}`,
  events: (id: string) => `/api/tasks/${encodeURIComponent(id)}/events`,
  assistant: '/api/assistant/messages',
} as const;

