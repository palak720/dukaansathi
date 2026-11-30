// Sentences spoken while offline are kept on the phone and processed when the connection returns.
const KEY = 'dukaansathi_queue';

export const loadQueue = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
};
const save = (q) => { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* storage full or blocked */ } };

export const enqueue = (text) => { const q = loadQueue(); q.push({ text, at: Date.now() }); save(q); return q.length; };
export const dequeue = () => { const q = loadQueue(); const item = q.shift(); save(q); return item; };
export const queueSize = () => loadQueue().length;
