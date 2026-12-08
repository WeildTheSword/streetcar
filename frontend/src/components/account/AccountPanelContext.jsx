import { createContext, useCallback, useContext, useMemo, useRef } from "react";
import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "@/auth/authContext";
import { CharacterAvatar } from "@/components/character/CharacterFigure";
import { useCharacter } from "@/hooks/useCharacter";

/** The views `?panel=` can name. Anything else leaves the panel shut. */
const PANEL_VIEWS = ["account", "profile", "record", "academic"];

const AccountPanelContext = createContext(null);

/**
 * Keeps the account panel in the address: `?panel=<view>` on any page inside
 * AppShell opens it on that view. Opening pushes, so Back steps out of it;
 * closing removes the param with replace. The rest of the address stays.
 */
export function AccountPanelProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  // The chip that opens the panel, so closing can give it focus back.
  const chipRef = useRef(null);
  const params = new URLSearchParams(location.search);
  const raw = params.get("panel");
  const view = PANEL_VIEWS.includes(raw) ? raw : null;

  const go = useCallback(
    (next, options) => {
      const search = new URLSearchParams(location.search);
      // Closing twice (Radix's outside press, then the backdrop's click) navigates once.
      if (!next && !search.has("panel")) return;
      if (next) search.set("panel", next);
      else search.delete("panel");
      const query = search.toString();
      navigate({ pathname: location.pathname, search: query ? `?${query}` : "", hash: location.hash }, options);
    },
    [location.pathname, location.search, location.hash, navigate],
  );

  const value = useMemo(
    () => ({
      view,
      open: (next = "account") => go(next),
      close: () => go(null, { replace: true }),
      chipRef,
    }),
    [view, go],
  );

  return <AccountPanelContext.Provider value={value}>{children}</AccountPanelContext.Provider>;
}

/** `{ open(view = "account"), close(), view, chipRef }` for the account panel of the AppShell around you. */
export function useAccountPanel() {
  const context = useContext(AccountPanelContext);
  if (!context) throw new Error("useAccountPanel must be used inside AppShell");
  return context;
}

/**
 * The head of every view past the panel's home: a way back, the character
 * beside the user's name as an eyebrow, and the view's heavy caps title. The
 * title is not a heading, so a page shown inside the view keeps its own.
 */
export function ViewHeader({ title, onBack, backLabel = "Your account" }) {
  const session = useContext(AuthContext)?.session;
  const character = useCharacter();
  return (
    <header className="border-b-2 border-ink bg-gradient-to-br from-[#e3f2ec] via-[#eeeaf7] to-[#fbe8ea] px-6 pt-6 pb-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface px-3 py-1.5 text-[13.5px] font-medium text-ink transition-colors hover:bg-white focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backLabel}
      </button>
      <div className="mt-5 flex items-center gap-4 pr-10">
        <CharacterAvatar character={character} initials={session?.initials} size={56} />
        <div className="min-w-0">
          <p className="eyebrow">{session?.displayName}</p>
          <p className="mt-1 text-[34px] leading-[0.95] font-black tracking-[-0.045em] text-ink uppercase">{title}</p>
        </div>
      </div>
    </header>
  );
}
