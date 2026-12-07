import { Link } from "react-router-dom";
import { CharacterAvatar } from "@/components/character/CharacterFigure";
import { useCharacter } from "@/hooks/useCharacter";

/**
 * The portal title, the greeting with the advisor's character beside it once
 * it has loaded (as the phone's console opens), and the heading over the next
 * appointment.
 */
export function AppointmentHeading({ greetingName }) {
  const character = useCharacter();
  return (
    <>
      <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em] text-ink">Advisor Portal</h1>

      <div className="mt-4 flex items-center gap-3">
        {character && <CharacterAvatar character={character} size={52} />}
        <div className="text-[18px] font-medium text-muted-ink">Hi, {greetingName}.</div>
      </div>

      <div className="mt-8 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-[22px] leading-tight font-bold tracking-[-0.015em] text-ink">
            Your next upcoming appointment
          </h2>
          <p className="mt-1.5 text-[15px] text-muted-ink">
            Pre-brief auto-assembled and ready to review.
          </p>
        </div>
        <Link
          to="/advisor/appointments"
          className="shrink-0 text-[14px] font-semibold text-burgundy hover:underline"
        >
          View full schedule →
        </Link>
      </div>
    </>
  );
}
