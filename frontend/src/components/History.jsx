const inr = (n) => Number(n).toLocaleString('en-IN');
const time = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function History({ items, text }) {
  const label = { sale: text.sale, expense: text.expense, credit: text.creditTx, payment: text.payment };
  return (
    <section className="block">
      <h2>{text.recent}</h2>
      {items.length === 0 && <p className="muted">{text.empty}</p>}
      <ul className="history">
        {items.map((t) => (
          <li key={t._id} className={t.type}>
            <div>
              <strong>{label[t.type]}</strong>
              <small>{t.customer || t.items?.map((i) => i.name).join(', ')} · {time(t.date)}</small>
            </div>
            <b>{t.type === 'expense' || t.type === 'payment' ? '−' : '+'}₹{inr(t.amount)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
