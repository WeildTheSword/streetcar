import { UserRound } from "@/components/icons/navIcons";
import { messagesItem } from "@/components/AppShell";

/**
 * The alum's sidebar: Messages, their home, then Me (/account). `active` is
 * messages or me. Messages has no sub-items for an alum.
 */
export function alumniSections(active) {
  return [
    {
      items: [
        messagesItem(active === "messages"),
        { key: "me", icon: UserRound, label: "Me", to: "/account", active: active === "me" },
      ],
    },
  ];
}
