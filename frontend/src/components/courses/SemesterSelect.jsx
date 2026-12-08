import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Heart } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { creditsLabel, earnedCredits } from "@/lib/pastCourses";
import { CURRENT_TERM, termMeta, updatePastCoursesHref } from "@/lib/terms";
import { cn } from "@/lib/utils";

/* the tag beside each term: Planning for next term, Now for this one, Taken for the record's */
const KIND = {
  planning: { label: "Planning", tone: "bg-rose/10 text-rose" },
  now: { label: "Now", tone: "bg-mint/12 text-[#047857]" },
  past: { label: "Taken", tone: "bg-hairline/70 text-muted-ink" },
};

const GROUPS = [
  ["planning", "Upcoming"],
  ["now", "Current"],
  ["past", "Past"],
];

function KindTag({ kind }) {
  const { label, tone } = KIND[kind] ?? KIND.past;
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-semibold tracking-[0.12em] uppercase", tone)}>
      {label}
    </span>
  );
}

/**
 * The semester dropdown on Courses (frames 25 and 26): the chosen term with
 * its tag, and open, every term grouped Upcoming, Current and Past, each with
 * what the record says of it, and the credits earned in all at the foot.
 */
export function SemesterSelect({ terms, value, onChange, record = [], planned = [] }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const chosen = terms.find((term) => term.code === value) ?? terms[0];

  // A press anywhere outside closes the list.
  useEffect(() => {
    if (!open) return undefined;
    const away = (event) => {
      if (box.current && !box.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  const choose = (code) => {
    setOpen(false);
    onChange(code);
  };

  return (
    <div ref={box} className="relative">
      <div className="eyebrow mb-1.5">Semester</div>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Semester: ${chosen?.name}, ${KIND[chosen?.kind]?.label ?? ""}`}
        onClick={() => setOpen((on) => !on)}
        className={cn(
          "flex h-11 w-[270px] items-center gap-2.5 rounded-[10px] border bg-surface px-4 text-left transition-colors",
          open ? "border-ink" : "border-hairline-strong hover:border-ink/40",
        )}
      >
        <span className="text-[15px] font-semibold text-ink">{chosen?.name}</span>
        {chosen && <KindTag kind={chosen.kind} />}
        <ChevronDown className={cn("ml-auto size-4 text-muted-ink transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Semester"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          className="absolute top-full left-0 z-30 mt-2 w-[540px] rounded-[14px] border border-hairline bg-surface p-2 shadow-[0_18px_50px_rgba(0,0,0,0.14)]"
        >
          {GROUPS.map(([kind, label]) => {
            const members = terms.filter((term) => term.kind === kind);
            return (
              <div key={kind} role="group" aria-label={label} className="pb-1">
                <div className="eyebrow px-3 pt-2 pb-1.5" aria-hidden="true">
                  {label}
                </div>
                {members.length === 0 && (
                  <p className="flex items-baseline justify-between gap-3 px-3 pb-2 text-[12.5px] text-muted-ink-2">
                    No past terms on file.
                    <Link
                      to={updatePastCoursesHref(CURRENT_TERM.code)}
                      className="font-semibold text-burgundy hover:underline"
                    >
                      Update past courses
                    </Link>
                  </p>
                )}
                {members.map((term) => {
                  const { meta, tags } = termMeta(term, record, planned);
                  const selected = term.code === chosen?.code;
                  return (
                    <button
                      key={term.code}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => choose(term.code)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left transition-colors hover:bg-canvas",
                        selected && "bg-canvas",
                      )}
                    >
                      <span className="w-4 shrink-0" aria-hidden="true">
                        {selected && <Check className="size-4 text-ink" />}
                      </span>
                      <span className="text-[14px] font-semibold text-ink">{term.name}</span>
                      <KindTag kind={term.kind} />
                      {tags.map((tag) => (
                        <span key={tag} className="rounded-md bg-amber/15 px-1.5 py-0.5 text-[11px] font-medium text-[#92400e]">
                          {tag}
                        </span>
                      ))}
                      <span className="ml-auto text-[12.5px] text-muted-ink tnum">{meta}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          <div className="mt-1 flex items-center justify-between gap-3 border-t border-hairline px-3 pt-2.5 pb-1.5 text-[12px] text-muted-ink">
            <span className="inline-flex items-center gap-1.5">
              <Heart className="size-3.5" aria-hidden="true" />
              Hearts show only on terms you have not taken.
            </span>
            <span className="tnum">{`${creditsLabel(earnedCredits(record))} earned in all`}</span>
          </div>
        </div>
      )}
    </div>
  );
}

const TAB = "rounded-[8px] px-4 py-2 text-[14px] font-medium transition-colors";

/**
 * The head of Courses (frames 25 to 32): heavy caps COURSES with its subtitle,
 * the Catalogue and My schedule tabs, and the semester dropdown. A past term
 * has no catalogue, so on one Catalogue is struck through.
 */
export function CoursesHeader({ tab, term, terms, record, planned }) {
  const location = useLocation();
  const navigate = useNavigate();
  const href = (to) => `/student/courses?term=${term.code}&tab=${to}`;
  // A term the address names before the record has listed it still shows as chosen.
  const offered = terms.some((listed) => listed.code === term.code) ? terms : [...terms, term];

  const chooseTerm = (code) => {
    const params = new URLSearchParams(location.search);
    params.set("term", code);
    params.set("tab", tab);
    navigate({ pathname: location.pathname, search: `?${params.toString()}` });
  };

  const tabLink = (to, label) =>
    tab === to ? (
      <Link to={href(to)} aria-current="page" className={cn(TAB, "bg-ink text-white")}>
        {label}
      </Link>
    ) : (
      <Link to={href(to)} className={cn(TAB, "text-muted-ink hover:text-ink")}>
        {label}
      </Link>
    );

  return (
    <header className="-mx-2 border-b-2 border-ink px-2 pb-6">
      <h1 className="text-[clamp(52px,7vw,84px)] leading-[0.92] font-black tracking-[-0.045em] text-ink uppercase">
        COURSES.
      </h1>
      <p className="mt-4 text-[clamp(20px,2.3vw,30px)] leading-[1.05] font-black tracking-[-0.04em] text-ink uppercase">
        The catalogue, your schedule and your record in one place.
      </p>
      <div className="mt-6 flex flex-wrap items-end gap-6">
        <nav aria-label="Courses views" className="flex gap-1 rounded-[10px] border border-hairline bg-surface p-1">
          {term.kind === "past" ? (
            <span aria-disabled="true" className={cn(TAB, "text-muted-ink-2 line-through")}>
              Catalogue
            </span>
          ) : (
            tabLink("catalogue", "Catalogue")
          )}
          {tabLink("schedule", "My schedule")}
        </nav>
        <SemesterSelect terms={offered} value={term.code} onChange={chooseTerm} record={record} planned={planned} />
      </div>
    </header>
  );
}
