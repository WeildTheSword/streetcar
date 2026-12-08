import { useState } from "react";
import { Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startHuddle } from "@/services/huddleService";

const FALLBACK = "Could not start the huddle. Please try again.";

/**
 * Starts a huddle now with one student or alum (SCRUM-215) and hands the huddle
 * to `onStarted`. The other person sees it in their huddle banner and joins only
 * if they choose to. `size="icon"` shows the icon alone, still named for screen readers.
 */
export function StartHuddleButton({ userId, onStarted, size = "default" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const iconOnly = size === "icon";

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const huddle = await startHuddle(userId);
      onStarted?.(huddle);
    } catch (failure) {
      setError(failure?.body?.message || FALLBACK);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={busy}
        onClick={start}
        aria-label={iconOnly ? "Start huddle" : undefined}
      >
        <Video className="size-4" aria-hidden="true" />
        {!iconOnly && "Start huddle"}
      </Button>
      {error && <span role="alert" className="text-[12px] text-rose">{error}</span>}
    </span>
  );
}
