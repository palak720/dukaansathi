const inr = (n) => Number(n).toLocaleString('en-IN');

export default function ConfirmCard({ pending, text, onYes, onNo }) {
  return (
    <section className="confirm" aria-live="polite">
      <p className="confirm-text">{pending.reply}</p>
      <ul className="confirm-list">
        {pending.drafts.map((d, i) => (
          <li key={i}>
            <span>{d.customer ? `${d.customer}` : d.items?.map((x) => x.name).join(', ')}</span>
            <b>₹{inr(d.amount)}</b>
          </li>
        ))}
      </ul>
      <div className="confirm-actions">
        <button className="btn yes" onClick={onYes}>✔ {text.yes}</button>
        <button className="btn no" onClick={onNo}>✖ {text.no}</button>
      </div>
    </section>
  );
}
