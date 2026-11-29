async function request(path, options) {
  const res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) });

export const parseSpeech = (text, lang) => post('/assistant/parse', { text, lang });
export const commitDrafts = (drafts, lang, rawText) => post('/assistant/commit', { drafts, lang, rawText });
export const getDashboard = () => request('/dashboard');
export const resetSampleData = () => post('/seed/reset', {});
