// Rule-based parser for Hindi / Hinglish shop talk. No API key needed.
// It handles Roman and Devanagari text, digits or number words ("teen sau").

const UNITS = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chah: 6, saat: 7, aath: 8, nau: 9,
  das: 10, bees: 20, tees: 30, chalis: 40, pachas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90,
  dhai: 2.5, derh: 1.5, dedh: 1.5,
};
const MULT = { sau: 100, hazaar: 1000, hajaar: 1000, hazar: 1000, lakh: 100000 };
const CURRENCY = /^(rupaye|rupaya|rupees|rupee|rs|rupiya|रुपये|रुपया|रूपये)$/;
const DEV_DIGITS = '०१२३४५६७८९';

const RX = {
  payment: /wapas|vapas|chuka|chukaye|chukta|jama|returned|paid back|bhugtan|वापस|चुका|जमा/,
  credit: /udhaar|udhar|udhari|उधार|credit|baaki|बाकी/,
  expense: /khareed|kharid|kharcha|kharch|expense|खरीद|खर्च|kiraya|bijli|bill/,
  sale: /becha|bechi|beche|bechna|bikri|\bbik(a|i|e)\b|sale|sold|बेच|बिक्री|सेल/,
};
const QUERY_WORD = /kitn|kaun|kya|how much|what|total|कितन|कौन|क्या|\?/;
const QUERY_KIND = [
  ['stock', /khatam|khatm|stock|low|खत्म|स्टॉक|कम/],
  ['profit', /kamai|kamaai|munafa|profit|nafa|कमाई|मुनाफा/],
  ['credit', /udhaar|udhar|उधार|baaki|बाकी|credit/],
  ['expense', /kharcha|kharch|expense|खर्च/],
  ['sale', /sale|bikri|becha|बिक्री|सेल/],
];
const NOT_NAMES = new Set(['aaj', 'maine', 'mene', 'usne', 'isne', 'unhone', 'ye', 'wo', 'woh', 'kal', 'ek', 'main', 'मैंने', 'आज']);
const ITEM_STOP = new Set(['becha', 'bechi', 'beche', 'hui', 'hua', 'hue', 'kharida', 'kharidi', 'kharide', 'sale', 'aaj', 'liya', 'diya',
  'rupaye', 'rupees', 'rs', 'ka', 'ki', 'ke', 'sold', 'bought', 'hai', 'ho', 'gayi', 'gaya', 'maine', 'mene', 'ne', 'ko', 'se', 'main', 'मैंने', 'आज']);

export function normalize(raw) {
  let s = String(raw || '').toLowerCase();
  s = s.replace(/[०-९]/g, (d) => DEV_DIGITS.indexOf(d));
  s = s.replace(/(\d),(?=\d)/g, '$1').replace(/₹/g, ' rs ').replace(/[।!?]/g, ' ').replace(/\.(?=\s|$)/g, ' ');
  return wordsToDigits(s.split(/\s+/).filter(Boolean)).join(' ');
}

// "teen sau" -> 300, "2 hazaar paanch sau" -> 2500. Standalone small words only count before "rupaye".
function wordsToDigits(tokens) {
  const isNum = (t) => /^\d+(\.\d+)?$/.test(t) || t in UNITS || t in MULT;
  const out = [];
  for (let i = 0; i < tokens.length; ) {
    if (!isNum(tokens[i])) { out.push(tokens[i++]); continue; }
    let j = i;
    while (j < tokens.length && isNum(tokens[j])) j++;
    const run = tokens.slice(i, j);
    const hasMult = run.some((t) => t in MULT);
    const allDigits = run.every((t) => /^\d/.test(t));
    if (hasMult || allDigits || CURRENCY.test(tokens[j] || '')) {
      let total = 0, cur = 0;
      for (const t of run) {
        if (t in MULT) {
          if (MULT[t] === 100) cur = (cur || 1) * 100;
          else { total += (cur || 1) * MULT[t]; cur = 0; }
        } else cur += t in UNITS ? UNITS[t] : Number(t);
      }
      out.push(String(Math.round(total + cur)));
    } else out.push(...run);
    i = j;
  }
  return out;
}

const detectType = (seg) => {
  const hasName = /\s(ne|ko|ने|को)\s/.test(` ${seg} `);
  if (RX.payment.test(seg) && (hasName || RX.credit.test(seg))) return 'payment';
  if (RX.credit.test(seg)) return 'credit';
  if (RX.expense.test(seg)) return 'expense';
  if (RX.sale.test(seg)) return 'sale';
  return null;
};

const getAmount = (seg) => {
  const m = seg.match(/\d+(\.\d+)?/);
  return m ? Math.round(Number(m[0])) : 0;
};

const getCustomer = (seg) => {
  const m = seg.match(/([\p{L}\p{M}]+)\s+(?:ne|ko|ने|को)(?=\s|$)/u);
  if (!m || NOT_NAMES.has(m[1])) return null;
  return m[1].charAt(0).toUpperCase() + m[1].slice(1);
};

const getItem = (seg) => {
  const m = seg.match(/\d+\s*(?:rupaye|rupees|rs|रुपये)?\s*(?:ki|ka|ke|की|का|के)\s+(.+)/);
  const words = (m ? m[1] : '').split(' ').filter((w) => w && !ITEM_STOP.has(w) && !/^\d/.test(w));
  return words.join(' ') || 'general';
};

export function parseUtterance(raw) {
  const rawText = String(raw || '');
  const text = normalize(rawText);
  if (!text) return { kind: 'unclear', why: 'empty' };

  const isQuestion = QUERY_WORD.test(rawText.toLowerCase()) && !/\d/.test(text);
  if (isQuestion) {
    const hit = QUERY_KIND.find(([, rx]) => rx.test(text));
    if (hit) return { kind: 'query', query: hit[0] };
  }

  // split into clauses; a clause without a verb borrows it from a neighbour ("chini aur aata becha")
  const segs = text.split(/\s+(?:aur|and|tatha|और)\s+/);
  const types = segs.map(detectType);
  for (let i = types.length - 2; i >= 0; i--) if (!types[i]) types[i] = types[i + 1];
  for (let i = 1; i < types.length; i++) if (!types[i]) types[i] = types[i - 1];
  if (types.every((t) => !t)) return { kind: 'unknown' };

  const sale = { type: 'sale', amount: 0, items: [] };
  const expense = { type: 'expense', amount: 0, items: [] };
  const others = [];
  let missing = false;

  segs.forEach((seg, i) => {
    const type = types[i];
    const amount = getAmount(seg);
    if (!type) return;
    if (!amount) { missing = 'amount'; return; }
    if (type === 'sale' || type === 'expense') {
      const bucket = type === 'sale' ? sale : expense;
      bucket.amount += amount;
      bucket.items.push({ name: getItem(seg), amount });
    } else {
      const customer = getCustomer(seg);
      if (!customer) { missing = 'name'; return; }
      others.push({ type, amount, customer });
    }
  });

  if (missing) return { kind: 'unclear', why: missing };
  const drafts = [sale, expense].filter((d) => d.amount > 0).concat(others);
  if (!drafts.length) return { kind: 'unclear', why: 'amount' };
  const large = drafts.some((d) => d.amount >= 5000);
  const needsConfirm = large || drafts.some((d) => d.type !== 'expense');
  return { kind: 'actions', drafts, needsConfirm, large, rawText };
}
