import { RoleTabs } from "../../components/RoleTabs";

/* the web sidebar's three places (A01) */
const TABS = [
  { name: "index", title: "Today", icon: "sun" },
  { name: "students", title: "Students", icon: "people-outline" },
  { name: "messages", title: "Messages", icon: "chatbubble-outline" },
];
const HIDDEN = ["appointments", "profiles", "account"];

export default function AdvisorLayout() {
  return <RoleTabs role="ADVISOR" tabs={TABS} hidden={HIDDEN} />;
}
