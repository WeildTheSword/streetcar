import { initialsOf } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A date range with its dash shown as the word to ("Jun 2026 – Aug 2026" reads "Jun 2026 to Aug 2026"). */
export function displayDates(dates) {
  return (dates ?? "").replace(/\s*[–—]\s*/g, " to ");
}

const TINTS = { education: "#d9ccf2", experience: "#bfddf3", project: "#f7c5cc", skill: "#bfe8cf" };
const CYCLE = ["#f6dcb4", "#d4e6a8", "#f3c9e4", "#c5d2f5"];

/** The tint of a section's marks: fixed for the usual sections, cycling through the rest. */
function tintFor(title, index) {
  const key = Object.keys(TINTS).find((word) => title.toLowerCase().includes(word));
  return key ? TINTS[key] : CYCLE[index % CYCLE.length];
}

// Two sizes: the full page, and the smaller preview beside the Resume place's fields.
const SIZES = {
  full: {
    card: "rounded-[22px] px-6 pt-5 pb-[22px]",
    mark: "size-12 rounded-[14px] text-[14px]",
    heading: "text-[18px]",
    role: "text-[15px]",
    place: "text-[13px]",
    dates: "px-[11px] py-[3px] text-[13px]",
    bullets: "mt-3 gap-2 px-4 py-3",
    bullet: "text-[15px]",
    header: "gap-[18px] rounded-3xl px-7 py-6",
    initials: "size-[72px] text-[24px]",
    name: "text-[38px]",
    contact: "mt-1.5 text-[15px]",
    section: "mt-11",
    label: "px-[18px] py-2 text-[14px]",
    entries: "mt-[18px] gap-[18px]",
  },
  compact: {
    card: "rounded-[18px] px-4 pt-3.5 pb-4",
    mark: "size-9 rounded-[10px] text-[11px]",
    heading: "text-[14px]",
    role: "text-[12px]",
    place: "text-[10.5px]",
    dates: "px-2 py-px text-[10.5px]",
    bullets: "mt-2.5 gap-1.5 px-3 py-2",
    bullet: "text-[12px]",
    header: "gap-3.5 rounded-[20px] px-5 py-4",
    initials: "size-[52px] text-[18px]",
    name: "text-[26px]",
    contact: "mt-1 text-[12px]",
    section: "mt-6",
    label: "px-3.5 py-1.5 text-[11px]",
    entries: "mt-3 gap-3",
  },
};

function Entry({ entry, tint, size }) {
  const dates = displayDates(entry.dates);
  return (
    <article className={cn("border border-[#e9e8ee] bg-white shadow-[0_10px_26px_rgba(15,16,17,0.06)]", size.card)}>
      <div className="flex items-start gap-3.5">
        <span
          className={cn("flex shrink-0 items-center justify-center font-extrabold", size.mark)}
          style={{ backgroundColor: tint }}
        >
          {entry.mark}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className={cn("leading-[1.3] font-bold", size.heading)}>{entry.heading}</h4>
          {entry.role && <p className={cn("mt-0.5 text-ink-2 italic", size.role)}>{entry.role}</p>}
        </div>
        {(entry.place || dates) && (
          <div className="shrink-0 text-right">
            {entry.place && <p className={cn("font-semibold text-muted-ink", size.place)}>{entry.place}</p>}
            {dates && (
              <span className={cn("mt-1.5 inline-block rounded-full border border-[#ebe9e3] bg-[#f4f3ef] font-bold", size.dates)}>
                {dates}
              </span>
            )}
          </div>
        )}
      </div>
      {entry.bullets.length > 0 && (
        <ul className={cn("flex flex-col rounded-[14px] bg-[#f7f7f4]", size.bullets)}>
          {entry.bullets.map((bullet, index) => (
            <li key={index} className={cn("flex items-baseline gap-3 leading-[1.55] text-[#26282b]", size.bullet)}>
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 -translate-y-0.5 rounded-full"
                style={{ backgroundColor: tint }}
              />
              <span>
                {bullet.lead && <b className="font-semibold text-ink">{bullet.lead}</b>}
                {bullet.rest}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/**
 * A resume read from a PDF, in the approved layout: a header card, then for each section a black label with
 * a rule, and a white card per entry with its bullets in one soft panel. Read-only: the student's page and the
 * advisor's and alum's page both use it. The page owns the h1, so the name is an h2. `compact` draws it smaller,
 * for the preview beside the student's fields.
 */
export function ResumeView({ resume, compact = false }) {
  const { header, sections } = resume;
  const size = compact ? SIZES.compact : SIZES.full;
  return (
    <div style={{ fontFamily: '"IBM Plex Sans", system-ui, sans-serif' }} className="text-ink">
      <div className={cn("flex items-center border border-[#e6e6ef] bg-white", size.header)}>
        <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-[#bfe8cf] font-extrabold", size.initials)}>
          {initialsOf(header.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 style={{ fontFamily: '"Source Serif 4", Georgia, serif' }} className={cn("leading-tight font-bold", size.name)}>
            {header.name}
          </h2>
          {header.contactLine && <p className={cn("text-ink-2", size.contact)}>{header.contactLine}</p>}
        </div>
      </div>

      {sections.map((section, index) => {
        const tint = tintFor(section.title, index);
        return (
          <section key={`${section.title}-${index}`} className={size.section}>
            <div className="flex items-center gap-3.5">
              <h3 className={cn("inline-flex rounded-full bg-ink font-bold tracking-[0.14em] text-white uppercase", size.label)}>
                {section.title}
              </h3>
              <span aria-hidden="true" className="h-0.5 flex-1 rounded-[1px] bg-[#dcd9d1]" />
            </div>
            <div className={cn("flex flex-col", size.entries)}>
              {section.entries.map((entry, entryIndex) => (
                <Entry key={`${entry.heading}-${entryIndex}`} entry={entry} tint={tint} size={size} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
