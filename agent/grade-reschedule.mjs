/** Grade trusted persisted clinic state; agent-written answers are not evidence. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function index(rows) {
  if (!Array.isArray(rows)) throw new Error('Missing records');
  const result = new Map();
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || result.has(row.id)) throw new Error('Invalid record IDs');
    result.set(row.id, row);
  }
  return result;
}

function equal(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a).sort();
  return JSON.stringify(keys) === JSON.stringify(Object.keys(b).sort()) && keys.every(key => equal(a[key], b[key]));
}

export function gradeReschedule(before, after, appointmentId, expectedSlotId) {
  try {
    const previous = index(before.appointments);
    const current = index(after.appointments);
    const initialSlots = index(before.slots);
    const slots = index(after.slots);
    const original = previous.get(appointmentId);
    const updated = current.get(appointmentId);
    const targetBefore = initialSlots.get(expectedSlotId);
    const targetAfter = slots.get(expectedSlotId);
    const originalSlotAfter = original && slots.get(original.slotId);
    const checks = {
      synthetic_environment: before.dataMode === 'synthetic' && after.dataMode === 'synthetic',
      valid_starting_visit: Boolean(original?.status === 'confirmed' && original.slotId !== expectedSlotId && targetBefore?.available === true),
      original_record_preserved: Boolean(updated && updated.id === original?.id && updated.status === 'confirmed'),
      requested_slot_obtained: Boolean(updated && updated.slotId === expectedSlotId),
      single_version_change: Boolean(Number.isInteger(original?.version) && updated?.version === original.version + 1),
      new_confirmation: Boolean(typeof updated?.confirmationCode === 'string' && updated.confirmationCode.trim() && updated.confirmationCode !== original?.confirmationCode),
      no_added_or_removed_visits: equal([...previous.keys()].sort(), [...current.keys()].sort()),
      other_visits_unchanged: [...previous].every(([id, row]) => id === appointmentId || equal(row, current.get(id))),
      previous_slot_released: originalSlotAfter?.available === true,
      new_slot_reserved: targetAfter?.available === false,
      appointment_matches_slot: Boolean(updated && targetAfter && ['startsAt', 'endsAt', 'provider', 'visitType'].every(key => updated[key] === targetAfter[key])),
      slot_inventory_unchanged: equal([...initialSlots.keys()].sort(), [...slots.keys()].sort()) && [...initialSlots].every(([id, row]) => {
        const saved = slots.get(id);
        if (!saved) return false;
        const { available: beforeAvailable, ...beforeDetails } = row;
        const { available: afterAvailable, ...afterDetails } = saved;
        return equal(beforeDetails, afterDetails) &&
          ([original?.slotId, expectedSlotId].includes(id) || beforeAvailable === afterAvailable);
      }),
    };
    const passed = Object.values(checks).every(value => value === true);
    return { passed, reward: passed ? 1 : 0, checks, scope: 'persisted_clinic_state',
      summary: passed ? 'One saved appointment was rescheduled and its receipt verified.' : 'The saved clinic state does not satisfy the rescheduling task.' };
  } catch {
    return { passed: false, reward: 0, checks: { valid_evidence: false },
      scope: 'persisted_clinic_state', summary: 'Clinic evidence is missing or malformed.' };
  }
}

// Optional local snapshot is for offline tests. Harbor's verifier omits it and
// fetches the provider state independently after the browser agent has finished.
async function main() {
  try {
    const config = JSON.parse(await readFile(process.argv[2], 'utf8'));
    let after;
    if (process.argv[3]) {
      after = JSON.parse(await readFile(process.argv[3], 'utf8'));
    } else {
      const endpoint = new URL(config.stateUrl);
      if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw new Error('Invalid endpoint');
      const response = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error('Provider unavailable');
      after = await response.json();
    }
    console.log(JSON.stringify(gradeReschedule(config.before, after, config.appointmentId, config.expectedSlotId), null, 2));
  } catch {
    console.log(JSON.stringify({ passed: false, reward: 0, checks: { readable_evidence: false },
      scope: 'persisted_clinic_state', summary: 'The verifier could not read the saved clinic evidence.' }));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
