import { useNavigate } from "react-router-dom";
import { sessionRole } from "@/auth/sessionRole";
import { useAuth } from "@/auth/useAuth";
import { Button } from "@/components/ui/button";
import { forgetTours } from "@/lib/dawnTour";

const HOME = { STUDENT: "/student", ADVISOR: "/advisor" };

/** My Account's way back to Dawn's walkthroughs (SCRUM-162): forgets that they
 *  were seen and opens the dashboard, where she starts again. */
export function ShowTourAgain() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const home = HOME[sessionRole(session)];
  if (!home) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        forgetTours(session);
        navigate(home);
      }}
    >
      Show the tour again
    </Button>
  );
}
