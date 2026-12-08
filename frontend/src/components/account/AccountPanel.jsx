import { ChevronRight, LogOut, Shuffle, X } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Link } from "react-router-dom";
import { useAccountPanel } from "./AccountPanelContext";
import { AcademicView } from "./AcademicView";
import { ProfileView } from "./ProfileView";
import { RecordView } from "./RecordView";
import { CharacterAvatar, CharacterFigure } from "@/components/character/CharacterFigure";
import { CalendarDays, ListOrdered, Ticket, UserRound } from "@/components/icons/navIcons";
import { ShowTourAgain } from "@/components/ShowTourAgain";
import { Button } from "@/components/ui/button";
import { useCharacter } from "@/hooks/useCharacter";

// The panel's own easing, as everywhere in the app: a quick start that settles.
const SLIDE = { duration: 0.32, ease: [0.16, 1, 0.3, 1] };

// The views past the home each role has. An advisor has no record and no academic profile.
const VIEWS = {
  STUDENT: { profile: ProfileView, record: RecordView, academic: AcademicView },
  ADVISOR: { profile: ProfileView },
};

/** "Finance + CS, Junior · ada@tulane.edu" for a student; an advisor's subtitle as it is, then the email. */
function accountLine(role, user) {
  const about = role === "STUDENT" ? user.subtitle?.split(" · ").join(", ") : user.subtitle;
  return [about, user.email].filter(Boolean).join(" · ");
}

function Row({ icon: Icon, label, subline, onClick, to }) {
  const className =
    "flex w-full items-center gap-4 border-b border-hairline px-6 py-4 text-left transition-colors hover:bg-[#f7f6f3] focus-visible:bg-[#f7f6f3] focus-visible:outline-none";
  const content = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-[12px] border border-hairline bg-surface text-ink">
        <Icon className="size-[18px]" strokeWidth={1.7} />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[16px] font-semibold text-ink">{label}</span>
        <span className="mt-1 block text-[13px] text-muted-ink">{subline}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-ink-2" aria-hidden="true" />
    </>
  );
  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}

/** The panel's first page (student frame 44, advisor frame 26). */
function AccountHome({ role, user, onTourReset }) {
  const { open } = useAccountPanel();
  const character = useCharacter();
  return (
    <>
      <header className="border-b-2 border-ink bg-gradient-to-br from-[#e3f2ec] via-[#eeeaf7] to-[#fbe8ea] px-6 pt-6 pb-6">
        <div
          data-testid="account-tile"
          className="flex size-[170px] items-end justify-center overflow-hidden rounded-[18px] border-2 border-ink bg-[#bfddf3]"
        >
          {character ? (
            <CharacterFigure character={character} size={160} />
          ) : (
            <CharacterAvatar character={null} initials={user.initials} size={120} className="mb-6" />
          )}
        </div>
        <p className="eyebrow mt-5">YOUR ACCOUNT</p>
        <h2 className="mt-1 text-[40px] leading-[0.95] font-black tracking-[-0.045em] text-ink uppercase">{user.name}.</h2>
        <p className="mt-2 text-[14px] text-ink-2">{accountLine(role, user)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/character">
              <Shuffle aria-hidden="true" />
              Change character
            </Link>
          </Button>
          {/* The existing action; the shell remounts the page so its walkthrough starts over. */}
          <span className="contents" onClickCapture={onTourReset}>
            <ShowTourAgain />
          </span>
        </div>
      </header>
      <nav aria-label="Your account">
        <Row icon={UserRound} label="Profile" subline={role === "STUDENT" ? "Name, email, class year, goal" : "Name, email, role"} onClick={() => open("profile")} />
        {role === "STUDENT" && (
          <>
            <Row icon={Ticket} label="Your record" subline="Your ticket, major, GPA, match, onboarding answers" onClick={() => open("record")} />
            <Row icon={ListOrdered} label="Academic profile" subline="Your submitted profiles: add, edit" onClick={() => open("academic")} />
          </>
        )}
        {role === "ADVISOR" && (
          <Row icon={CalendarDays} label="Your sessions" subline="Every session you have booked" to="/advisor?view=sessions" />
        )}
      </nav>
    </>
  );
}

/**
 * The account panel (SCRUM-223): it slides in from the left over the page,
 * with the page dimmed behind it, whenever `?panel=` names a view. Esc, the
 * backdrop and the X close it; focus stays inside while it is open. Under
 * reduced motion it appears without the slide. Students and advisors only.
 */
export function AccountPanel({ role, user, onSignOut, onTourReset }) {
  const { view, open, close, chipRef } = useAccountPanel();
  const reduce = useReducedMotion();
  const View = VIEWS[role]?.[view];
  const body = View ? (
    <View onBack={() => open("account")} />
  ) : (
    <AccountHome role={role} user={user} onTourReset={onTourReset} />
  );

  return (
    <DialogPrimitive.Root open={Boolean(view)} onOpenChange={(next) => !next && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-testid="account-backdrop"
          className="fixed inset-0 z-50 bg-ink/40"
          onClick={close}
        />
        <DialogPrimitive.Content
          asChild
          aria-describedby={undefined}
          // The chip is not a Radix trigger, so focus is handed back to it by hand.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            chipRef.current?.focus();
          }}
        >
          <motion.div
            data-motion={reduce ? "static" : "slide"}
            initial={reduce ? false : { x: "-100%" }}
            animate={{ x: 0 }}
            transition={SLIDE}
            className="fixed inset-y-0 left-0 z-50 flex w-full flex-col bg-white outline-none md:w-[470px] md:border-r md:border-hairline"
          >
            <DialogPrimitive.Title className="sr-only">Your account</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close"
              className="absolute top-5 right-5 z-10 grid size-9 place-items-center rounded-full border border-hairline bg-surface text-ink transition-colors hover:bg-white focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden="true" />
            </DialogPrimitive.Close>
            <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
            <div className="border-t border-hairline px-6 py-5">
              <Button type="button" variant="outline" className="h-11 w-full" onClick={onSignOut}>
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </motion.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
