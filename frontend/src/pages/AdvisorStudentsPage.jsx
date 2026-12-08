import { useState } from "react";
import { Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { advisorSections, advisorShellUser } from "@/components/advisor/advisorNav";
import { RosterCsvButton, RosterTable } from "@/components/advisor/RosterTable";
import { StudentsHeader } from "@/components/advisor/StudentsHeader";
import { RecordActions, StudentRecord } from "@/components/advisor/StudentRecord";
import { LoadError } from "@/components/PagePanel";
import { useLoad } from "@/hooks/useLoad";
import { fetchStudentAccount, fetchStudentReports } from "@/services/advisorService";

const SECTIONS = advisorSections("students");

/** The roster: every student account, searchable, with Download CSV. */
function Roster() {
  const { data: rows, error, reload } = useLoad(fetchStudentReports);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = (rows ?? []).filter(
    (row) => !needle || row.name.toLowerCase().includes(needle) || row.email.toLowerCase().includes(needle),
  );

  return (
    <>
      <StudentsHeader
        tab="roster"
        title="STUDENTS."
        lede={rows ? `${rows.length} ON YOUR LIST.` : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">Search name or email</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-ink-2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name or email"
                className="h-10 w-[260px] rounded-[10px] border border-hairline-strong bg-white pr-3 pl-9 text-[13.5px] text-ink"
              />
            </label>
            <RosterCsvButton rows={rows} />
          </div>
        }
      />
      {error && <LoadError className="mt-5" message={error} onRetry={reload} />}
      {!rows && !error && <p className="mt-5 text-[13.5px] text-muted-ink">Loading students…</p>}
      {rows && (
        <div className="mt-6">
          <RosterTable rows={shown} total={rows.length} />
        </div>
      )}
    </>
  );
}

/** One student's record, opened by `?student=<id>`. */
function Record({ id }) {
  const { data: student, error } = useLoad(() => fetchStudentAccount(id));
  const crumbs = [
    { label: "Students", to: "/advisor/students" },
    { label: "Roster", to: "/advisor/students" },
    { label: student?.name ?? "Record" },
  ];
  return (
    <>
      <StudentsHeader
        tab="roster"
        crumbs={crumbs}
        title={student ? `${student.name.toUpperCase()}.` : "STUDENTS."}
        actions={student && <RecordActions student={student} />}
      />
      {error && <p role="alert" className="mt-5 text-[13.5px] text-rose">{error}</p>}
      {!student && !error && <p className="mt-5 text-[13.5px] text-muted-ink">Opening record…</p>}
      {student && (
        <div className="mt-6">
          <StudentRecord student={student} />
        </div>
      )}
    </>
  );
}

/**
 * Students > Roster: every student account in a table, and any one of them
 * opened as their record by `?student=<id>`, which is how the roster,
 * Insights and Today link here.
 */
export function AdvisorStudentsPage() {
  const { session, logout } = useAuth();
  const [searchParams] = useSearchParams();
  const studentId = Number(searchParams.get("student")) || null;

  return (
    <AppShell sections={SECTIONS} user={advisorShellUser(session)} onSignOut={logout}>
      {studentId ? <Record key={studentId} id={studentId} /> : <Roster />}
    </AppShell>
  );
}
