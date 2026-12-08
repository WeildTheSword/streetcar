import { useEffect, useState } from "react";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { advisorSections, advisorShellUser } from "@/components/advisor/advisorNav";
import { SessionsView } from "@/components/advisor/SessionsView";
import { useNow } from "@/hooks/useNow";
import {
  cancelAppointment,
  createAppointment,
  fetchAppointments,
  fetchPerformance,
  fetchStudents,
} from "@/services/advisorService";

const SECTIONS = advisorSections("today");

/**
 * Today > Sessions (/advisor?view=sessions): the advisor's sessions, the old
 * Performance tiles and weekly bars on top and beside them, booking and
 * cancelling. The Performance page stays on disk until Task 13.
 */
export function AdvisorAppointmentsPage() {
  const { session, logout } = useAuth();
  const now = useNow();
  const [appointments, setAppointments] = useState(null);
  const [students, setStudents] = useState([]);
  const [performance, setPerformance] = useState(null);
  const [performanceError, setPerformanceError] = useState(null);
  const [error, setError] = useState(null);
  const [justBookedId, setJustBookedId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAppointments(), fetchStudents()])
      .then(([booked, roster]) => {
        if (cancelled) return;
        setAppointments(booked);
        setStudents(roster);
      })
      .catch((err) => !cancelled && setError(err.message));
    Promise.resolve()
      .then(fetchPerformance)
      .then((stats) => !cancelled && setPerformance(stats))
      .catch((err) => !cancelled && setPerformanceError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  async function book(appointment) {
    const created = await createAppointment(appointment);
    setAppointments((previous) => [...previous, created]);
    setJustBookedId(created.id);
  }

  async function cancel(id) {
    setError(null);
    try {
      await cancelAppointment(id);
      setAppointments((previous) => previous.filter((appointment) => appointment.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AppShell sections={SECTIONS} user={advisorShellUser(session)} onSignOut={logout}>
      {!appointments && !error && <p className="text-[14px] text-muted-ink">Loading sessions…</p>}
      {!appointments && error && <p role="alert" className="text-[14px] text-rose">{error}</p>}
      {appointments && (
        <SessionsView
          appointments={appointments}
          students={students}
          performance={performance}
          performanceError={performanceError}
          now={now}
          justBookedId={justBookedId}
          onBook={book}
          onCancel={cancel}
          error={error}
        />
      )}
    </AppShell>
  );
}
