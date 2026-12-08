import { Link } from "react-router-dom";
import { AlumniIcon } from "@/components/character/AlumniIcon";
import { cn } from "@/lib/utils";

/** Recent alumni role changes matched against open student tracks (frame 06), at the foot of Today. */
export function AlumniRadar({ alumniRadar }) {
  return (
    <section aria-labelledby="alumni-radar" data-tour="radar" className="phone-card mt-5 p-5">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h3 id="alumni-radar" className="eyebrow">Alumni radar</h3>
          <span className="text-[13px] text-muted-ink">Recent role changes matching open student tracks</span>
        </div>
        <Link to="/messages/alumni" className="text-[14px] font-semibold text-burgundy hover:underline">
          View all
        </Link>
      </div>

      {alumniRadar.length === 0 ? (
        <p className="text-[13.5px] text-muted-ink">No recent role changes yet.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-hairline text-left">
              {["Alum", "New role", "City", "Matches", ""].map((heading, index) => (
                <th
                  key={heading || index}
                  className="eyebrow pb-2.5"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {alumniRadar.map((row) => (
              <tr key={row.name} className="border-b border-hairline last:border-0">
                <td className="py-3">
                  <div className="flex items-center gap-2.5">
                    <AlumniIcon name={row.name} character={row.character} size={34} />
                    <span className="leading-tight">
                      <span className="block text-[14px] font-semibold text-ink">
                        {row.name}
                      </span>
                      <span className="block text-[12px] text-muted-ink-2">{row.school}</span>
                    </span>
                  </div>
                </td>
                <td className="py-3 text-[14px] text-ink-2">{row.newRole}</td>
                <td className="py-3 text-[14px] text-muted-ink">{row.city}</td>
                <td className="py-3">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-[13.5px]",
                      row.matches > 0 ? "text-ink-2" : "text-muted-ink-2",
                    )}
                  >
                    {row.matches > 0 && <span className="size-1.5 rounded-full bg-mint" />}
                    {row.matchLabel}
                  </span>
                </td>
                <td className="py-3 text-right">
                  {row.matches > 0 && (
                    <Link
                      to="/messages/alumni"
                      className="text-[14px] font-semibold text-burgundy hover:underline"
                    >
                      Draft intro
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
