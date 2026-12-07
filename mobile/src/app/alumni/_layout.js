import { RoleTabs } from "../../components/RoleTabs";

/* on the website an alum reaches My Account only, so the phone has the one tab */
const TABS = [{ name: "index", title: "Account", icon: "person-outline" }];

export default function AlumniLayout() {
  return <RoleTabs role="ALUMNI" tabs={TABS} />;
}
