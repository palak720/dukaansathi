// Optional fallback: only runs when GROQ_API_KEY is set and the rule parser did not understand a sentence.
const PROMPT = `You read what an Indian shopkeeper said (Hindi, Hinglish or English) and return ONLY JSON:
{"actions":[{"type":"sale|expense|credit|payment","amount":number,"customer":string|null,"items":[{"name":string,"amount":number}]}]}
sale = goods sold, expense = money spent for the shop, credit = customer took udhaar, payment = customer repaid udhaar.
If nothing business-related was said, return {"actions":[]}.`;

const realKey = () => {
  const k = (process.env.GROQ_API_KEY || '').trim();
  return k && !/^your_/i.test(k) ? k : '';   // the placeholder from .env.example counts as "not set"
};
export const llmConfigured = () => Boolean(realKey());

export async function llmParse(text) {
  const key = realKey();
  if (!key) return null;
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: text }],
      }),
    });
    if (!r.ok) return null;
    const data = await r.json();
    const { actions } = JSON.parse(data.choices[0].message.content);
    const drafts = (actions || [])
      .filter((a) => a.amount > 0 && ['sale', 'expense', 'credit', 'payment'].includes(a.type))
      .map((a) => ({ type: a.type, amount: Math.round(a.amount), customer: a.customer || undefined, items: a.items || [] }));
    if (!drafts.length) return null;
    return { kind: 'actions', drafts, needsConfirm: true, large: drafts.some((d) => d.amount >= 5000), rawText: text };
  } catch {
    return null;
  }
}
