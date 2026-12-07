import { SectionCard } from "@/components/student/SectionCard";

/** The concerns the student has raised ahead of their advising meeting, as the phone's card: plain paragraphs, the title bold. */
export function ConcernsCard({ concerns }) {
  return (
    <SectionCard eyebrow="What's on your mind">
      <div className="mt-1 flex flex-col gap-2">
        {concerns.map((concern) => (
          <p key={concern.title} className="text-[13.5px] leading-normal text-ink-2">
            <b className="font-semibold text-ink">{concern.title}.</b> {concern.detail}
          </p>
        ))}
      </div>
    </SectionCard>
  );
}
