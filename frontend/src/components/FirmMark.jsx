import goldmanSachs from "@/assets/firms/goldman-sachs.png";
import morganStanley from "@/assets/firms/morgan-stanley.png";
import stifel from "@/assets/firms/stifel.png";
import { cn } from "@/lib/utils";

/* The firms' own wordmarks, the same files as mobile/assets/firms (from
   Wikimedia Commons, public domain there), each with its width over height
   and a height that evens out how big the three look. A firm missing here
   keeps its initials. */
const FIRM_LOGOS = {
  "Goldman Sachs": { src: goldmanSachs, ratio: 490 / 211, height: 18 },
  "Morgan Stanley": { src: morganStanley, ratio: 500 / 72, height: 10 },
  Stifel: { src: stifel, ratio: 492 / 149, height: 13 },
};

/**
 * A firm's mark: its wordmark on a white plate when there is one, otherwise
 * its initials in a 32px box. `className` styles the initials box (its
 * background and corners), so each card keeps its own look; `plateClassName`
 * adds to the white plate, such as a set width to line a list up.
 */
export function FirmMark({ name, mark, className, plateClassName }) {
  const logo = FIRM_LOGOS[name];
  if (logo) {
    return (
      <span
        className={cn(
          "flex h-8 items-center justify-center rounded-[7px] border border-hairline bg-white px-2",
          plateClassName,
        )}
      >
        <img
          src={logo.src}
          alt={`${name} logo`}
          style={{ height: logo.height, width: logo.height * logo.ratio }}
        />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "flex size-8 items-center justify-center text-[11px] font-bold text-white",
        className,
      )}
    >
      {mark ?? name.slice(0, 2).toUpperCase()}
    </span>
  );
}
