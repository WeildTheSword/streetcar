import { RoleTabs } from "../../components/RoleTabs";

/* on the website an alum reaches My Account; the phone adds Messages (SCRUM-196) */
const TABS = [
  { name: "index", title: "Account", icon: "person-outline" },
  { name: "messages", title: "Messages", icon: "chatbubble-outline" },
];

export default function AlumniLayout() {
  return <RoleTabs role="ALUMNI" tabs={TABS} />;
}
