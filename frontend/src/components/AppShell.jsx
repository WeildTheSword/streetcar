import { Fragment, useContext, useEffect, useState } from "react";
import { ChevronsUpDown, LogOut, PanelLeftOpen } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { AuthContext } from "@/auth/authContext";
import { sessionRole } from "@/auth/sessionRole";
import { useChat } from "@/chat/useChat";
import { AccountPanel } from "@/components/account/AccountPanel";
import { AccountPanelProvider, useAccountPanel } from "@/components/account/AccountPanelContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Huddle } from "@/components/Huddle";
import { CharacterAvatar } from "@/components/character/CharacterFigure";
import { useCharacter } from "@/hooks/useCharacter";
import { cn } from "@/lib/utils";
import { MessageSquare } from "@/components/icons/navIcons";
import streetcarFrozen from "@/assets/streetcar-frozen.png";

/** The unread badge: the total, "99+" above 99, and nothing at 0 or before the chat has loaded. */
function unreadBadge(unread) {
  if (!(unread > 0)) return undefined;
  return unread > 99 ? "99+" : unread;
}

/**
 * The Messages place every role's sidebar carries. `messages` is
 * useMessagesNavCounts(); `subs` lists the sub-items as [key, icon, label],
 * each linking to /messages/<key> with its conversation count and unread.
 */
export function messagesItem(active, messages, subs) {
  const filter = messages?.filter ?? null;
  return {
    key: "messages",
    icon: MessageSquare,
    label: "Messages",
    to: "/messages",
    active,
    count: unreadBadge(messages?.unread),
    urgent: true,
    children: subs?.map(([key, icon, label]) => ({
      key,
      icon,
      label,
      to: `/messages/${key}`,
      active: active && filter === key,
      count: messages?.[`${key}Count`],
      unread: messages?.[`${key}Unread`],
    })),
  };
}

const FILTERS = ["alumni", "advisors", "students"];

/**
 * What the Messages place shows: `filter` (alumni, advisors, students or
 * null) from /messages/<filter> or a thread's ?in=, the unread total, and per
 * sub-item the conversations and unread with alumni, advisors and students,
 * counted by the other person's role. The counts stay undefined until the
 * conversations have loaded.
 */
export function useMessagesNavCounts() {
  const { conversations, unread } = useChat();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onMessages = pathname === "/messages" || pathname.startsWith("/messages/");
  const segment = pathname.split("/")[2];
  const inParam = params.get("in");
  let filter = null;
  if (onMessages && FILTERS.includes(segment)) filter = segment;
  else if (onMessages && FILTERS.includes(inParam)) filter = inParam;
  const tally = (role) => {
    if (!conversations) return [undefined, undefined];
    const theirs = conversations.filter((c) => c.other?.role === role);
    return [theirs.length, theirs.reduce((sum, c) => sum + (c.unreadCount || 0), 0)];
  };
  const [alumniCount, alumniUnread] = tally("ALUMNI");
  const [advisorsCount, advisorsUnread] = tally("ADVISOR");
  const [studentsCount, studentsUnread] = tally("STUDENT");
  return {
    filter,
    alumniCount,
    alumniUnread,
    advisorsCount,
    advisorsUnread,
    studentsCount,
    studentsUnread,
    unread,
  };
}

/**
 * Fills a nav's Messages place from the live chat: the page may not have
 * passed the counts, and on /messages the place is open, with the filter's
 * sub-item marked, whatever the page marked.
 */
function withLiveMessages(item, live, onMessages) {
  if (item.key !== "messages") return item;
  return {
    ...item,
    active: Boolean(item.active) || onMessages,
    count: item.count ?? unreadBadge(live.unread),
    children: item.children?.map((child) => ({
      ...child,
      active: onMessages ? live.filter === child.key : child.active,
      count: child.count ?? live[`${child.key}Count`],
      unread: child.unread ?? live[`${child.key}Unread`],
    })),
  };
}

// Long enough for the slowest icon motion (about a second); the active icon plays once on arrival.
const ARRIVAL_MS = 1100;

function NavItem({ icon: Icon, label, count, unread, urgent, active, to, sub = false }) {
  // An icon plays its motion once on hover or focus, and once when its item is the page you arrived on.
  const [touched, setTouched] = useState(false);
  const [arriving, setArriving] = useState(Boolean(active));
  const [wasActive, setWasActive] = useState(Boolean(active));
  if (Boolean(active) !== wasActive) {
    setWasActive(Boolean(active));
    setArriving(Boolean(active));
  }
  useEffect(() => {
    if (!arriving) return undefined;
    const timer = setTimeout(() => setArriving(false), ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [arriving]);
  const motion = {
    onMouseEnter: () => setTouched(true),
    onMouseLeave: () => setTouched(false),
    onFocus: () => setTouched(true),
    onBlur: () => setTouched(false),
  };
  // The phone's tab bar: muted until chosen, then burgundy, icon and label alike.
  const className = cn(
    "flex w-full items-center gap-3 rounded-[10px] max-md:w-auto max-md:shrink-0 max-md:gap-2 max-md:whitespace-nowrap border border-transparent px-3 py-2 text-left",
    "text-[14px] font-medium text-muted-ink transition-colors duration-150",
    "hover:bg-white/70 hover:text-ink focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none",
    active && "border-hairline bg-surface font-semibold text-burgundy hover:bg-surface hover:text-burgundy",
  );
  const content = (
    <>
      <Icon
        play={touched || arriving}
        className={cn("size-[18px] shrink-0", active ? "text-burgundy" : "text-muted-ink-2")}
        strokeWidth={active ? 2 : 1.7}
      />
      {label}
      {/* A sub-item shows its conversations beside its label and its unread as the badge. */}
      {sub && count != null && <span className="text-[12.5px] font-normal text-muted-ink-2 tnum">{count}</span>}
      {sub && unread > 0 && (
        <span className="ml-auto rounded-full bg-burgundy px-2 py-px text-[11.5px] font-semibold text-white tnum">
          {unreadBadge(unread)}
        </span>
      )}
      {!sub && count != null && (
        <span
          className={cn(
            "ml-auto rounded-full px-2 py-px text-[11.5px] font-semibold tnum",
            urgent ? "bg-burgundy text-white" : "bg-hairline/80 text-muted-ink",
          )}
        >
          {count}
        </span>
      )}
    </>
  );

  // Items with a destination are real links; the rest stay as placeholders.
  if (to) {
    return (
      <Link to={to} className={className} {...motion} aria-current={active ? "page" : undefined}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={className} {...motion}>
      {content}
    </button>
  );
}

const CHIP_CLASS = cn(
  "mt-auto flex items-center gap-2.5 rounded-[10px] max-md:mt-0 max-md:ml-auto max-md:shrink-0 border border-hairline bg-surface px-2.5 py-2 text-left",
  "transition-colors hover:bg-white/80 focus-visible:ring-[3px]",
  "focus-visible:ring-burgundy/25 focus-visible:outline-none",
);

/** The chip's character, name and subtitle. */
function ChipFace({ user, character }) {
  return (
    <>
      <CharacterAvatar character={character} initials={user.initials} size={34} />
      <span className="min-w-0 flex-1 leading-tight max-md:hidden">
        <span className="block truncate text-[13.5px] font-semibold text-ink">
          {user.name}
        </span>
        <span className="block truncate text-[12px] text-muted-ink">
          {user.subtitle}
        </span>
      </span>
    </>
  );
}

/** A student's or advisor's chip: one click opens the account panel (frame 43). */
function PanelChip({ user, character }) {
  const { open, view, chipRef } = useAccountPanel();
  return (
    <button
      ref={chipRef}
      type="button"
      data-tour="account"
      aria-haspopup="dialog"
      aria-expanded={Boolean(view)}
      onClick={() => open()}
      className={CHIP_CLASS}
    >
      <ChipFace user={user} character={character} />
      <PanelLeftOpen className="size-3.5 shrink-0 text-muted-ink-2 max-md:hidden" aria-hidden="true" />
    </button>
  );
}

/**
 * The two-pane chrome shared by both products, in the phone app's look: the
 * pastel background behind everything, a sidebar in the colour of the
 * phone's tab bar with the phone's header art at its head, and the page body.
 * A `fullBleed` page has no padding and no width limit, so its own art can
 * reach the edges of the main area.
 */
function ShellLayout({ sections: pageSections, user, onSignOut, fullBleed, hasPanel, tourRound, children }) {
  const character = useCharacter();
  const { pathname } = useLocation();
  // Each role's nav carries its own Messages place; the shell keeps its badge and sub-items live.
  const live = useMessagesNavCounts();
  const onMessages = pathname === "/messages" || pathname.startsWith("/messages/");
  const sections = pageSections.map((section) => ({
    ...section,
    items: section.items.map((item) => withLiveMessages(item, live, onMessages)),
  }));
  return (
    <div className="relative isolate grid min-h-screen grid-cols-1 md:grid-cols-[240px_1fr]">
      <div className="pastel-backdrop" aria-hidden="true" />
      {/* Sticky so the account menu, and sign out, stay reachable on long pages. On a narrow screen it becomes a bar along the top. */}
      <aside
        className={cn(
          "sticky top-0 z-20 flex h-screen flex-col overflow-y-auto border-r border-hairline bg-sidebar-bg px-3 py-4",
          "max-md:h-auto max-md:flex-row max-md:items-center max-md:gap-2 max-md:overflow-x-auto max-md:overflow-y-hidden max-md:border-r-0 max-md:border-b max-md:py-2",
        )}
      >
        <div className="flex justify-center px-2.5 pt-1 pb-4 max-md:p-0">
          <img src={streetcarFrozen} alt="Streetcar" className="h-[58px] w-auto max-md:h-9" draggable={false} />
        </div>

        {sections.map((section) => (
          <div key={section.label ?? "root"} className="max-md:contents">
            {section.label && (
              <div className="eyebrow px-3 pt-5 pb-2 max-md:hidden">{section.label}</div>
            )}
            <nav className="flex flex-col gap-1 max-md:contents">
              {section.items.map(({ children: subItems, ...item }) => (
                <Fragment key={item.key ?? item.label}>
                  <NavItem {...item} />
                  {/* Sub-items show only while their place is open; on a narrow screen they run inline after it. */}
                  {item.active && subItems?.length > 0 && (
                    <div className="ml-[21px] flex flex-col gap-1 border-l border-hairline pl-2 max-md:contents">
                      {subItems.map((subItem) => (
                        <NavItem key={subItem.key} {...subItem} sub />
                      ))}
                    </div>
                  )}
                </Fragment>
              ))}
            </nav>
          </div>
        ))}

        {/* Students and advisors open the account panel; an alum keeps the dropdown. */}
        {hasPanel ? (
          <PanelChip user={user} character={character} />
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger data-tour="account" className={CHIP_CLASS}>
              <ChipFace user={user} character={character} />
              <ChevronsUpDown className="size-3.5 shrink-0 text-muted-ink-2 max-md:hidden" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-[212px]">
              <DropdownMenuLabel className="text-[11.5px] font-normal text-muted-ink">
                {user.email}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onSignOut}>
                <LogOut className="size-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </aside>

      <main className={cn("min-w-0", !fullBleed && "px-4 py-5 md:px-10 md:py-8")}>
        {/* An appointment under way shows its huddle above everything, for its advisor and its student. */}
        <Huddle />
        <Fragment key={tourRound}>
          {fullBleed ? children : <div className="mx-auto max-w-[1240px]">{children}</div>}
        </Fragment>
      </main>
    </div>
  );
}

/**
 * The shell around every signed-in page. A student or an advisor also gets the
 * account panel, opened from the chip or by `?panel=` (SCRUM-223); an alum
 * keeps the chip's dropdown.
 */
export function AppShell({ user, onSignOut, fullBleed = false, ...layout }) {
  const role = sessionRole(useContext(AuthContext)?.session);
  const hasPanel = role === "STUDENT" || role === "ADVISOR";
  // Bumped by the panel's Show the tour again: the page remounts, so its walkthrough reads "unseen" afresh.
  const [tourRound, setTourRound] = useState(0);
  return (
    <AccountPanelProvider>
      <ShellLayout {...layout} user={user} onSignOut={onSignOut} fullBleed={fullBleed} hasPanel={hasPanel} tourRound={tourRound} />
      {hasPanel && (
        <AccountPanel role={role} user={user} onSignOut={onSignOut} onTourReset={() => setTourRound((n) => n + 1)} />
      )}
    </AccountPanelProvider>
  );
}
