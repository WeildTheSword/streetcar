import { CalendarDays, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { CharacterAvatar } from "@/components/character/CharacterFigure";
import { Button } from "@/components/ui/button";
import { useCharacter } from "@/hooks/useCharacter";

/**
 * The page head in the order of the phone's PortalHeader: the weeks to
 * graduation, the welcome with the student's character beside it once it has
 * loaded, then the shortcuts to log a move, book with Bill and see the fingerprint.
 */
export function PathHeader({ firstName }) {
  const character = useCharacter();
  return (
    <div>
      <div className="eyebrow">November 18 · 26 weeks to graduation</div>
      <h1 className="mt-2 text-[28px] leading-tight font-bold tracking-[-0.02em] text-ink">My Path</h1>

      <div className="mt-4 flex items-center gap-3">
        {character && <CharacterAvatar character={character} size={52} />}
        <div className="text-[18px] font-medium text-muted-ink">Welcome back, {firstName}.</div>
      </div>
      <p className="mt-2 max-w-[720px] text-[15px] leading-relaxed text-muted-ink">
        The first job is a ten-year bet:{" "}
        <em className="text-ink-2">and most graduates lose it.</em> Let&apos;s make sure
        you don&apos;t.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button asChild variant="outline">
          <Link to="/student/applications">
            <Plus className="size-3.5" />
            Log a move
          </Link>
        </Button>
        <Button asChild className="hover:bg-ink-2">
          <Link to="/student/appointments">
            <CalendarDays className="size-3.5" />
            Book with Bill
          </Link>
        </Button>
        <Link
          to="/student/fingerprint"
          className="ml-auto shrink-0 text-[14px] font-semibold text-burgundy hover:underline"
        >
          View fingerprint →
        </Link>
      </div>
    </div>
  );
}
