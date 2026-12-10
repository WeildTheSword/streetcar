import { RoleTabs } from "../../components/RoleTabs";

/* an alum lands on Messages, as on the website; Me holds their account (M01, M07) */
const TABS = [
  { name: "index", title: "Messages", icon: "chatbubble-outline" },
  { name: "me", title: "Me", icon: "portrait" },
];
const HIDDEN = ["messages"];

export default function AlumniLayout() {
  return <RoleTabs role="ALUMNI" tabs={TABS} hidden={HIDDEN} />;
}
