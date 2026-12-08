import { ViewHeader } from "./AccountPanelContext";
import SubmissionsPage from "@/pages/SubmissionsPage";

/**
 * Academic profile (frames 47 to 49): the submissions page, its list, create
 * and edit, as it is, inside the panel. Delete stays the advisor's.
 */
export function AcademicView({ onBack }) {
  return (
    <>
      <ViewHeader title="Academic profile." onBack={onBack} />
      <div className="px-6 py-6">
        <SubmissionsPage />
      </div>
    </>
  );
}
