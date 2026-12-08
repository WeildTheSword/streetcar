/* The hero's words on My Path (frame 16): the greeting by the time of day,
   the student's first name in heavy caps with a period, and the fit line,
   the real match percent for the role they are aiming at. */

/** MORNING before noon, AFTERNOON until five, EVENING after. */
const partOfDay = (now) => {
  const hour = now.getHours();
  if (hour < 12) return "MORNING";
  if (hour < 17) return "AFTERNOON";
  return "EVENING";
};

/** "an" before a number said with a vowel sound (8, 11, 18, 80 to 89), else "a". */
const article = (percent) => (/^(8|11$|18$)/.test(String(percent)) ? "an" : "a");

/** `percent` the match for `role`; `now` the time the greeting is for. */
export function PathHeader({ firstName, percent, role, now = new Date() }) {
  const caps = "font-black tracking-[-0.045em] text-ink uppercase";
  return (
    <div>
      <h1 className={`text-[clamp(52px,7vw,84px)] leading-[0.92] ${caps}`}>
        <span className="block">{partOfDay(now)},</span>{" "}
        <span className="block">{`${(firstName ?? "").toUpperCase()}.`}</span>
      </h1>
      <p data-testid="fit-line" className={`mt-7 max-w-[520px] text-[clamp(24px,2.6vw,34px)] leading-[1.05] ${caps}`}>
        {`YOU ARE ${article(percent).toUpperCase()} `}
        <span className="underline decoration-[3px] underline-offset-[5px]">{percent}%</span>
        {` FIT FOR ${(role ?? "").toUpperCase()}.`}
      </p>
    </div>
  );
}
