import { Router } from 'express';
import { Transaction, Customer, Product } from './models.js';
import { parseUtterance } from './parser.js';
import { llmParse } from './llm.js';
import { seedAll } from './seed.js';

const router = Router();
const t = (lang, hi, en) => (lang === 'en' ? en : hi);
const inr = (n) => Number(n).toLocaleString('en-IN');

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

async function todayTotals() {
  const rows = await Transaction.aggregate([
    { $match: { date: { $gte: startOfToday() } } },
    { $group: { _id: '$type', sum: { $sum: '$amount' } } },
  ]);
  const m = Object.fromEntries(rows.map((r) => [r._id, r.sum]));
  return { sales: m.sale || 0, expenses: m.expense || 0 };
}
async function outstanding() {
  const r = await Customer.aggregate([{ $group: { _id: null, sum: { $sum: '$balance' } } }]);
  return r[0]?.sum || 0;
}
const lowStock = () => Product.find({ $expr: { $lte: ['$stock', '$minStock'] } }).sort('stock').lean();

async function answerQuery(kind, lang) {
  const { sales, expenses } = await todayTotals();
  if (kind === 'sale') return t(lang, `Aaj ki total sale ${inr(sales)} rupaye hui hai.`, `Today's total sales are ${inr(sales)} rupees.`);
  if (kind === 'expense') return t(lang, `Aaj ${inr(expenses)} rupaye ka kharcha hua hai.`, `Today's expenses are ${inr(expenses)} rupees.`);
  if (kind === 'profit') {
    return t(lang,
      `Aaj ki sale ${inr(sales)} aur kharcha ${inr(expenses)} rupaye hai, yaani ${inr(sales - expenses)} rupaye ki kamai.`,
      `Sales are ${inr(sales)} and expenses ${inr(expenses)}, so you earned ${inr(sales - expenses)} rupees today.`);
  }
  if (kind === 'credit') {
    const top = await Customer.find({ balance: { $gt: 0 } }).sort('-balance').limit(3).lean();
    const list = top.map((c) => `${c.name} ${inr(c.balance)}`).join(', ');
    const total = inr(await outstanding());
    return t(lang, `Aapka total udhaar ${total} rupaye hai. ${list}.`, `Total udhaar outstanding is ${total} rupees. ${list}.`);
  }
  const low = await lowStock();
  if (!low.length) return t(lang, 'Abhi sab samaan kaafi hai.', 'All items are well stocked right now.');
  const list = low.map((p) => `${p.name} (${p.stock} ${p.unit})`).join(', ');
  return t(lang, `Ye samaan khatam hone wala hai: ${list}.`, `These items are running low: ${list}.`);
}

function confirmText(parsed, lang) {
  const parts = parsed.drafts.map((d) => {
    if (d.type === 'sale') {
      const named = d.items.length > 1 || (d.items[0] && d.items[0].name !== 'general');
      const detail = named ? ` (${d.items.map((i) => `${i.name} ${inr(i.amount)}`).join(', ')})` : '';
      return t(lang, `${inr(d.amount)} rupaye ki sale${detail}`, `a sale of ${inr(d.amount)} rupees${detail}`);
    }
    if (d.type === 'expense') return t(lang, `${inr(d.amount)} rupaye ka expense`, `an expense of ${inr(d.amount)} rupees`);
    if (d.type === 'credit') return t(lang, `${d.customer} ke naam ${inr(d.amount)} rupaye ka udhaar`, `${inr(d.amount)} rupees udhaar for ${d.customer}`);
    return t(lang, `${d.customer} se ${inr(d.amount)} rupaye wapas`, `${inr(d.amount)} rupees repaid by ${d.customer}`);
  });
  const joined = parts.join(t(lang, ' aur ', ' and '));
  const big = parsed.large ? t(lang, 'Ye badi rakam hai, dhyan se suniye. ', 'This is a large amount, please check. ') : '';
  return t(lang, `${big}Maine suna: ${joined}. Kya ye sahi hai?`, `${big}I heard: ${joined}. Is this correct?`);
}

async function commit(drafts, lang, rawText) {
  const replies = [];
  for (const d of drafts) {
    await Transaction.create({ ...d, rawText });
    if (d.customer) {
      const key = d.customer.toLowerCase();
      const delta = d.type === 'credit' ? d.amount : -d.amount;
      let c = await Customer.findOneAndUpdate(
        { key },
        { $inc: { balance: delta }, $set: { updatedAt: new Date() }, $setOnInsert: { name: d.customer } },
        { upsert: true, new: true }
      );
      if (c.balance < 0) c = await Customer.findOneAndUpdate({ key }, { balance: 0 }, { new: true });
      replies.push(d.type === 'credit'
        ? t(lang, `${d.customer} ke naam ${inr(d.amount)} rupaye ka udhaar add kar diya hai.`, `Added ${inr(d.amount)} rupees udhaar for ${d.customer}.`)
        : t(lang, `${d.customer} se ${inr(d.amount)} rupaye wapas mil gaye. Baaki udhaar ${inr(c.balance)} rupaye.`, `Received ${inr(d.amount)} rupees from ${d.customer}. Remaining udhaar: ${inr(c.balance)}.`));
    } else if (d.type === 'sale') {
      replies.push(t(lang, `${inr(d.amount)} rupaye ki sale record ho gayi.`, `Sale of ${inr(d.amount)} rupees recorded.`));
    } else {
      replies.push(t(lang, `${inr(d.amount)} rupaye ka expense successfully record ho gaya.`, `Expense of ${inr(d.amount)} rupees recorded.`));
    }
  }
  return replies.join(' ');
}

// Understand a sentence. Questions are answered, expenses saved, sales/udhaar wait for "haan".
router.post('/assistant/parse', async (req, res, next) => {
  try {
    const { text, lang = 'hi' } = req.body;
    let parsed = parseUtterance(text);
    if (parsed.kind === 'unknown') parsed = (await llmParse(text)) || parsed;

    if (parsed.kind === 'query') return res.json({ kind: 'query', reply: await answerQuery(parsed.query, lang) });
    if (parsed.kind === 'actions') {
      if (parsed.needsConfirm) {
        return res.json({ kind: 'confirm', drafts: parsed.drafts, rawText: parsed.rawText, reply: confirmText(parsed, lang) });
      }
      return res.json({ kind: 'saved', reply: await commit(parsed.drafts, lang, parsed.rawText) });
    }
    const reply = parsed.why === 'name'
      ? t(lang, 'Kiska naam tha? Kripya naam ke saath dobara bolein.', 'Whose name was it? Please say it again with the name.')
      : parsed.why === 'amount'
        ? t(lang, 'Rakam samajh nahi aayi. Kripya dobara bolein, jaise "500 rupaye".', 'I did not catch the amount. Please say it again, like "500 rupees".')
        : t(lang, 'Mujhe samajh nahi aaya. Kripya dobara bolein.', 'I did not understand. Please say it again.');
    res.json({ kind: 'unclear', reply });
  } catch (e) { next(e); }
});

router.post('/assistant/commit', async (req, res, next) => {
  try {
    const { drafts, lang = 'hi', rawText } = req.body;
    if (!Array.isArray(drafts) || !drafts.length) return res.status(400).json({ error: 'no drafts' });
    res.json({ reply: await commit(drafts, lang, rawText) });
  } catch (e) { next(e); }
});

router.get('/dashboard', async (_req, res, next) => {
  try {
    const { sales, expenses } = await todayTotals();
    const [credit, recent, low, customers] = await Promise.all([
      outstanding(),
      Transaction.find().sort('-date').limit(12).lean(),
      lowStock(),
      Customer.find({ balance: { $gt: 0 } }).sort('-balance').lean(),
    ]);
    res.json({ sales, expenses, profit: sales - expenses, credit, recent, lowStock: low, customers });
  } catch (e) { next(e); }
});

router.post('/seed/reset', async (_req, res, next) => {
  try { await seedAll(); res.json({ ok: true }); } catch (e) { next(e); }
});

router.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'server error' }); });

export default router;
