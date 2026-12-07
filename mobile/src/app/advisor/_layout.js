import { RoleTabs } from "../../components/RoleTabs";

const TABS = [
  { name: "index", title: "Console", icon: "grid-outline" },
  { name: "students", title: "Students", icon: "people-outline" },
  { name: "appointments", title: "Appointments", icon: "calendar-outline" },
  { name: "messages", title: "Messages", icon: "chatbubble-outline" },
  { name: "profiles", title: "Profiles", icon: "document-text-outline" },
  { name: "account", title: "Account", icon: "person-outline" },
];

export default function AdvisorLayout() {
  return <RoleTabs role="ADVISOR" tabs={TABS} />;
}
