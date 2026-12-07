/** A titled card in the phone's look: the heading in small capitals, an optional subtitle and a right-aligned action. */
export function Panel({ title, sub, action, children, ...rest }) {
  return (
    <section {...rest} className="phone-card p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="eyebrow">{title}</h2>
          {sub && <p className="mt-1.5 text-[13.5px] text-muted-ink">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
