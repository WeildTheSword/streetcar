import { RoleTabs } from "../../components/RoleTabs";

const TABS = [
  { name: "index", title: "Portal", icon: "home-outline" },
  { name: "schedule", title: "Schedule", icon: "calendar-outline" },
  { name: "courses", title: "Courses", icon: "book-outline" },
  { name: "messages", title: "Messages", icon: "chatbubble-outline" },
  { name: "profiles", title: "Profiles", icon: "document-text-outline" },
  { name: "account", title: "Account", icon: "person-outline" },
];

export default function StudentLayout() {
  return <RoleTabs role="STUDENT" tabs={TABS} />;
}
