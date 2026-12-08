import {
  BookOpen,
  Briefcase,
  GraduationCap,
  Home,
  ScrollText,
  UserCheck,
} from "@/components/icons/navIcons";
import { messagesItem } from "@/components/AppShell";

// Pages that have not moved yet still name themselves by their old keys.
const LEGACY = { schedule: "courses", alumni: "messages", appointments: "path", fingerprint: "path" };

const SUBS = [
  ["alumni", GraduationCap, "Alumni"],
  ["advisors", UserCheck, "Advisors"],
];

/**
 * The student console's sidebar, shared by every student page: five places,
 * My Path, Courses, Messages, Resume and Applications, with no group labels.
 * `active` is path, courses, messages, resume or applications (the old keys
 * schedule, alumni, appointments and fingerprint still work). `counts` is
 * GET /me/summary; the badges stay hidden until it has loaded. `messages` is
 * useMessagesNavCounts(): the unread badge and the Alumni and Advisors
 * sub-items' counts.
 */
export function studentSections(active, counts, messages) {
  const place = LEGACY[active] ?? active;
  const item = (key, icon, label, to, count) => ({ key, icon, label, to, active: place === key, count });
  // The old alumni page is the Alumni sub-item's place.
  const inbox = active === "alumni" ? { ...messages, filter: messages?.filter ?? "alumni" } : messages;
  return [
    {
      items: [
        item("path", Home, "My Path", "/student"),
        item("courses", BookOpen, "Courses", "/student/courses"),
        messagesItem(place === "messages", inbox, SUBS),
        item("resume", ScrollText, "Resume", "/student/resume"),
        item("applications", Briefcase, "Applications", "/student/applications", counts?.applications),
      ],
    },
  ];
}

/** The account chip at the foot of the student sidebar. */
export function studentShellUser(session) {
  return {
    name: session.displayName,
    subtitle: session.subtitle,
    initials: session.initials,
    email: session.email,
  };
}
