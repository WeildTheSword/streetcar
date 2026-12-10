import { RoleTabs } from "../../components/RoleTabs";

/* the web sidebar's five places, in its order (S15) */
const TABS = [
  { name: "index", title: "My Path", icon: "home-outline" },
  { name: "courses", title: "Courses", icon: "book-outline" },
  { name: "messages", title: "Messages", icon: "chatbubble-outline" },
  { name: "resume", title: "Resume", icon: "scroll-text" },
  { name: "applications", title: "Applications", icon: "briefcase" },
];
const HIDDEN = ["schedule", "profiles", "account"];

export default function StudentLayout() {
  return <RoleTabs role="STUDENT" tabs={TABS} hidden={HIDDEN} />;
}
