import { Button } from "../ui";
import { useSession } from "../../lib/session";
import { showTourAgain } from "../../lib/useGuide";

/** Account's way back to Dawn's tour (SCRUM-162): it opens again over this tab. */
export function ShowTourAgain() {
  const { session } = useSession();
  if (session?.role !== "STUDENT" && session?.role !== "ADVISOR") return null;
  return <Button title="Show the tour again" variant="secondary" onPress={() => showTourAgain(session)} />;
}
