import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** A card on the path, as the phone's: white, a hairline, an eyebrow over what it holds. */
export function SectionCard({ eyebrow, children, className, ...rest }) {
  return (
    <div {...rest} className={cn("phone-card flex flex-col p-5", className)}>
      <div className="eyebrow">{eyebrow}</div>
      {children}
    </div>
  );
}

/** The burgundy text action that closes a path card, linking to `to`, as the phone's TextLink. */
export function CardCta({ to, children }) {
  return (
    <Link
      to={to}
      className="mt-4 self-start text-left text-[13.5px] font-semibold text-burgundy hover:underline"
    >
      {children}
    </Link>
  );
}
