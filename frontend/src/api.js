// err.network = true  -> the phone could not reach the server at all (offline)
// err.status          -> the server answered with an error (backend down, DB starting, ...)
async function request(path, options) {
  let res;
  try {
    res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  } catch {
    throw Object.assign(new Error('network'), { network: true });
  }
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.json();
}
const post = (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) });

export const parseSpeech = (text, lang) => post('/assistant/parse', { text, lang });
export const commitDrafts = (drafts, lang, rawText) => post('/assistant/commit', { drafts, lang, rawText });
export const getDashboard = () => request('/dashboard');
export const resetSampleData = () => post('/seed/reset', {});
export const checkHealth = () => request('/health');
export const clearData = () => post('/seed/clear', {});
