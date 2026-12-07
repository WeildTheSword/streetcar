import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import {
  REMINDERS_KEY,
  cancelAppointmentReminders,
  forgetReminderState,
  syncAppointmentReminders,
} from "../lib/appointmentReminders";

/* 9:00 AM on Dec 7, 2026, in the phone's local time */
const NOW = new Date(2026, 11, 7, 9, 0);
const ADVISOR = { role: "ADVISOR", now: NOW };

/** A row of the dashboard's schedule, which gives only today's clock time. */
const slot = (id, studentName, time) => ({ id, studentId: `s-${id}`, studentName, time });

const stored = async () => JSON.parse((await SecureStore.getItemAsync(REMINDERS_KEY)) ?? "null");

describe("appointment reminders", () => {
  let schedule;
  let cancel;
  let getPermissions;
  let requestPermissions;

  beforeEach(async () => {
    forgetReminderState();
    await SecureStore.deleteItemAsync(REMINDERS_KEY);
    schedule = jest.spyOn(Notifications, "scheduleNotificationAsync").mockImplementation(async (r) => r.identifier);
    cancel = jest.spyOn(Notifications, "cancelScheduledNotificationAsync").mockResolvedValue(undefined);
    getPermissions = jest
      .spyOn(Notifications, "getPermissionsAsync")
      .mockResolvedValue({ granted: true, status: "granted", canAskAgain: true });
    requestPermissions = jest
      .spyOn(Notifications, "requestPermissionsAsync")
      .mockResolvedValue({ granted: true, status: "granted", canAskAgain: true });
  });

  test("schedules a notification 10 minutes before each session still to come today", async () => {
    // Arrange
    const today = [slot("a1", "Morgan Thibodaux", "11:30 AM"), slot("a2", "Riley Boudreaux", "2:00 PM")];

    // Act
    const ids = await syncAppointmentReminders(today, ADVISOR);

    // Assert
    expect(schedule).toHaveBeenCalledTimes(2);
    const first = schedule.mock.calls[0][0];
    expect(first.content.title).toBe("Appointment in 10 minutes");
    expect(first.content.body).toBe("Morgan Thibodaux at 11:30 AM");
    expect(first.trigger.type).toBe(Notifications.SchedulableTriggerInputTypes.DATE);
    expect(first.trigger.date).toEqual(new Date(2026, 11, 7, 11, 20));
    expect(schedule.mock.calls[1][0].trigger.date).toEqual(new Date(2026, 11, 7, 13, 50));
    expect(ids).toEqual(["appointment-reminder-a1", "appointment-reminder-a2"]);
    expect(await stored()).toEqual(ids);
  });

  test("skips a session already within 10 minutes, one that has begun, and one on another day", async () => {
    // Arrange
    const sessions = [
      slot("soon", "Ada Fontenot", "9:08 AM"),
      slot("edge", "Jules Landry", "9:10 AM"),
      slot("begun", "Rae Guidry", "8:45 AM"),
      { id: "tomorrow", studentName: "Sam Hebert", startsAt: new Date(2026, 11, 8, 11, 0).toISOString() },
      slot("later", "Riley Boudreaux", "9:11 AM"),
    ];

    // Act
    await syncAppointmentReminders(sessions, ADVISOR);

    // Assert
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(schedule.mock.calls[0][0].content.body).toBe("Riley Boudreaux at 9:11 AM");
    expect(schedule.mock.calls[0][0].trigger.date).toEqual(new Date(2026, 11, 7, 9, 1));
  });

  test("a reload cancels the reminders it scheduled before, instead of adding duplicates", async () => {
    // Arrange
    await syncAppointmentReminders([slot("a1", "Morgan Thibodaux", "11:30 AM"), slot("a2", "Riley Boudreaux", "2:00 PM")], ADVISOR);
    schedule.mockClear();

    // Act: Morgan's session was cancelled
    await syncAppointmentReminders([slot("a2", "Riley Boudreaux", "2:00 PM")], ADVISOR);

    // Assert
    expect(cancel.mock.calls.map(([id]) => id)).toEqual(["appointment-reminder-a1", "appointment-reminder-a2"]);
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(await stored()).toEqual(["appointment-reminder-a2"]);
  });

  test("does nothing for a student: no permission prompt, nothing scheduled or cancelled", async () => {
    // Arrange
    const today = [slot("a1", "Morgan Thibodaux", "11:30 AM")];

    // Act
    const ids = await syncAppointmentReminders(today, { role: "STUDENT", now: NOW });

    // Assert
    expect(ids).toEqual([]);
    expect(getPermissions).not.toHaveBeenCalled();
    expect(requestPermissions).not.toHaveBeenCalled();
    expect(schedule).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });

  test("asks for permission only when there is something to schedule, and only once", async () => {
    // Arrange
    getPermissions.mockResolvedValue({ granted: false, status: "undetermined", canAskAgain: true });
    requestPermissions.mockResolvedValue({ granted: false, status: "denied", canAskAgain: true });
    await syncAppointmentReminders([slot("past", "Rae Guidry", "8:00 AM")], ADVISOR);
    expect(requestPermissions).not.toHaveBeenCalled();

    // Act
    await syncAppointmentReminders([slot("a1", "Morgan Thibodaux", "11:30 AM")], ADVISOR);
    await syncAppointmentReminders([slot("a1", "Morgan Thibodaux", "11:30 AM")], ADVISOR);

    // Assert
    expect(requestPermissions).toHaveBeenCalledTimes(1);
    expect(schedule).not.toHaveBeenCalled();
  });

  test("signing out cancels the reminders that were scheduled", async () => {
    // Arrange
    await syncAppointmentReminders([slot("a1", "Morgan Thibodaux", "11:30 AM")], ADVISOR);

    // Act
    await cancelAppointmentReminders();

    // Assert
    expect(cancel).toHaveBeenCalledWith("appointment-reminder-a1");
    expect(await stored()).toBeNull();
  });

  test("shows a reminder that arrives while the app is open", async () => {
    // Arrange
    const setHandler = jest.spyOn(Notifications, "setNotificationHandler");

    // Act
    await syncAppointmentReminders([slot("a1", "Morgan Thibodaux", "11:30 AM")], ADVISOR);
    const shown = await setHandler.mock.calls[0][0].handleNotification();

    // Assert
    expect(shown).toMatchObject({ shouldShowBanner: true, shouldShowList: true });
  });
});
