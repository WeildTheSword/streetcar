import { Star } from "lucide-react";

/**
 * A professor's RateMyProfessors figures, as the API gives them: the score out
 * of 5, how many ratings it rests on and the difficulty, linking to the
 * professor's RMP page. With no rating it says so rather than guess.
 */
export function RmpLine({ rating, instructor }) {
  if (!rating) return <div className="mt-1 text-[12px] text-muted-ink-2">No RMP rating</div>;
  const parts = [`${rating.score.toFixed(1)} RMP`, `${rating.count} ${rating.count === 1 ? "rating" : "ratings"}`];
  if (rating.difficulty != null) parts.push(`difficulty ${rating.difficulty.toFixed(1)}`);
  const who = instructor ? ` for ${instructor}` : "";
  const label = `Rate My Professors: ${rating.score.toFixed(1)} out of 5 from ${rating.count} ratings${who}`;
  const content = (
    <>
      <Star className="size-3 fill-[#E9A23B] text-[#E9A23B]" aria-hidden="true" />
      {parts.join(" · ")}
    </>
  );
  const className = "mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-ink-2";
  return rating.url ? (
    <a href={rating.url} target="_blank" rel="noreferrer" aria-label={label} className={`${className} hover:underline`}>
      {content}
    </a>
  ) : (
    <span aria-label={label} className={className}>
      {content}
    </span>
  );
}
