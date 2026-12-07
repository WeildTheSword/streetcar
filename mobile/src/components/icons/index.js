import { BookOpen } from "./book-open";
import { CalendarDays } from "./calendar-days";
import { FileText } from "./file-text";
import { House } from "./house";
import { MessageCircle } from "./message-circle";
import { LayoutDashboard } from "./layout-dashboard";
import { User } from "./user";
import { Users } from "./users";

/* The tab bar's icon names (Ionicons-style, as the layouts spell them) to the
   animated Lucide icon that stands for each, one file apiece. */
export const TAB_ICONS = {
  home: House,
  calendar: CalendarDays,
  book: BookOpen,
  "document-text": FileText,
  person: User,
  grid: LayoutDashboard,
  people: Users,
  chatbubble: MessageCircle,
};
