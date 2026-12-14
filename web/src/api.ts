import {
  API,
  type APIError,
  type Appointment,
  type AssistantReply,
  type CareRecord,
  type Health,
  type Patient,
  type Slot,
  type Task,
  type TaskRequest,
} from '../../contracts/api';

export class HttpError extends Error {
  constructor(readonly status: number, detail: string) {
    super(`${status}: ${detail}`);
    this.name = 'HttpError';
  }
}

export {
  API,
  type Appointment,
  type AssistantReply,
  type CareRecord,
  type Health,
  type Patient,
  type Slot,
  type Task,
  type TaskEvent,
  type TaskRequest,
} from '../../contracts/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let detail: APIError['detail'] = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as APIError;
      if (body.detail !== undefined) detail = body.detail;
    } catch {
      // Keep the HTTP status as the surfaced error if the response isn't JSON.
    }
    const message = Array.isArray(detail) ? detail.map(String).join(', ') : String(detail);
    throw new HttpError(response.status, message);
  }

  return (await response.json()) as T;
}

export const api = {
  health: () => request<Health>(API.health),
  patient: () => request<Patient>(API.patient),
  appointments: () => request<Appointment[]>(API.appointments),
  slots: () => request<Slot[]>(API.slots),
  records: () => request<CareRecord[]>(API.records),
  createTask: (body: TaskRequest) =>
    request<Task>(API.tasks, { method: 'POST', body: JSON.stringify(body) }),
  task: (id: string) => request<Task>(API.task(id)),
  assistant: (message: string) =>
    request<AssistantReply>(API.assistant, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
};
