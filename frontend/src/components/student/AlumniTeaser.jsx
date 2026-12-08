import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import backdropWebp from "@/assets/alumni/alumni-backdrop.webp";
import magnoliaCorner from "@/assets/alumni/magnolia-corner.svg";
import { AlumniIcon } from "@/components/character/AlumniIcon";
import { Button } from "@/components/ui/button";
import { fetchMyAlumni } from "@/services/studentService";

/* how many alumni faces the strip shows */
const FACES = 3;
const SERIF = '"Source Serif 4", Georgia, serif';

/**
 * The foot of My Path (frame 20): a magnolia strip with the Alumni Center's
 * line, a few of the real alumni, and the way into the full Alumni Center
 * in Messages. If the alumni cannot be read, the strip shows without faces.
 */
export function AlumniTeaser() {
  const [alumni, setAlumni] = useState([]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => fetchMyAlumni())
      .then((list) => !cancelled && setAlumni(Array.isArray(list) ? list.slice(0, FACES) : []))
      .catch(() => {
        // The strip is an invitation; the Alumni Center reports its own errors.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      aria-labelledby="alumni-teaser-title"
      className="relative overflow-hidden rounded-[14px] border border-[#d6e8dc] bg-[#eef6f0] px-7 py-8"
    >
      <img
        src={backdropWebp}
        alt=""
        aria-hidden="true"
        data-testid="magnolia"
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 select-none"
      />
      <img
        src={magnoliaCorner}
        alt=""
        aria-hidden="true"
        data-testid="magnolia"
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute -right-10 -bottom-16 w-[220px] opacity-60 select-none"
      />

      <div className="relative flex flex-wrap items-end justify-between gap-8">
        <div className="max-w-[520px]">
          <h2 id="alumni-teaser-title" className="text-[44px] leading-none font-bold tracking-[-0.01em] text-[#1e3d2f]" style={{ fontFamily: SERIF }}>
            Alumni Center
          </h2>
          <p className="mt-3 text-[18px] text-[#2f4d3e]">
            Meet the Tulane grads already doing <b className="text-[#3f8a63]">the job you want.</b>
          </p>
          <Button asChild className="mt-5 h-11 rounded-[10px] bg-[#2f5d4b] px-4 text-[15px] font-semibold text-white hover:bg-[#264d3e]">
            <Link to="/messages/alumni">
              Open the Alumni Center
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {alumni.length > 0 && (
          <ul className="flex flex-wrap gap-6">
            {alumni.map((alum) => (
              <li key={alum.id} className="flex w-[150px] flex-col items-center text-center leading-tight">
                <AlumniIcon name={alum.name} id={alum.id} character={alum.character} size={84} className="bg-white" />
                <span className="mt-2 text-[14.5px] font-semibold text-ink">
                  {alum.name}
                  {alum.gradYear ? ` '${String(alum.gradYear).slice(-2)}` : ""}
                </span>
                {alum.currentRole && <span className="mt-1 text-[12.5px] text-muted-ink">{alum.currentRole}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
