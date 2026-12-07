/* bars of five for a course's fit letter: A+ fills them all, as on the phone */
const FIT_BARS = { "A+": 5, A: 4, "A-": 3, "A−": 3, "B+": 2, B: 2, "B-": 1, "B−": 1 };
export const fitBars = (letter) => FIT_BARS[letter] ?? 1;

/**
 * How well a course fits the target role, as a meter of five bars: the API's
 * letter (A+ best) would read as a grade.
 */
export function FitMeter({ fit }) {
  const on = fitBars(fit);
  return (
    <span
      role="img"
      aria-label={`Fit for your target role: ${on} of 5`}
      className="inline-flex gap-[3px] pt-1"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          data-on={n <= on}
          className={`h-3.5 w-1.5 rounded-[2px] ${n <= on ? "bg-mint" : "bg-[#e6e5e0]"}`}
        />
      ))}
    </span>
  );
}
