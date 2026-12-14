import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { ReactNode } from 'react';
import SceneErrorBoundary from './SceneErrorBoundary';
import MiraAvatar from './MiraAvatar';
import { CARE_GUIDE } from './careGuide';
import { API, api, HttpError, type Appointment, type CareRecord, type Health, type Patient, type Slot, type Task, type TaskEvent, type TaskRequest } from './api';
import type { NurseAnchor } from '../../contracts/api';

const ClinicScene = lazy(() => import('./ClinicScene'));

type Page = 'reception' | 'appointments' | 'records' | 'activity';
type DataKey = 'health' | 'patient' | 'appointments' | 'slots' | 'records';

interface DataState {
  health: Health | null;
  patient: Patient | null;
  appointments: Appointment[];
  slots: Slot[];
  records: CareRecord[];
}

interface ChatMessage {
  id: string;
  role: 'patient' | 'guide' | 'notice';
  text: string;
}

const initialData: DataState = {
  health: null,
  patient: null,
  appointments: [],
  slots: [],
  records: [],
};

const sections: { id: Page; label: string; icon: string; anchor: NurseAnchor }[] = [
  { id: 'reception', label: 'Reception', icon: 'home', anchor: 'reception' },
  { id: 'appointments', label: 'Appointments', icon: 'calendar', anchor: 'appointments' },
  { id: 'records', label: 'My records', icon: 'folder', anchor: 'records' },
  { id: 'activity', label: 'Activity', icon: 'activity', anchor: 'confirmation' },
];

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected connection error occurred.';
}

function formatWhen(value: string, timezone: string): { day: string; time: string } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { day: 'Date unavailable', time: '' };
  try {
    return {
      day: new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: timezone,
      }).format(date),
      time: new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: timezone,
      }).format(date),
    };
  } catch {
    return { day: 'Patient timezone unavailable', time: '' };
  }
}

function formatRange(startsAt: string, endsAt: string, timezone: string): string {
  const start = formatWhen(startsAt, timezone);
  const end = formatWhen(endsAt, timezone);
  return `${start.day} · ${start.time}${end.time ? `–${end.time}` : ''}`;
}

function formatDayNumber(value: string, timezone: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-US', { day: '2-digit', timeZone: timezone }).format(date);
}

function formatWeekday(value: string, timezone: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: timezone }).format(date);
}

function formatTimestamp(value: string, timezone: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Time unavailable';
  try {
    return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(date);
  } catch {
    return 'Patient timezone unavailable';
  }
}

function overlaps(startA: string, endA: string, startB: string, endB: string): boolean {
  const a = new Date(startA).getTime();
  const b = new Date(endA).getTime();
  const c = new Date(startB).getTime();
  const d = new Date(endB).getTime();
  return Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d) && a < d && c < b;
}

function detectWebGLIssue(): string {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!context) return 'WebGL is unavailable on this device.';
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return '';
  } catch {
    return 'WebGL could not be initialized in this browser.';
  }
}

function Icon({ name }: { name: string }) {
  const common = { width: 19, height: 19, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  const paths: Record<string, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    folder: <><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M3 10h18" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.7 8.7 0 0 1-3.6-.8L4 20l1.2-3.4A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7z" /><path d="M8 12h.01M12 12h.01M16 12h.01" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    simple: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 4v5" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9a7 7 0 0 1 11.8-2L20 12M4 12l2.7 5a7 7 0 0 0 11.8-2" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  };
  return <svg {...common}>{paths[name] ?? paths.check}</svg>;
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}

export default function App() {
  const [initialSceneError] = useState(() => detectWebGLIssue());
  const [data, setData] = useState<DataState>(initialData);
  const [dataErrors, setDataErrors] = useState<Partial<Record<DataKey, string>>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState<Page>('reception');
  const [simpleMode, setSimpleMode] = useState(Boolean(initialSceneError));
  const [reducedMotion, setReducedMotion] = useState(false);
  const [sceneError, setSceneError] = useState(initialSceneError);
  const [sceneAttempt, setSceneAttempt] = useState(0);
  const [showNurse, setShowNurse] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatError, setChatError] = useState('');
  const [action, setAction] = useState<'book' | 'reschedule'>('book');
  const [selectedAppointment, setSelectedAppointment] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedSlotError, setSelectedSlotError] = useState('');
  const [instruction, setInstruction] = useState('');
  const [taskSending, setTaskSending] = useState(false);
  const [taskError, setTaskError] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskEvents, setTaskEvents] = useState<Record<string, TaskEvent[]>>({});
  const [streamErrors, setStreamErrors] = useState<Record<string, string>>({});
  const [refreshingTasks, setRefreshingTasks] = useState<Record<string, boolean>>({});
  const subscriptions = useRef(new Map<string, EventSource>());
  const endedTaskIds = useRef(new Set<string>());
  const automaticRecoveries = useRef(new Set<string>());
  const lastEventSequence = useRef(new Map<string, number>());
  const recoveryInFlight = useRef(new Set<string>());
  const recoveredTerminalTasks = useRef(new Set<string>());
  const verifiedConfirmations = useRef(new Set<string>());
  const chatPanelRef = useRef<HTMLElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatReturnFocus = useRef<HTMLElement | null>(null);
  const patient = data.patient;
  const timezone = patient?.timezone ?? 'America/Los_Angeles';
  const assistantConnection = data.health
    ? data.health.assistantConnected ? 'Connected' : 'Connection pending'
    : isLoading ? 'Checking connection' : 'Status unavailable';

  const refreshSchedule = useCallback(async () => {
    const [appointmentsResult, slotsResult] = await Promise.allSettled([
      api.appointments(),
      api.slots(),
    ]);

    setData((current) => ({
      ...current,
      ...(appointmentsResult.status === 'fulfilled' ? { appointments: appointmentsResult.value } : {}),
      ...(slotsResult.status === 'fulfilled' ? { slots: slotsResult.value } : {}),
    }));
    setDataErrors((current) => ({
      ...current,
      appointments: appointmentsResult.status === 'rejected' ? errorText(appointmentsResult.reason) : undefined,
      slots: slotsResult.status === 'rejected' ? errorText(slotsResult.reason) : undefined,
    }));

  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    const load = async <T,>(key: DataKey, request: () => Promise<T>, apply: (value: T) => void) => {
      try {
        const value = await request();
        apply(value);
        setDataErrors((current) => ({ ...current, [key]: undefined }));
      } catch (error) {
        setDataErrors((current) => ({ ...current, [key]: errorText(error) }));
      }
    };

    await Promise.all([
      load('health', api.health, (health) => setData((current) => ({ ...current, health }))),
      load('patient', api.patient, (patientData) => setData((current) => ({ ...current, patient: patientData }))),
      load('appointments', api.appointments, (appointments) => setData((current) => ({ ...current, appointments }))),
      load('slots', api.slots, (slots) => setData((current) => ({ ...current, slots }))),
      load('records', api.records, (records) => setData((current) => ({ ...current, records }))),
    ]);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!chatOpen) return;
    const panel = chatPanelRef.current;
    const returnTarget = chatReturnFocus.current;
    chatInputRef.current?.focus();
    if (window.matchMedia('(max-width: 760px)').matches) {
      panel?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setChatOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (returnTarget?.isConnected) returnTarget.focus();
      chatReturnFocus.current = null;
    };
  }, [chatOpen, reducedMotion]);

  const recoverTaskStatus = useCallback(async (taskId: string) => {
    if (recoveryInFlight.current.has(taskId)) return;
    recoveryInFlight.current.add(taskId);
    setRefreshingTasks((current) => ({ ...current, [taskId]: true }));
    try {
      const recovered = await api.task(taskId);
      if (recovered.status === 'confirmed' || recovered.status === 'needs_attention' || recovered.status === 'failed') {
        recoveredTerminalTasks.current.add(taskId);
      }
      setTasks((current) => current.map((task) => task.id === taskId ? recovered : task));
      if (recovered.status === 'confirmed' && recovered.result && !verifiedConfirmations.current.has(taskId)) {
        verifiedConfirmations.current.add(taskId);
        await refreshSchedule();
      }
    } catch (error) {
      setStreamErrors((current) => ({ ...current, [taskId]: `Could not recover the latest task status: ${errorText(error)}` }));
    } finally {
      recoveryInFlight.current.delete(taskId);
      setRefreshingTasks((current) => ({ ...current, [taskId]: false }));
    }
  }, [refreshSchedule]);

  const taskIds = tasks.map((task) => task.id).join('|');
  useEffect(() => {
    for (const task of tasks) {
      if (endedTaskIds.current.has(task.id)) continue;
      if (subscriptions.current.has(task.id)) continue;
      const source = new EventSource(API.events(task.id));
      subscriptions.current.set(task.id, source);
      source.addEventListener('task', (event: Event) => {
        try {
          const taskEvent = JSON.parse((event as MessageEvent<string>).data) as TaskEvent;
          if (taskEvent.taskId !== task.id) {
            setStreamErrors((current) => ({ ...current, [task.id]: 'The task stream returned an event for a different request.' }));
            return;
          }
          const previousSequence = lastEventSequence.current.get(task.id) ?? -1;
          if (taskEvent.sequence <= previousSequence) return;
          lastEventSequence.current.set(task.id, taskEvent.sequence);
          setTaskEvents((current) => {
            const existing = current[task.id] ?? [];
            if (existing.some((item) => item.sequence === taskEvent.sequence)) return current;
            return { ...current, [task.id]: [...existing, taskEvent].sort((a, b) => a.sequence - b.sequence) };
          });
          setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: taskEvent.status, updatedAt: taskEvent.timestamp } : item));
          if (taskEvent.status === 'confirmed') void recoverTaskStatus(task.id);
        } catch (error) {
          setStreamErrors((current) => ({ ...current, [task.id]: `Could not read the task event: ${errorText(error)}` }));
        }
      });
      source.addEventListener('end', () => {
        source.close();
        endedTaskIds.current.add(task.id);
        if (subscriptions.current.get(task.id) === source) subscriptions.current.delete(task.id);
        if (!recoveredTerminalTasks.current.has(task.id)) void recoverTaskStatus(task.id);
      });
      source.onerror = () => {
        setStreamErrors((current) => ({ ...current, [task.id]: 'The live task update stream is unavailable. The request status shown is the last status received.' }));
        if (!automaticRecoveries.current.has(task.id)) {
          automaticRecoveries.current.add(task.id);
          void recoverTaskStatus(task.id);
        }
        if (source.readyState === EventSource.CLOSED) {
          source.close();
          endedTaskIds.current.add(task.id);
          if (subscriptions.current.get(task.id) === source) subscriptions.current.delete(task.id);
        }
      };
    }
    // Task IDs only: status updates do not restart streams; endedTaskIds blocks replay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskIds, recoverTaskStatus]);

  useEffect(() => () => {
    for (const source of subscriptions.current.values()) source.close();
    subscriptions.current.clear();
  }, []);

  const anchor = sections.find((section) => section.id === page)?.anchor ?? 'reception';

  const handleSceneFailure = useCallback((error: Error) => {
    setSceneError(error.message);
    setSimpleMode(true);
  }, []);

  const upcomingAppointments = useMemo(() => {
    const clock = data.health?.demoClock ? new Date(data.health.demoClock).getTime() : Date.now();
    return data.appointments
      .filter((appointment) => appointment.status === 'confirmed' && new Date(appointment.startsAt).getTime() >= clock)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  }, [data.appointments, data.health?.demoClock]);

  const freeSlots = useMemo(() => data.slots
    .filter((slot) => slot.available)
    .filter((slot) => {
      const clashesWithCalendar = patient?.calendarEvents.some((event) => overlaps(slot.startsAt, slot.endsAt, event.startsAt, event.endsAt));
      const clashesWithAppointment = data.appointments.some((appointment) =>
        appointment.status === 'confirmed'
        && !(action === 'reschedule' && appointment.id === selectedAppointment)
        && overlaps(slot.startsAt, slot.endsAt, appointment.startsAt, appointment.endsAt),
      );
      return !clashesWithCalendar && !clashesWithAppointment;
    }), [data.appointments, data.slots, patient, action, selectedAppointment]);

  useEffect(() => {
    if (selectedSlot && !freeSlots.some((slot) => slot.id === selectedSlot)) {
      setSelectedSlot('');
      setSelectedSlotError('Your selected time is no longer available. Choose another time or continue without a preference.');
    }
  }, [freeSlots, selectedSlot]);

  const openChat = () => {
    chatReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setShowNurse(true);
    setChatOpen(true);
  };

  const retryScene = () => {
    const issue = detectWebGLIssue();
    if (issue) {
      setSceneError(issue);
      setSimpleMode(true);
      return;
    }
    setSceneError('');
    setSceneAttempt((current) => current + 1);
    setSimpleMode(false);
  };

  const toggleView = () => {
    if (sceneError) {
      retryScene();
      return;
    }
    setSimpleMode((current) => !current);
  };

  const navigate = (nextPage: Page) => {
    setPage(nextPage);
    setChatError('');
  };

  const beginTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTaskError('');
    if (!instruction.trim()) {
      setTaskError('Add a short instruction so the care team knows what you need.');
      return;
    }
    if (action === 'reschedule' && !selectedAppointment) {
      setTaskError('Choose an appointment to reschedule.');
      return;
    }
    if (selectedSlot && !freeSlots.some((slot) => slot.id === selectedSlot)) {
      setSelectedSlot('');
      setSelectedSlotError('That time is no longer available. Choose another time before sending your request.');
      return;
    }
    const body: TaskRequest = {
      action,
      instruction: instruction.trim(),
      ...(action === 'reschedule' ? { appointmentId: selectedAppointment } : {}),
      ...(selectedSlot ? { preferredSlotId: selectedSlot } : {}),
    };
    setTaskSending(true);
    try {
      const created = await api.createTask(body);
      setTasks((current) => [created, ...current.filter((task) => task.id !== created.id)]);
      setInstruction('');
      setSelectedSlot('');
      setSelectedSlotError('');
      setPage('activity');
    } catch (error) {
      setTaskError(error instanceof HttpError && error.status < 500
        ? `The API rejected your request: ${errorText(error)}`
        : 'Connection failed while sending the request. We could not verify whether it was received, and it was not retried. Check Activity before submitting again.');
    } finally {
      setTaskSending(false);
    }
  };

  const sendChat = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = chatText.trim();
    if (!message || chatSending) return;
    setChatError('');
    setChatMessages((current) => [...current, { id: crypto.randomUUID(), role: 'patient', text: message }]);
    setChatText('');
    setChatSending(true);
    try {
      const reply = await api.assistant(message);
      setChatMessages((current) => [...current, { id: crypto.randomUUID(), role: 'guide', text: reply.message }]);
      if (reply.navigateTo) {
        const target = sections.find((section) => section.anchor === reply.navigateTo);
        if (target) setPage(target.id);
      }
      if (reply.task) {
        setTasks((current) => [reply.task!, ...current.filter((task) => task.id !== reply.task!.id)]);
      }
    } catch (error) {
      const text = errorText(error);
      if (text.startsWith('503:')) {
        setChatError('The AI care guide connection is pending. Your message was not answered; please try again later.');
      } else {
        setChatError(`The care guide could not be reached: ${text}`);
      }
    } finally {
      setChatSending(false);
    }
  };

  const activeAppointment = upcomingAppointments[0];
  const appClasses = ['app', simpleMode ? 'simple-mode' : '', chatOpen ? 'chat-open' : ''].filter(Boolean).join(' ');

  return (
    <main className={appClasses}>
      {!simpleMode && (
        <div className="scene-layer" aria-hidden="true">
          <Suspense fallback={<div className="scene-loading-placeholder" />}>
            <SceneErrorBoundary key={sceneAttempt} onError={handleSceneFailure}>
              <ClinicScene anchor={anchor} reducedMotion={reducedMotion} onFailure={handleSceneFailure} />
            </SceneErrorBoundary>
          </Suspense>
        </div>
      )}
      {simpleMode && (
        <div className="simple-backdrop" aria-hidden="true">
          <div className="simple-window simple-window-left" />
          <div className="simple-window simple-window-center" />
          <div className="simple-room-board"><i /><i /><i /></div>
          <div className="simple-shelf"><i /><i /><i /><i /></div>
          <div className="simple-reception-desk"><span /></div>
          <div className="simple-plant simple-plant-left"><i /><i /><i /></div>
          <div className="simple-plant simple-plant-right"><i /><i /><i /></div>
        </div>
      )}

      <header className="topbar">
        <button className="brand" onClick={() => navigate('reception')} aria-label="CarePilot home">
          <span className="brand-mark"><span /></span>
          <span className="brand-copy"><strong>carepilot</strong><small>YOUR CARE, IN GOOD HANDS</small></span>
        </button>
        <LayoutGroup id="carepilot-navigation">
          <nav className="primary-nav" aria-label="Main navigation">
            {sections.map((section) => (
              <motion.button
                key={section.id}
                className={`nav-item ${page === section.id ? 'active' : ''}`}
                onClick={() => navigate(section.id)}
                aria-current={page === section.id ? 'page' : undefined}
                whileTap={reducedMotion ? undefined : { scale: 0.98 }}
              >
                <Icon name={section.icon} /><span>{section.label}</span>
                {page === section.id && <motion.i className="nav-indicator" layoutId="active-nav-indicator" transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }} />}
              </motion.button>
            ))}
          </nav>
        </LayoutGroup>
        <div className="topbar-actions">
          <button className="chat-nav-button" onClick={() => chatOpen ? setChatOpen(false) : openChat()} aria-label={chatOpen ? `Close ${CARE_GUIDE.name} chat` : `Open ${CARE_GUIDE.name} chat`} aria-expanded={chatOpen}>
            <Icon name="chat" /><span>{CARE_GUIDE.name}</span>
          </button>
          <button className="view-toggle" onClick={toggleView} aria-pressed={simpleMode} aria-label={sceneError ? 'Retry 3D clinic view' : simpleMode ? 'Switch to 3D view' : 'Switch to Simple view'}>
            <Icon name="simple" /><span>{sceneError ? 'Retry 3D' : simpleMode ? '3D view' : 'Simple view'}</span>
          </button>
          <span className={`connection-pill ${data.health?.status === 'ok' ? 'is-live' : 'is-pending'}`}>
            <i />{data.health?.status === 'ok' ? 'API online' : isLoading ? 'Connecting' : 'API offline'}
          </span>
        </div>
      </header>

      <div className="experience">
        <aside className="left-rail">
          <div className="rail-intro">
            <span className="eyebrow">YOUR CARE SPACE</span>
            <h1>{page === 'reception' ? <>A little more<br />care, every step.</> : page === 'appointments' ? <>Your time,<br />well looked after.</> : page === 'records' ? <>Everything in<br />its right place.</> : <>A clear view<br />of what’s next.</>}</h1>
            <p>{patient ? `Welcome in, ${patient.name.split(' ')[0]}.` : 'Welcome to your care space.'}</p>
          </div>

          <div className="room-nav" aria-label="Explore the clinic">
            <span className="eyebrow">YOUR VISIT</span>
            {sections.map((section, index) => (
              <button key={section.id} className={`room-link ${page === section.id ? 'selected' : ''}`} onClick={() => navigate(section.id)}>
                <span className="room-number">0{index + 1}</span><span>{section.label}</span><span className="room-line" />
              </button>
            ))}
          </div>

          <div className="rail-status">
            <div className="status-icon"><Icon name={data.health?.workerConnected ? 'check' : 'clock'} /></div>
            <div>
              <strong>{data.health ? data.health.workerConnected ? 'Care team connected' : 'Care team connection pending' : isLoading ? 'Checking clinic connections' : 'Clinic connection status unavailable'}</strong>
              <span>{data.health ? data.health.workerConnected ? 'Requests can be processed.' : 'Requests are recorded for follow-up.' : 'Connection status is supplied by the live API.'}</span>
            </div>
          </div>
          {!showNurse && <button className="guide-restore-inline" onClick={() => setShowNurse(true)}>Bring back your AI care guide</button>}
        </aside>

        <section className="content-panel" aria-live="polite">
          <div className="panel-topline">
            <span className="location-label"><span className="location-dot" />{sections.find((section) => section.id === page)?.label}</span>
            <button className="icon-button refresh-button" onClick={() => void loadData()} aria-label="Refresh live clinic data" disabled={isLoading}><Icon name="refresh" /></button>
          </div>
          {Object.values(dataErrors).some(Boolean) && (
            <div className="inline-alert" role="status">
              <span>Some live clinic information couldn’t be loaded.</span>
              <button onClick={() => void loadData()}>Try again</button>
            </div>
          )}
          {sceneError && <div className="inline-alert scene-fallback-alert" role="status"><span>3D is unavailable. The clinic controls are running in Simple view.</span><button onClick={retryScene}>Try 3D again</button></div>}
          {isLoading && <div className="loading-line"><span /> Loading live clinic information…</div>}
          <motion.div
            key={page}
            className="page-content"
            initial={reducedMotion ? false : { opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
              {page === 'reception' && (
                <Reception
                  patient={patient}
                  appointment={activeAppointment}
                  timezone={timezone}
                  appointmentError={dataErrors.appointments}
                  onBook={() => { setAction('book'); setPage('appointments'); }}
                  onReschedule={() => { setAction('reschedule'); setPage('appointments'); }}
                  onActivity={() => navigate('activity')}
                />
              )}
              {page === 'appointments' && (
                <AppointmentsPage
                  appointments={data.appointments}
                  events={patient?.calendarEvents ?? []}
                  slots={data.slots}
                  timezone={timezone}
                  freeSlots={freeSlots}
                  selectedAppointment={selectedAppointment}
                  setSelectedAppointment={setSelectedAppointment}
                  selectedSlot={selectedSlot}
                  setSelectedSlot={setSelectedSlot}
                  action={action}
                  setAction={setAction}
                  instruction={instruction}
                  setInstruction={setInstruction}
                  onSubmit={beginTask}
                  sending={taskSending}
                  taskError={taskError}
                  dataErrors={dataErrors}
                  workerConnected={data.health?.workerConnected}
                  selectedSlotError={selectedSlotError}
                  clearSelectedSlotError={() => setSelectedSlotError('')}
                />
              )}
              {page === 'records' && <RecordsPage patient={patient} records={data.records} error={dataErrors.records} />}
              {page === 'activity' && <ActivityPage
                tasks={tasks}
                events={taskEvents}
                streamErrors={streamErrors}
                workerConnected={data.health?.workerConnected}
                timezone={timezone}
                refreshingTasks={refreshingTasks}
                onRefreshTask={(taskId) => void recoverTaskStatus(taskId)}
              />}
          </motion.div>
        </section>

        <div className="scene-caption" aria-hidden="true"><span>01</span><i />A calmer kind of care</div>
      </div>

      {!chatOpen && <div className="guide-controls">
        {showNurse ? (
          <div className="guide-badge">
            <MiraAvatar size="badge" />
            <span><b>{CARE_GUIDE.name}</b><small>{assistantConnection}</small></span>
            <button className="icon-button guide-dismiss" onClick={() => setShowNurse(false)} aria-label="Dismiss AI care guide"><Icon name="close" /></button>
          </div>
        ) : (
          <button className="restore-guide" onClick={() => setShowNurse(true)}>Bring back Mira</button>
        )}
        <button className="chat-launch" onClick={openChat} aria-label={`Open chat with ${CARE_GUIDE.name}`}>
          <MiraAvatar size="launcher" />
          <span className="chat-launch-copy"><strong>Chat with {CARE_GUIDE.name}</strong><small>{CARE_GUIDE.role}</small></span>
        </button>
      </div>}

      <AnimatePresence>
        {chatOpen && (
          <motion.aside ref={chatPanelRef} className="chat-panel" initial={reducedMotion ? false : { opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reducedMotion ? undefined : { opacity: 0, y: 10 }} transition={{ duration: reducedMotion ? 0 : 0.18 }} aria-label="AI care guide chat" role="dialog" aria-modal="true">
            <div className="chat-header">
              <MiraAvatar size="chat" />
              <span className="chat-identity"><strong>{CARE_GUIDE.name}</strong><small>{CARE_GUIDE.role}</small><small className="chat-connection">{`Text chat · ${assistantConnection.toLowerCase()}`}</small></span>
              <button className="icon-button" onClick={() => setChatOpen(false)} aria-label="Close chat"><Icon name="close" /></button>
            </div>
            <div className="chat-messages" aria-live="polite">
              {chatMessages.length === 0 && <div className="chat-welcome"><MiraAvatar size="message" /><span><strong>Hi, I’m {CARE_GUIDE.name}, your {CARE_GUIDE.role}.</strong><p>I can help you find appointment details and navigate your care space.</p></span></div>}
              {chatMessages.map((message) => (
                <div key={message.id} className={`chat-message ${message.role}`}>
                  {message.role === 'guide' && <MiraAvatar size="message" />}
                  <span className="chat-message-text">{message.text}</span>
                </div>
              ))}
              {chatSending && <div className="chat-message guide"><MiraAvatar size="message" /><span className="chat-message-text"><span className="typing-indicator"><i /><i /><i /></span></span></div>}
              {chatError && <p className="chat-error" role="alert">{chatError}</p>}
            </div>
            <form className="chat-form" onSubmit={sendChat}>
              <label className="sr-only" htmlFor="chat-input">Message your AI care guide</label>
              <input ref={chatInputRef} id="chat-input" value={chatText} onChange={(event) => setChatText(event.target.value)} placeholder="Write a message…" maxLength={1000} />
              <button className="send-button" type="submit" disabled={!chatText.trim() || chatSending} aria-label="Send message"><Icon name="arrow" /></button>
            </form>
            <p className="chat-footnote">For appointment administration only · no medical advice</p>
          </motion.aside>
        )}
      </AnimatePresence>

      <footer className="page-footer"><span>CarePilot · fictional patient demo</span><span>Not for real health information</span></footer>
    </main>
  );
}

function Reception({
  patient, appointment, timezone, appointmentError, onBook, onReschedule, onActivity,
}: {
  patient: Patient | null;
  appointment: Appointment | undefined;
  timezone: string;
  appointmentError?: string;
  onBook: () => void;
  onReschedule: () => void;
  onActivity: () => void;
}) {
  return (
    <div className="reception-content">
      <Card className="welcome-card">
        <span className="eyebrow">WELCOME TO YOUR VISIT</span>
        <h2>{patient ? `Good to see you, ${patient.name.split(' ')[0]}.` : 'Your care, made a little easier.'}</h2>
        <p>Take a breath. Your appointments and care details are all in one calm place.</p>
        <div className="welcome-actions">
          <button className="button-primary" onClick={onBook}><Icon name="plus" />Book an appointment</button>
          <button className="button-secondary" onClick={onReschedule}>Reschedule a visit<Icon name="arrow" /></button>
        </div>
      </Card>

      <Card className="next-card">
        <div className="card-heading"><span className="eyebrow">UP NEXT</span><button className="text-link" onClick={onActivity}>View activity <Icon name="arrow" /></button></div>
        {appointment ? (
          <>
            <div className="appointment-date"><span className="date-icon"><Icon name="calendar" /></span><div><strong>{formatWhen(appointment.startsAt, timezone).day}</strong><span>{formatWhen(appointment.startsAt, timezone).time} · {appointment.provider}</span></div></div>
            <div className="visit-type"><span className="visit-dot" />Dental cleaning <span className="confirmed-tag"><Icon name="check" />Confirmed</span></div>
          </>
        ) : (
          <div className="empty-next"><span className="empty-icon"><Icon name="calendar" /></span><p>{appointmentError ? `Appointment list couldn’t load: ${appointmentError}` : 'No upcoming appointments are currently listed by the clinic.'}</p></div>
        )}
      </Card>

      <div className="reassurance"><span className="reassurance-mark">✳</span><span><strong>Here for the little details.</strong><small>We’ll help keep your plans clear and organized.</small></span></div>
    </div>
  );
}

function AppointmentsPage({
  appointments, events, slots, timezone, freeSlots, selectedAppointment, setSelectedAppointment,
  selectedSlot, setSelectedSlot, action, setAction, instruction, setInstruction, onSubmit, sending, taskError, dataErrors,
  workerConnected, selectedSlotError, clearSelectedSlotError,
}: {
  appointments: Appointment[];
  events: Patient['calendarEvents'];
  slots: Slot[];
  timezone: string;
  freeSlots: Slot[];
  selectedAppointment: string;
  setSelectedAppointment: (value: string) => void;
  selectedSlot: string;
  setSelectedSlot: (value: string) => void;
  action: 'book' | 'reschedule';
  setAction: (value: 'book' | 'reschedule') => void;
  instruction: string;
  setInstruction: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  sending: boolean;
  taskError: string;
  dataErrors: Partial<Record<DataKey, string>>;
  workerConnected: boolean | undefined;
  selectedSlotError: string;
  clearSelectedSlotError: () => void;
}) {
  const confirmed = appointments.filter((appointment) => appointment.status === 'confirmed').sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return (
    <div className="appointments-content">
      <div className="section-heading"><span className="eyebrow">YOUR SCHEDULE</span><h2>Appointments</h2><p>Plan a visit around the things you already have going on.</p></div>
      <div className="appointment-layout">
        <div className="schedule-column">
          <Card>
            <div className="card-heading"><h3>Your visits</h3><span className="count-pill">{confirmed.length}</span></div>
            {dataErrors.appointments ? <p className="empty-copy">Appointments couldn’t load: {dataErrors.appointments}</p> : confirmed.length === 0 ? <p className="empty-copy">No confirmed appointments are currently listed by the clinic.</p> : (
              <div className="visit-list">{confirmed.map((appointment) => (
                <article className="visit-row" key={appointment.id}>
                  <span className="visit-date-box"><b>{formatDayNumber(appointment.startsAt, timezone)}</b><small>{formatWeekday(appointment.startsAt, timezone)}</small></span>
                  <span className="visit-info"><strong>Dental cleaning</strong><small>{formatRange(appointment.startsAt, appointment.endsAt, timezone)}</small><small>{appointment.provider}</small></span>
                  <span className="confirmed-tag"><Icon name="check" />Confirmed</span>
                </article>
              ))}</div>
            )}
          </Card>
          <Card className="calendar-card">
            <div className="card-heading"><div><span className="eyebrow">KEEP IN MIND</span><h3>Your calendar</h3></div><span className="soft-icon"><Icon name="calendar" /></span></div>
            {events.length ? <div className="calendar-list">{events.map((event) => <div className="calendar-event" key={event.id}><span className="calendar-dot" /><span><b>{event.title}</b><small>{formatRange(event.startsAt, event.endsAt, timezone)}</small></span></div>)}</div> : <p className="empty-copy">No calendar events were supplied by the patient profile.</p>}
            <div className="calendar-note"><Icon name="check" /><span>Available slots below are checked against these events.</span></div>
          </Card>
          <Card>
            <div className="card-heading"><h3>Available times</h3><span className="count-pill">{freeSlots.length}</span></div>
            {dataErrors.slots ? <p className="empty-copy">Available times couldn’t load: {dataErrors.slots}</p> : freeSlots.length ? (
              <div className="slot-list">{freeSlots.slice(0, 5).map((slot) => (
                <button key={slot.id} className={`slot-chip ${selectedSlot === slot.id ? 'chosen' : ''}`} onClick={() => { setSelectedSlot(selectedSlot === slot.id ? '' : slot.id); clearSelectedSlotError(); }} aria-pressed={selectedSlot === slot.id}>
                  <span>{formatWhen(slot.startsAt, timezone).day}</span><b>{formatWhen(slot.startsAt, timezone).time}</b><small>{slot.provider}</small>
                </button>
              ))}</div>
            ) : <p className="empty-copy">{slots.some((slot) => slot.available) ? 'All available slots conflict with your schedule.' : 'No available slots are currently listed by the clinic.'}</p>}
          </Card>
        </div>

        <Card className="request-card">
          <span className="eyebrow">LET US KNOW</span>
          <h3>{action === 'book' ? 'Request a visit' : 'Find a new time'}</h3>
          <p>Your request is sent to the care team. It isn’t a confirmed appointment until the clinic verifies it.</p>
          <div className="segmented-control" aria-label="Appointment request type">
            <button className={action === 'book' ? 'active' : ''} onClick={() => setAction('book')} type="button">Book</button>
            <button className={action === 'reschedule' ? 'active' : ''} onClick={() => setAction('reschedule')} type="button">Reschedule</button>
          </div>
          <form onSubmit={onSubmit}>
            {action === 'reschedule' && (
              <label className="field-label">Appointment to reschedule
                <select required value={selectedAppointment} onChange={(event) => setSelectedAppointment(event.target.value)}>
                  <option value="">Choose a confirmed appointment</option>
                  {confirmed.map((appointment) => <option key={appointment.id} value={appointment.id}>{formatRange(appointment.startsAt, appointment.endsAt, timezone)}</option>)}
                </select>
                {!confirmed.length && <small className="field-help">There are no confirmed appointments to reschedule.</small>}
              </label>
            )}
            <label className="field-label">How can we help?
              <textarea required value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder={action === 'book' ? 'For example: I’d like to book a dental cleaning on a weekday morning.' : 'Tell us what day or time works better for you.'} rows={4} maxLength={500} />
            </label>
            <label className="field-label">Preferred available time <span className="optional-label">Optional</span>
              <select value={selectedSlot} onChange={(event) => { setSelectedSlot(event.target.value); clearSelectedSlotError(); }}>
                <option value="">No preference yet</option>
                {freeSlots.map((slot) => <option key={slot.id} value={slot.id}>{formatRange(slot.startsAt, slot.endsAt, timezone)} · {slot.provider}</option>)}
              </select>
              <small className="field-help">A preference isn’t a reservation. The clinic confirms the final time.</small>
              {selectedSlotError && <small className="field-error" role="status">{selectedSlotError}</small>}
            </label>
            {taskError && <p className="form-error" role="alert">{taskError}</p>}
            <button className="button-primary submit-request" type="submit" disabled={sending || (action === 'reschedule' && !confirmed.length)}>
              {sending ? <><span className="button-spinner" />Sending request…</> : <>Send request <Icon name="arrow" /></>}
            </button>
          </form>
          <div className="request-footnote"><Icon name="clock" /><span>{workerConnected === undefined ? 'Care team connection status is unavailable. Your request will show its actual task status.' : workerConnected ? 'The care team is connected. Your request will show its actual task status.' : 'Care team connection is pending. Your request will show its actual task status.'}</span></div>
        </Card>
      </div>
    </div>
  );
}

function RecordsPage({ patient, records, error }: { patient: Patient | null; records: CareRecord[]; error?: string }) {
  const policy = records.filter((record) => record.kind === 'clinic_policy');
  return (
    <div className="records-content">
      <div className="section-heading"><span className="eyebrow">YOUR DETAILS</span><h2>My records</h2><p>A simple view of the information shared with this demo clinic.</p></div>
      <div className="records-grid">
        <Card className="insurance-card">
          <div className="records-card-top"><span className="record-icon teal"><Icon name="folder" /></span><span className="eyebrow">INSURANCE</span></div>
          {patient ? <><h3>{patient.insurance.provider}</h3><p>Member ID <strong className="masked-id">{patient.insurance.memberIdMasked}</strong></p><span className="privacy-chip"><Icon name="check" />Masked for privacy</span></> : <p className="empty-copy">Patient record is not available from the API.</p>}
        </Card>
        <Card className="preference-card">
          <div className="records-card-top"><span className="record-icon blue"><Icon name="calendar" /></span><span className="eyebrow">YOUR PREFERENCES</span></div>
          {patient ? <><h3>Visit preferences</h3><p>{patient.preferences.weekdayMornings ? 'Weekday mornings preferred' : 'No preferred visit time supplied'}</p><small>Optional sensitive fields {patient.preferences.shareOptionalSensitiveFields ? 'may be shared' : 'are not shared'}</small></> : <p className="empty-copy">Preferences are not available from the API.</p>}
        </Card>
      </div>
      <Card className="policy-card">
        <div className="card-heading"><div><span className="eyebrow">CLINIC INFORMATION</span><h3>Care and privacy</h3></div><span className="record-icon sand"><Icon name="check" /></span></div>
        {error ? <p className="empty-copy">Clinic policy couldn’t be loaded: {error}</p> : policy.length ? policy.map((record) => <article className="policy-entry" key={record.id}><h4>{record.title}</h4><p>{record.summary}</p></article>) : <p className="empty-copy">No clinic policy was supplied by the API.</p>}
      </Card>
      <p className="synthetic-note"><span>✳</span> This is synthetic demo information. Please don’t enter real health details.</p>
    </div>
  );
}

function ActivityPage({
  tasks, events, streamErrors, workerConnected, timezone, refreshingTasks, onRefreshTask,
}: {
  tasks: Task[];
  events: Record<string, TaskEvent[]>;
  streamErrors: Record<string, string>;
  workerConnected: boolean | undefined;
  timezone: string;
  refreshingTasks: Record<string, boolean>;
  onRefreshTask: (taskId: string) => void;
}) {
  return (
    <div className="activity-content">
      <div className="section-heading"><span className="eyebrow">YOUR REQUESTS</span><h2>Activity</h2><p>Follow each request from the moment it’s sent to its verified outcome.</p></div>
      <div className="task-connection-note"><span className="status-icon"><Icon name={workerConnected ? 'check' : 'clock'} /></span><span><strong>{workerConnected === undefined ? 'Care team integration status unavailable' : workerConnected ? 'Care team integration connected' : 'Care team integration is disconnected'}</strong><small>{workerConnected === undefined ? 'The connection state could not be loaded from the API.' : workerConnected ? 'Task progress will appear as the clinic processes it.' : 'New tasks are currently returned for follow-up; they do not change clinic appointments.'}</small></span></div>
      <SponsorPreview />
      {tasks.length === 0 ? (
        <Card className="activity-empty"><span className="empty-icon large"><Icon name="activity" /></span><h3>No requests yet</h3><p>When you book or reschedule a visit, its real progress will appear here.</p></Card>
      ) : <div className="task-list">{tasks.map((task) => {
        const taskEventList = events[task.id] ?? [];
        const latestMessage = taskEventList[taskEventList.length - 1]?.message;
        const statusLabel = task.status.replaceAll('_', ' ');
        return (
          <Card className={`task-card status-${task.status}`} key={task.id}>
            <div className="task-card-heading">
              <span className={`task-state-icon ${task.status}`}><Icon name={task.status === 'confirmed' ? 'check' : task.status === 'failed' ? 'close' : 'clock'} /></span>
              <span className="task-title"><strong>{task.request.action === 'book' ? 'Appointment request' : task.request.action === 'reschedule' ? 'Reschedule request' : 'Cancellation request'}</strong><small>{formatTimestamp(task.createdAt, timezone)}</small></span>
              <span className={`status-label ${task.status}`}>{statusLabel}</span>
            </div>
            <button className="task-refresh" type="button" onClick={() => onRefreshTask(task.id)} disabled={refreshingTasks[task.id]} aria-label={`Refresh status for ${task.request.action} request`}>
              <Icon name="refresh" />{refreshingTasks[task.id] ? 'Refreshing status…' : 'Refresh status'}
            </button>
            <p className="task-instruction">{task.request.instruction}</p>
            <div className="task-timeline">
              {taskEventList.length ? taskEventList.map((item) => <div className="timeline-entry" key={item.sequence}><span className="timeline-dot" /><div><strong>{item.status.replaceAll('_', ' ')}</strong><p>{item.message}</p><small>{formatTimestamp(item.timestamp, timezone)}</small></div></div>) : <div className="timeline-entry"><span className="timeline-dot" /><div><strong>{statusLabel}</strong><p>{latestMessage ?? 'Waiting for the task event stream.'}</p></div></div>}
            </div>
            {task.status === 'needs_attention' && <div className="attention-note"><strong>Needs attention</strong><span>The request needs follow-up. No appointment was confirmed.</span></div>}
            {task.status === 'failed' && <div className="attention-note"><strong>Request could not be completed</strong><span>The task was not confirmed. Please contact the clinic or try again later.</span></div>}
            {task.status === 'confirmed' && task.result && <div className="receipt"><span className="receipt-check"><Icon name="check" /></span><div><strong>Verified clinic confirmation</strong><span>{task.result.confirmationCode} · {task.result.provider}</span></div><small>{formatTimestamp(task.result.startsAt, timezone)}</small></div>}
            {task.status === 'confirmed' && !task.result && <div className="attention-note"><strong>Confirmation received; receipt unavailable</strong><span>We could not load a verified appointment receipt yet.</span></div>}
            {(task.browserViewerUrl || task.traceUrl) && <div className="task-links">{task.browserViewerUrl && <a href={task.browserViewerUrl} target="_blank" rel="noreferrer">Open browser viewer <Icon name="arrow" /></a>}{task.traceUrl && <a href={task.traceUrl} target="_blank" rel="noreferrer">View task trace <Icon name="arrow" /></a>}</div>}
            {streamErrors[task.id] && <p className="stream-error" role="status">{streamErrors[task.id]}</p>}
          </Card>
        );
      })}</div>}
      {tasks.length > 0 && <p className="session-note">Showing requests sent during this browser session. This list is not a clinic record.</p>}
    </div>
  );
}

const sponsorPreviewStages = [
  {
    name: 'Smol Cloud',
    role: 'Agent runtime',
    detail: 'In a live workflow, the agent would run in an isolated task environment. This preview starts no cloud run.',
  },
  {
    name: 'Notte',
    role: 'Provider portal browser',
    detail: 'In a live workflow, the browser agent would use the clinic portal. This preview opens no browser session.',
  },
  {
    name: 'traceroot',
    role: 'Trace and evaluation',
    detail: 'In a live workflow, run evidence could be captured for review. This preview uploads no trace or result.',
  },
];

function SponsorPreview() {
  const [step, setStep] = useState(-1);
  const isComplete = step === sponsorPreviewStages.length - 1;
  const visibleStages = step >= 0 ? sponsorPreviewStages.slice(0, step + 1) : [];

  const advance = () => {
    setStep((current) => current < 0 || current === sponsorPreviewStages.length - 1 ? 0 : current + 1);
  };

  return (
    <Card className="sponsor-preview">
      <div className="sponsor-preview-heading">
        <div><span className="eyebrow">INTEGRATION WALKTHROUGH</span><h3>How the agent stack would work</h3></div>
        <span className="preview-badge">Preview</span>
      </div>
      <p className="sponsor-preview-copy">Step through the intended roles for Smol Cloud, Notte, and traceroot. This local walkthrough contacts no services and changes no clinic records.</p>
      {visibleStages.length > 0 && (
        <div className="sponsor-preview-steps" aria-live="polite">
          {visibleStages.map((stage, index) => (
            <div className={`sponsor-preview-step${index === step ? ' current' : ''}`} key={stage.name}>
              <span className="sponsor-step-number">{String(index + 1).padStart(2, '0')}</span>
              <div><strong>{stage.name}</strong><small>{stage.role}</small><p>{stage.detail}</p></div>
            </div>
          ))}
        </div>
      )}
      {isComplete && <p className="sponsor-preview-result" role="status">Walkthrough complete. No live task was sent, no sponsor service was contacted, and no appointment was changed.</p>}
      <button className="button-secondary sponsor-preview-button" type="button" onClick={advance}>
        {step < 0 ? 'Start walkthrough' : isComplete ? 'Restart walkthrough' : 'Continue walkthrough'}
      </button>
    </Card>
  );
}
