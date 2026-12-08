import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { AppShell } from "@/components/AppShell";
import { advisorSections, advisorShellUser } from "@/components/advisor/advisorNav";
import { alumniSections } from "@/components/alumni/alumniNav";
import { CharacterAvatar } from "@/components/character/CharacterFigure";
import { studentSections } from "@/components/student/studentNav";
import { Initials, PageHeading, Panel, Pill } from "@/components/PagePanel";
import { ShowTourAgain } from "@/components/ShowTourAgain";
import { Button } from "@/components/ui/button";
import { useCharacter } from "@/hooks/useCharacter";
import { useStudentCounts } from "@/hooks/useStudentCounts";
import { formatDateTime, initialsOf } from "@/lib/format";
import { fetchAccount } from "@/services/advisorService";

const ROLE_LABEL = { STUDENT: "Student", ADVISOR: "Advisor", ALUMNI: "Alumni" };

/** The sidebar and account chip for whichever role is signed in. */
export function chromeFor(role, session, counts) {
  const user = {
    name: session.displayName,
    subtitle: session.subtitle,
    initials: session.initials,
    email: session.email ?? "",
  };
  if (role === "ADVISOR") return { sections: advisorSections("account"), user: advisorShellUser(session) };
  if (role === "STUDENT") return { sections: studentSections("account", counts), user };
  return { sections: alumniSections("me"), user };
}

function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-[10.5px] font-medium tracking-wide text-muted-ink-2 uppercase">{label}</dt>
      <dd className="mt-0.5 text-[13.5px] text-ink">{value}</dd>
    </div>
  );
}

/** "Freeman '16", or just the school when the class year is missing. */
function schoolOf(alumni) {
  if (!alumni?.school) return null;
  return alumni.gradYear ? `${alumni.school} '${String(alumni.gradYear).slice(-2)}` : alumni.school;
}

/** The line under ME.: "NAME. SCHOOL 'YY, CURRENT ROLE." in caps, leaving out any part that is missing. */
function alumniHeroLine(account) {
  const facts = [schoolOf(account.alumni), account.alumni?.currentRole].filter(Boolean).join(", ");
  return [account.name && `${account.name}.`, facts && `${facts}.`].filter(Boolean).join(" ").toUpperCase();
}

/** Me, the alum's page (alum frame 06): the hero, what Streetcar has on file, and their character. */
function AlumniMe({ account, error, onRetry }) {
  const character = useCharacter();
  return (
    <>
      <header className="border-b-2 border-ink pb-7">
        <h1 className="text-[64px] leading-[0.9] font-black tracking-[-0.045em] text-ink md:text-[84px]">ME.</h1>
        {account && (
          <p className="mt-3 text-[22px] leading-tight font-black tracking-[-0.03em] text-ink md:text-[28px]">
            {alumniHeroLine(account)}
          </p>
        )}
      </header>

      {error && (
        <div className="mt-6 flex items-center gap-3">
          <p role="alert" className="text-[13.5px] text-rose">Unable to load your account. Please try again.</p>
          <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
        </div>
      )}
      {!account && !error && <p className="mt-6 text-[13.5px] text-muted-ink">Loading your account.</p>}

      {account && (
        <div className="mt-8 grid gap-4 md:grid-cols-[1.6fr_1fr]">
          <section aria-label="Profile" className="phone-card p-5">
            <h2 className="eyebrow">Profile</h2>
            <div className="mt-4 flex items-center gap-3">
              <CharacterAvatar character={character} initials={initialsOf(account.name)} size={56} />
              <div className="leading-tight">
                <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">{account.name}</h3>
                <p className="text-[12.5px] text-muted-ink">Alum</p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-hairline pt-4">
              <Detail label="Email" value={account.email} />
              <Detail label="Role" value={ROLE_LABEL[account.role] ?? account.role} />
              {schoolOf(account.alumni) && <Detail label="School" value={schoolOf(account.alumni)} />}
              {account.alumni?.currentRole && <Detail label="Current role" value={account.alumni.currentRole} />}
              {account.alumni?.city && <Detail label="City" value={account.alumni.city} />}
            </dl>
          </section>

          <section aria-label="Character" className="phone-card flex flex-col p-5">
            <h2 className="eyebrow">Character</h2>
            <div className="mt-4 flex items-start gap-3">
              <CharacterAvatar character={character} initials={initialsOf(account.name)} size={64} />
              <p className="text-[13.5px] leading-relaxed text-muted-ink">
                This is the person other people see beside your name in Messages and on your chip.
              </p>
            </div>
            <Link
              to="/character"
              className="mt-auto pt-6 text-[13.5px] font-semibold text-burgundy underline-offset-2 hover:underline"
            >
              Change character
            </Link>
          </section>
        </div>
      )}
    </>
  );
}

/** My Account: the signed-in user's own record. An alum gets Me instead. */
export function AccountPage() {
  const { session, logout } = useAuth();
  const role = sessionRole(session);
  const [account, setAccount] = useState(null);
  const [error, setError] = useState(null);
  const { counts } = useStudentCounts(role === "STUDENT");
  // Bumped by Try again to fetch the account once more.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchAccount()
      .then((data) => !cancelled && setAccount(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  const { sections, user } = chromeFor(role, session, counts);

  if (role === "ALUMNI") {
    return (
      <AppShell sections={sections} user={user} onSignOut={logout}>
        <AlumniMe account={account} error={error} onRetry={retry} />
      </AppShell>
    );
  }

  return (
    <AppShell sections={sections} user={user} onSignOut={logout}>
      <PageHeading title="My Account" lede="What Streetcar has on file for you.">
        <ShowTourAgain />
      </PageHeading>

      {error && <p role="alert" className="mt-5 text-[13.5px] text-rose">{error}</p>}
      {!account && !error && <p className="mt-5 text-[13.5px] text-muted-ink">Loading your account…</p>}

      {account && (
        <div className="mt-6 flex max-w-[860px] flex-col gap-4">
          <Panel>
            <div className="flex items-center gap-3">
              <Initials>{initialsOf(account.name)}</Initials>
              <div className="leading-tight">
                <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">{account.name}</h2>
                <p className="text-[12.5px] text-muted-ink">{ROLE_LABEL[account.role] ?? account.role}</p>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-4 border-t border-hairline pt-4">
              <Detail label="Email" value={account.email} />
              <Detail label="Role" value={ROLE_LABEL[account.role] ?? account.role} />
              {account.role === "STUDENT" && (
                <>
                  <Detail label="Class year" value={account.classYear ?? "Not set"} />
                  <Detail label="Profiles submitted" value={account.submissionCount} />
                </>
              )}
            </dl>
          </Panel>

          <div className="grid grid-cols-2 gap-4">
            <Panel title="Appointments" meta={`${account.appointments.length} booked`}>
              {account.appointments.length === 0 ? (
                <p className="text-[13px] text-muted-ink">No appointments booked.</p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {account.appointments.map((appointment) => (
                    <li key={appointment.id} className="leading-tight">
                      <div className="text-[13px] font-medium text-ink">{appointment.withName}</div>
                      <div className="text-[12px] text-muted-ink tnum">{formatDateTime(appointment.startsAt)}</div>
                      {appointment.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {appointment.tags.map((tag) => (
                            <Pill key={tag}>{tag}</Pill>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Conversations" meta={`${account.conversations.length} threads`}>
              {account.conversations.length === 0 ? (
                <p className="text-[13px] text-muted-ink">No conversations yet.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {account.conversations.map((convo) => (
                    <li key={convo.id} className="leading-tight">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-medium text-ink">{convo.withName}</span>
                        <Pill>{convo.statusLabel}</Pill>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] text-ink-2">{convo.snippet}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </AppShell>
  );
}
