import { useSyncExternalStore } from "react";
import { CloudOff, Loader2 } from "lucide-react";
import {
  getConnectionStatus,
  subscribeConnectionStatus,
} from "@/services/connectionStatus";

/**
 * A small notice pinned to the top of every screen. It says when a slow
 * request is waiting on the server to wake, and when the app is showing the
 * fixtures from data/fallback.js because the API could not be reached.
 * Renders nothing while the connection is live and quick.
 */
export function ConnectionNotice() {
  const { live, waking } = useSyncExternalStore(
    subscribeConnectionStatus,
    getConnectionStatus,
  );
  if (live && !waking) return null;

  const Icon = waking ? Loader2 : CloudOff;
  const message = waking
    ? "Starting the server. After a quiet spell this can take up to three minutes, and the page will carry on by itself."
    : "Showing sample data: the server could not be reached.";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
      <p
        role="status"
        className="pointer-events-auto flex items-center gap-2 rounded-[10px] border border-hairline-strong bg-white px-3.5 py-2 text-[12.5px] text-ink-2 shadow-sm"
      >
        <Icon
          aria-hidden="true"
          className={waking ? "size-4 animate-spin text-brass" : "size-4 text-burgundy"}
          strokeWidth={1.8}
        />
        {message}
      </p>
    </div>
  );
}
