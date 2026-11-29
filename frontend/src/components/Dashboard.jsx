const inr = (n) => Number(n || 0).toLocaleString('en-IN');

export default function Dashboard({ data, text }) {
  if (!data) return null;
  return (
    <>
      <section className="ledger" aria-label="Today">
        <div className="row big"><span>{text.sales}</span><b className="plus">₹{inr(data.sales)}</b></div>
        <div className="row"><span>{text.expenses}</span><b className="minus">₹{inr(data.expenses)}</b></div>
        <div className="row"><span>{text.profit}</span><b>₹{inr(data.profit)}</b></div>
        <div className="row"><span>{text.credit}</span><b className="due">₹{inr(data.credit)}</b></div>
      </section>

      {data.lowStock.length > 0 && (
        <section className="block">
          <h2>{text.lowStock}</h2>
          <div className="chips">
            {data.lowStock.map((p) => <span className="chip warn" key={p._id}>{p.name} · {p.stock} {p.unit}</span>)}
          </div>
        </section>
      )}

      {data.customers.length > 0 && (
        <section className="block">
          <h2>{text.udhaar}</h2>
          <div className="chips">
            {data.customers.map((c) => <span className="chip" key={c._id}>{c.name} · ₹{inr(c.balance)}</span>)}
          </div>
        </section>
      )}
    </>
  );
}
