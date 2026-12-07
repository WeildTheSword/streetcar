import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { sameDay, startOf } from "./countdown";

/* A phone notification 10 minutes before each of the advisor's sessions today.
   These are local notifications: the phone schedules them itself, so no push
   server is involved and they work in Expo Go. Every time is the phone's local time. */

export const REMINDER_MINUTES = 10;
const REMINDER_MS = REMINDER_MINUTES * 60_000;

/* where the identifiers of the reminders this phone scheduled are kept, so a reload replaces them */
export const REMINDERS_KEY = "streetcar.appointmentReminders";
const ID_PREFIX = "appointment-reminder-";
const CHANNEL = "appointments";

let handlerSet = false;
let askedThisLaunch = false;
/* one sync at a time: the console and the Appointments page can both load at once */
let queue = Promise.resolve();

/** Shows a reminder that arrives while Streetcar is open, instead of dropping it. */
function showWhileOpen() {
  if (handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Whether the phone lets Streetcar notify, asking at most once per launch and only while the answer is still open. */
async function allowed() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Appointments",
      /* the import plugin cannot follow expo-notifications' re-export of this enum; it is there at runtime */
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (askedThisLaunch || current.canAskAgain === false) return false;
  askedThisLaunch = true;
  const answer = await Notifications.requestPermissionsAsync();
  return !!answer.granted;
}

async function storedIds() {
  try {
    const ids = JSON.parse((await SecureStore.getItemAsync(REMINDERS_KEY)) ?? "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

/** Cancels every reminder this phone scheduled before, and forgets them. */
async function cancelStored() {
  for (const id of await storedIds()) {
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  }
  await SecureStore.deleteItemAsync(REMINDERS_KEY).catch(() => {});
}

const timeLabel = (appointment, start) =>
  appointment.time || start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

async function sync(appointments, role, now) {
  if (role !== "ADVISOR") return [];
  showWhileOpen();
  await cancelStored();

  /* today's sessions that start more than 10 minutes from now; one already closer gets no reminder */
  const due = (appointments ?? [])
    .map((a) => ({ a, start: startOf(a, now) }))
    .filter(({ start }) => start && sameDay(start, now) && start.getTime() - now.getTime() > REMINDER_MS);
  if (due.length === 0) return [];
  if (!(await allowed())) return [];

  const ids = [];
  for (const { a, start } of due) {
    const id = await Notifications.scheduleNotificationAsync({
      /* one identifier per appointment, so scheduling it again replaces it rather than adding a second */
      identifier: `${ID_PREFIX}${a.id}`,
      content: {
        title: `Appointment in ${REMINDER_MINUTES} minutes`,
        body: `${a.studentName} at ${timeLabel(a, start)}`,
        data: { appointmentId: a.id, studentId: a.studentId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(start.getTime() - REMINDER_MS),
        ...(Platform.OS === "android" ? { channelId: CHANNEL } : {}),
      },
    });
    ids.push(id);
  }
  await SecureStore.setItemAsync(REMINDERS_KEY, JSON.stringify(ids));
  return ids;
}

/**
 * Replaces the reminders this phone scheduled with one 10 minutes before each of
 * `appointments` that is today and more than 10 minutes away. Only for an advisor.
 * Permission is asked only when there is something to schedule. Resolves to the
 * identifiers scheduled.
 */
export function syncAppointmentReminders(appointments, { role, now = new Date() } = {}) {
  const run = queue.then(() => sync(appointments, role, now));
  queue = run.catch(() => {});
  return run;
}

/** Cancels every reminder this phone scheduled, as on signing out. */
export function cancelAppointmentReminders() {
  const run = queue.then(cancelStored);
  queue = run.catch(() => {});
  return run;
}

/** For tests: start over as if the app had just launched. */
export function forgetReminderState() {
  handlerSet = false;
  askedThisLaunch = false;
  queue = Promise.resolve();
}
