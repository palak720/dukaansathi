// Rule-based parser for Hindi / Hinglish shop talk. No API key needed.
// It handles Roman and Devanagari text, digits or number words ("teen sau").

const UNITS = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chah: 6, saat: 7, aath: 8, nau: 9,
  das: 10, bees: 20, tees: 30, chalis: 40, pachas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90,
  dhai: 2.5, derh: 1.5, dedh: 1.5,
  // Devanagari number words (Chrome often returns Hindi speech in Devanagari)
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90, 'ढाई': 2.5, 'डेढ़': 1.5, 'डेढ': 1.5,
};
const MULT = { sau: 100, hazaar: 1000, hajaar: 1000, hazar: 1000, lakh: 100000, 'सौ': 100, 'हज़ार': 1000, 'हजार': 1000, 'लाख': 100000 };
const CURRENCY = /^(rupaye|rupaya|rupees|rupee|rs|rupiya|रुपये|रुपया|रूपये|रुपए|रूपए|रुपैया|रुपीस|रुपीज)$/;
const DEV_DIGITS = '०१२३४५६७८९';

const RX = {
  payment: /wapas|vapas|chuka|chukaye|chukta|jama|returned|repaid|paid back|bhugtan|वापस|चुका|जमा/,
  credit: /udhaar|udhar|udhari|उधार|credit|क्रेडिट|baaki|बाकी/,
  expense: /khareed|kharid|kharcha|kharch|expense|एक्सपेंस|बॉट|bought|purchased|spent|spend|खरीद|खर्च|kiraya|bijli|bill/,
  sale: /becha|bechi|beche|bechna|bikri|\bbik(a|i|e)\b|sale|sold|sell|बेच|बच्च|सोल्ड|सेल्स|बिक्री|बिका|बिकी|बिके|सेल/,
};
const QUERY_WORD = /kitn|kaun|kya|batao|bataiye|bata do|how much|what|total|कितन|कौन|क्या|बताओ|बताइए|बता दो|टोटल|हाउ मच|\?/;
const QUERY_KIND = [
  ['stock', /khatam|khatm|stock|low|running out|खत्म|स्टॉक|कम/],
  ['profit', /kamai|kamaai|munafa|profit|nafa|कमाई|मुनाफा/],
  ['credit', /udhaar|udhar|उधार|baaki|बाकी|credit|क्रेडिट/],
  ['expense', /kharcha|kharch|khareed|kharid|expense|spent|spend|bought|buy|purchase|खर्च|खरीद/],
  ['sale', /sale|sales|sold|sell|bikri|becha|bechi|बिक्री|बिका|बेच|बिक|सेल/],
  ['summary', /hisab|hisaab|summary|हिसाब|सारांश/],
];
const NOT_NAMES = new Set(['aaj', 'maine', 'mene', 'usne', 'isne', 'unhone', 'ye', 'wo', 'woh', 'kal', 'ek', 'main', 'मैंने', 'आज', 'today', 'i', 'he', 'she', 'they', 'we', 'you', 'my']);
const ITEM_STOP = new Set(['becha', 'bechi', 'beche', 'hui', 'hua', 'hue', 'kharida', 'kharidi', 'kharide', 'sale', 'aaj', 'liya', 'diya',
  'rupaye', 'rupees', 'rs', 'ka', 'ki', 'ke', 'sold', 'bought', 'hai', 'ho', 'gayi', 'gaya', 'maine', 'mene', 'ne', 'ko', 'se', 'main', 'मैंने', 'आज',
  'बेचा', 'बेची', 'बेचे', 'हुई', 'हुआ', 'हुए', 'खरीदा', 'खरीदी', 'खरीदे', 'सेल', 'लिया', 'दिया', 'रुपये', 'रुपए', 'का', 'की', 'के',
  'है', 'हो', 'गई', 'गया', 'ने', 'को', 'से', 'में', 'today', 'for', 'the', 'a', 'of']);

export function normalize(raw) {
  let s = String(raw || '').toLowerCase();
  s = s.replace(/\u093c/g, '');                       // drop nukta so ख़र्चा and खर्चा match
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
  const hasName = getCustomer(seg) !== null;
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

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
const getCustomer = (seg) => {
  let m = seg.match(/([\p{L}\p{M}]+)\s+(?:ne|ko|ने|को)(?=\s|$)/u);
  if (m && !NOT_NAMES.has(m[1])) return cap(m[1]);
  // English: "Ramesh took 300 credit", "gave 300 credit to Ramesh"
  m = seg.match(/([a-z]+)\s+(?:took|borrowed|paid|repaid|returned|gave)\b/);
  if (m && !NOT_NAMES.has(m[1])) return cap(m[1]);
  m = seg.match(/\b(?:to|from)\s+([a-z]+)/);
  if (m && !NOT_NAMES.has(m[1])) return cap(m[1]);
  return null;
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

  const lowered = rawText.toLowerCase().replace(/\u093c/g, '');
  const shortAsk = text.split(' ').length <= 4;       // e.g. "आज की बिक्री"
  const isQuestion = (QUERY_WORD.test(lowered) || shortAsk) && !/\d/.test(text) && !getCustomer(text);
  if (isQuestion) {
    const hit = QUERY_KIND.find(([, rx]) => rx.test(text));
    if (hit) return { kind: 'query', query: hit[0] };
  }

  // split into clauses; a clause without a verb borrows it from a neighbour ("chini aur aata becha")
  const segs = text.split(/\s+(?:aur|and|tatha|और)\s+/);
  const types = segs.map(detectType);
  for (let i = types.length - 2; i >= 0; i--) if (!types[i]) types[i] = types[i + 1];
  for (let i = 1; i < types.length; i++) if (!types[i]) types[i] = types[i - 1];
  let assumed = false;
  if (types.every((t) => !t)) {
    if (!/\d/.test(text)) return { kind: 'unknown' };
    types.fill('sale'); assumed = true;   // amount but no verb heard: most often a sale; the shopkeeper confirms it
  }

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
  return { kind: 'actions', drafts, needsConfirm, large, rawText, assumed };
}
