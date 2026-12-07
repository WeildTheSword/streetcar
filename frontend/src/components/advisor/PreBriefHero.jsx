import { Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { BankerPortrait } from "@/components/advisor/BankerPortrait";
import { Button } from "@/components/ui/button";

/** The auto-assembled pre-brief for the advisor's next student. */
export function PreBriefHero({ nextStudent, nextAppointment }) {
  return (
    <div data-tour="prebrief" className="phone-hero mt-4">
      <div className="grid grid-cols-[180px_1fr_260px] items-center gap-8 p-7">
        <BankerPortrait className="mx-auto h-[200px] w-auto" />

        <div>
          <div className="eyebrow flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-mint" />
            Career profile · High confidence
          </div>
          <p className="mt-2.5 text-[15px] text-muted-ink">
            Pre-brief for{" "}
            <span className="font-semibold text-ink">{nextStudent.name}</span>
            {nextAppointment
              ? ` · ${nextAppointment.time} · ${nextAppointment.year} · ${nextAppointment.major}`
              : " · No appointment booked today"}
          </p>
          <div className="mt-2 text-[30px] leading-tight font-extrabold tracking-[-0.025em] text-ink">
            {nextStudent.targetRole}
          </div>
          <div className="mt-5 flex items-center gap-3">
            <div className="h-1.5 w-[160px] overflow-hidden rounded-full bg-[#eeede9]">
              <div
                className="h-full rounded-full bg-mint"
                style={{ width: `${nextStudent.matchPercent}%` }}
              />
            </div>
            <span className="text-[15px] font-semibold whitespace-nowrap text-mint tnum">
              {nextStudent.matchPercent}% match
            </span>
            <span className="text-[13.5px] text-muted-ink">
              · based on GPA {Number(nextStudent.gpa).toFixed(2)}, ACCN-2010 (A) &amp; 3 other metrics
            </span>
          </div>
        </div>

        <div className="border-l border-hairline pl-7">
          <Button asChild variant="outline" className="h-11 w-full text-[15px]">
            <Link
              to={
                nextAppointment?.studentId != null
                  ? `/advisor/students?student=${nextAppointment.studentId}`
                  : "/advisor/students"
              }
            >
              <Eye className="size-3.5" />
              See Student View
            </Link>
          </Button>
          <div className="eyebrow mt-6">
            Adjacent paths
          </div>
          <div className="mt-3 flex flex-col gap-2.5">
            {nextStudent.adjacentPaths.map((path) => (
              <div key={path.title} className="flex items-baseline justify-between gap-3">
                <span className="text-[14px] text-ink-2">{path.title}</span>
                <span className="text-[14px] font-semibold text-ink tnum">
                  {path.fitPercent}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
