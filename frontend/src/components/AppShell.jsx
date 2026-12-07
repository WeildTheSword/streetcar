import { ChevronsUpDown, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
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
import streetcarFrozen from "@/assets/streetcar-frozen.png";

function NavItem({ icon: Icon, label, count, active, to }) {
  // The phone's tab bar: muted until chosen, then burgundy, icon and label alike.
  const className = cn(
    "flex w-full items-center gap-3 rounded-[10px] border border-transparent px-3 py-2 text-left",
    "text-[14px] font-medium text-muted-ink transition-colors duration-150",
    "hover:bg-white/70 hover:text-ink focus-visible:ring-[3px] focus-visible:ring-burgundy/25 focus-visible:outline-none",
    active && "border-hairline bg-surface font-semibold text-burgundy hover:bg-surface hover:text-burgundy",
  );
  const content = (
    <>
      <Icon
        className={cn("size-[18px] shrink-0", active ? "text-burgundy" : "text-muted-ink-2")}
        strokeWidth={active ? 2 : 1.7}
      />
      {label}
      {count != null && (
        <span className="ml-auto rounded-full bg-hairline/80 px-2 py-px text-[11.5px] font-semibold text-muted-ink tnum">
          {count}
        </span>
      )}
    </>
  );

  // Items with a destination are real links; the rest stay as placeholders.
  if (to) {
    return (
      <Link to={to} className={className} aria-current={active ? "page" : undefined}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={className}>
      {content}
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
export function AppShell({ sections, user, onSignOut, fullBleed = false, children }) {
  const character = useCharacter();
  return (
    <div className="relative isolate grid min-h-screen grid-cols-[240px_1fr]">
      <div className="pastel-backdrop" aria-hidden="true" />
      {/* Sticky so the account menu, and sign out, stay reachable on long pages. */}
      <aside className="sticky top-0 flex h-screen flex-col overflow-y-auto border-r border-hairline bg-sidebar-bg px-3 py-4">
        <div className="flex justify-center px-2.5 pt-1 pb-4">
          <img src={streetcarFrozen} alt="Streetcar" className="h-[58px] w-auto" draggable={false} />
        </div>

        {sections.map((section) => (
          <div key={section.label ?? "root"}>
            {section.label && (
              <div className="eyebrow px-3 pt-5 pb-2">{section.label}</div>
            )}
            <nav className="flex flex-col gap-1">
              {section.items.map((item) => (
                <NavItem key={item.label} {...item} />
              ))}
            </nav>
          </div>
        ))}

        {user.badge && (
          <img
            src={user.badge}
            alt=""
            className="mt-auto w-[132px] self-center opacity-95"
          />
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            data-tour="account"
            className={cn(
              "mt-auto flex items-center gap-2.5 rounded-[10px] border border-hairline bg-surface px-2.5 py-2 text-left",
              "transition-colors hover:bg-white/80 focus-visible:ring-[3px]",
              "focus-visible:ring-burgundy/25 focus-visible:outline-none",
              user.badge && "mt-3",
            )}
          >
            <CharacterAvatar character={character} initials={user.initials} size={34} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[13.5px] font-semibold text-ink">
                {user.name}
              </span>
              <span className="block truncate text-[12px] text-muted-ink">
                {user.subtitle}
              </span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted-ink-2" />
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
      </aside>

      <main className={cn("min-w-0", !fullBleed && "px-10 py-8")}>
        {/* An appointment under way shows its huddle above everything, for its advisor and its student. */}
        <Huddle />
        {fullBleed ? children : <div className="mx-auto max-w-[1240px]">{children}</div>}
      </main>
    </div>
  );
}
