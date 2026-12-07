import { initialsOf } from "@/lib/format";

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

function Entry({ entry, tint }) {
  const dates = displayDates(entry.dates);
  return (
    <article className="rounded-[22px] border border-[#e9e8ee] bg-white px-6 pt-5 pb-[22px] shadow-[0_10px_26px_rgba(15,16,17,0.06)]">
      <div className="flex items-start gap-3.5">
        <span
          className="flex size-12 shrink-0 items-center justify-center rounded-[14px] text-[14px] font-extrabold"
          style={{ backgroundColor: tint }}
        >
          {entry.mark}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[18px] leading-[1.3] font-bold">{entry.heading}</h3>
          {entry.role && <p className="mt-0.5 text-[15px] text-ink-2 italic">{entry.role}</p>}
        </div>
        {(entry.place || dates) && (
          <div className="shrink-0 text-right">
            {entry.place && <p className="text-[13px] font-semibold text-muted-ink">{entry.place}</p>}
            {dates && (
              <span className="mt-1.5 inline-block rounded-full border border-[#ebe9e3] bg-[#f4f3ef] px-[11px] py-[3px] text-[13px] font-bold">
                {dates}
              </span>
            )}
          </div>
        )}
      </div>
      {entry.bullets.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2 rounded-[14px] bg-[#f7f7f4] px-4 py-3">
          {entry.bullets.map((bullet, index) => (
            <li key={index} className="flex items-baseline gap-3 text-[15px] leading-[1.55] text-[#26282b]">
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
 * advisor's and alum's page both use it.
 */
export function ResumeView({ resume }) {
  const { header, sections } = resume;
  return (
    <div style={{ fontFamily: '"IBM Plex Sans", system-ui, sans-serif' }} className="text-ink">
      <div className="flex items-center gap-[18px] rounded-3xl border border-[#e6e6ef] bg-white px-7 py-6">
        <span className="flex size-[72px] shrink-0 items-center justify-center rounded-full bg-[#bfe8cf] text-[24px] font-extrabold">
          {initialsOf(header.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h1 style={{ fontFamily: '"Source Serif 4", Georgia, serif' }} className="text-[38px] leading-tight font-bold">
            {header.name}
          </h1>
          {header.contactLine && <p className="mt-1.5 text-[15px] text-ink-2">{header.contactLine}</p>}
        </div>
      </div>

      {sections.map((section, index) => {
        const tint = tintFor(section.title, index);
        return (
          <section key={`${section.title}-${index}`} className="mt-11">
            <div className="flex items-center gap-3.5">
              <h2 className="inline-flex rounded-full bg-ink px-[18px] py-2 text-[14px] font-bold tracking-[0.14em] text-white uppercase">
                {section.title}
              </h2>
              <span aria-hidden="true" className="h-0.5 flex-1 rounded-[1px] bg-[#dcd9d1]" />
            </div>
            <div className="mt-[18px] flex flex-col gap-[18px]">
              {section.entries.map((entry, entryIndex) => (
                <Entry key={`${entry.heading}-${entryIndex}`} entry={entry} tint={tint} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
