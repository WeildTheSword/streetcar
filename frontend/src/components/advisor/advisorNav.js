import { Backpack, GraduationCap, Sun, Users } from "@/components/icons/navIcons";
import { messagesItem } from "@/components/AppShell";

// Pages that have not moved yet still name themselves by their old keys.
const LEGACY = {
  portal: "today",
  appointments: "today",
  logs: "today",
  performance: "today",
  account: "today",
  trends: "students",
  outcomes: "students",
  reports: "students",
  alumni: "messages",
};

const SUBS = [
  ["students", Backpack, "Students"],
  ["alumni", GraduationCap, "Alumni"],
];

/**
 * The advisor console's sidebar, shared by every advisor page: three places,
 * Today, Students and Messages, with no group labels. `active` is today,
 * students or messages (the old page keys still work). `messages` is
 * useMessagesNavCounts(): the unread badge and the Students and Alumni
 * sub-items' counts.
 */
export function advisorSections(active, messages) {
  const place = LEGACY[active] ?? active;
  // The old alumni database is the Alumni sub-item's place.
  const inbox = active === "alumni" ? { ...messages, filter: messages?.filter ?? "alumni" } : messages;
  return [
    {
      items: [
        { key: "today", icon: Sun, label: "Today", to: "/advisor", active: place === "today" },
        { key: "students", icon: Users, label: "Students", to: "/advisor/students", active: place === "students" },
        messagesItem(place === "messages", inbox, SUBS),
      ],
    },
  ];
}

/** The account chip at the foot of the advisor sidebar. */
export function advisorShellUser(session) {
  return {
    name: session.displayName,
    subtitle: session.subtitle,
    initials: session.initials,
    email: session.email,
  };
}
