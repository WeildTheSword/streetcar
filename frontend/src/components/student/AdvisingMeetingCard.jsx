import { SectionCard } from "@/components/student/SectionCard";

/** The highlighted card for the student's next session with their navigator. */
export function AdvisingMeetingCard() {
  return (
    <SectionCard
      eyebrow="Your next advising meeting"
      className="border-[#f3e7c4] bg-[#fdf8e8]"
      data-tour="meeting"
    >
      <div className="mt-3 flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3d3a35] text-[12px] font-semibold tracking-[0.02em] text-[#f4efe2]">
          BH
        </span>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold text-ink">
            Bill Hudlow
          </div>
          <div className="mt-0.5 text-[12.5px] text-muted-ink-2">
            Freeman Career Consultant · Your navigator
          </div>
        </div>
      </div>
      <p className="mt-3.5 border-t border-[#f3e7c4] pt-3 text-[13.5px] leading-normal text-ink-2">
        <b className="font-semibold text-ink">Today · 11:30</b> · Goldring-Woldenberg 340.
        Pre-brief auto-loaded; bring questions on Goldman Round 2.
      </p>
    </SectionCard>
  );
}
