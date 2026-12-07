import { FIRM_LOGOS } from "@/lib/firmLogos";
import { cn } from "@/lib/utils";

/** A firm's bare wordmark at `scale` times its list size, or null for a firm with none (the phone's goal card draws these). */
export function FirmLogo({ name, scale = 1 }) {
  const logo = FIRM_LOGOS[name];
  if (!logo) return null;
  return (
    <img
      src={logo.src}
      alt={`${name} logo`}
      style={{ height: logo.height * scale, width: logo.height * scale * logo.ratio }}
    />
  );
}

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
