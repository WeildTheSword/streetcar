import { useLocalSearchParams } from "expo-router";
import { AdvisorStudentsPage } from "../../components/advisor/AdvisorStudentsPage";

/** The advisor's Students tab: `?tab=roster|profiles|insights` (unknown is the Roster). */
export default function AdvisorStudents() {
  const { tab } = useLocalSearchParams();
  return <AdvisorStudentsPage tab={tab} />;
}
