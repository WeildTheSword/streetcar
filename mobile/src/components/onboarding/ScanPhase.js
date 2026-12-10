import { TicketScan } from "../ticket/TicketScan";
import { useCharacter } from "../../lib/useCharacter";

/* ══ ScanPhase ═══════════════════════════════════════════
   The onboarding's third step: the pastel Ticket scan (TicketScan) in the
   ALL ABOARD frame, printing the student's own character, saved with the
   character maker, on their Student ID card. Until it has loaded, or for
   someone without one, the card shows their initials. */

/** The scan for the signed-in student, then the strongest path and the way on to the app. */
export function ScanPhase({ name, program, classOf, transcriptLine, path, percent, busy, error, onContinue }) {
  const [character] = useCharacter();
  return (
    <TicketScan
      name={name}
      program={program}
      classOf={classOf}
      character={character}
      transcriptLine={transcriptLine}
      path={path}
      percent={percent}
      busy={busy}
      error={error}
      onContinue={onContinue}
    />
  );
}
