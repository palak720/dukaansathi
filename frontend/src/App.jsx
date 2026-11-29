import { useCallback, useEffect, useRef, useState } from 'react';
import Welcome from './components/Welcome.jsx';
import MicButton from './components/MicButton.jsx';
import ConfirmCard from './components/ConfirmCard.jsx';
import Dashboard from './components/Dashboard.jsx';
import History from './components/History.jsx';
import { S, GREETING } from './strings.js';
import { parseSpeech, commitDrafts, getDashboard, resetSampleData } from './api.js';
import { listen, speak, voiceSupported } from './voice.js';
import { enqueue, dequeue, queueSize } from './offlineQueue.js';

const YES = /^(haan|han|ha|haa|हाँ|हां|हा|sahi|सही|theek|ठीक|yes|yeah|correct|ji haan)/i;
const NO = /^(nahi|nahin|nhi|नहीं|नही|no|galat|गलत|cancel)/i;
const MIN_CONFIDENCE = 0.45;

export default function App() {
  const [started, setStarted] = useState(false);
  const [lang, setLang] = useState('hi');
  const [dash, setDash] = useState(null);
  const [pending, setPending] = useState(null);   // sale / udhaar waiting for "haan"
  const [reply, setReply] = useState('');
  const [heard, setHeard] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [queued, setQueued] = useState(queueSize());
  const [typed, setTyped] = useState('');
  const recRef = useRef(null);
  const pendingRef = useRef(null);
  const text = S[lang];

  const say = useCallback((msg) => { setReply(msg); speak(msg, lang); }, [lang]);
  const refresh = useCallback(() => getDashboard().then(setDash).catch(() => {}), []);
  const setPend = (p) => { pendingRef.current = p; setPending(p); };

  useEffect(() => { if (started) refresh(); }, [started, refresh]);

  // Send one sentence to the server. Network trouble keeps it on the phone instead.
  const handleText = useCallback(async (spoken) => {
    setHeard(spoken);
    const p = pendingRef.current;
    if (p && YES.test(spoken.trim())) return confirm(p);
    if (p && NO.test(spoken.trim())) return cancel();
    setBusy(true);
    try {
      if (!navigator.onLine) throw new Error('offline');
      const r = await parseSpeech(spoken, lang);
      if (r.kind === 'confirm') { setPend(r); say(r.reply); }
      else { setPend(null); say(r.reply); if (r.kind === 'saved') refresh(); }
    } catch {
      setQueued(enqueue(spoken));
      setReply(text.offline);
    } finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, say, refresh, text.offline]);

  async function confirm(p) {
    setBusy(true);
    try {
      const r = await commitDrafts(p.drafts, lang, p.rawText);
      setPend(null); say(r.reply); refresh();
    } catch { setReply(text.offline); }
    finally { setBusy(false); }
  }
  function cancel() { setPend(null); say(lang === 'en' ? 'Okay, not saved. Please say it again.' : 'Theek hai, save nahi kiya. Dobara bolein.'); }

  // Process anything spoken while offline once the connection is back.
  const syncQueue = useCallback(async () => {
    while (queueSize() > 0 && navigator.onLine && !pendingRef.current) {
      const item = dequeue();
      setQueued(queueSize());
      try {
        const r = await parseSpeech(item.text, lang);
        if (r.kind === 'confirm') { setPend(r); say(r.reply); break; }
        if (r.kind === 'saved') refresh();
      } catch { enqueue(item.text); setQueued(queueSize()); break; }
    }
  }, [lang, say, refresh]);

  useEffect(() => {
    const on = () => { setOnline(true); syncQueue(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [syncQueue]);

  useEffect(() => { if (started && online) syncQueue(); }, [started, online, syncQueue]);

  function toggleMic() {
    if (listening) { recRef.current?.stop(); return; }
    window.speechSynthesis?.cancel();
    setListening(true);
    recRef.current = listen(lang, {
      onResult: (said, confidence) => {
        // Unclear speech (noise, mumbling): ask again instead of guessing.
        if (confidence && confidence < MIN_CONFIDENCE) return say(text.repeat);
        handleText(said);
      },
      onError: (err) => { if (err === 'not-allowed') setReply(text.micDenied); else if (err !== 'aborted') say(text.repeat); },
      onEnd: () => setListening(false),
    });
  }

  function submitTyped(e) {
    e.preventDefault();
    if (!typed.trim()) return;
    handleText(typed.trim());
    setTyped('');
  }

  function begin() {
    setStarted(true);
    speak(GREETING, lang);
  }

  if (!started) return <Welcome lang={lang} setLang={setLang} onStart={begin} />;

  return (
    <div className="app">
      <header className="top">
        <h1 className="brand small">दुकान<span>साथी</span></h1>
        <div className="lang-row compact">
          <button className={lang === 'hi' ? 'lang on' : 'lang'} onClick={() => setLang('hi')}>हिन्दी</button>
          <button className={lang === 'en' ? 'lang on' : 'lang'} onClick={() => setLang('en')}>EN</button>
        </div>
      </header>

      {(!online || queued > 0) && (
        <div className="banner" role="alert">
          {!online ? text.offline : `${queued} ${text.pending}`}
        </div>
      )}
      {!voiceSupported && <div className="banner soft">{text.noVoice}</div>}

      <main className="content">
        <section className="speech" aria-live="polite">
          {heard && <p className="heard">“{heard}”</p>}
          <p className="reply">{busy ? text.thinking : reply || text.tapToSpeak}</p>
        </section>

        {pending && <ConfirmCard pending={pending} text={text} onYes={() => confirm(pending)} onNo={cancel} />}

        <Dashboard data={dash} text={text} />
        <form className="typebox" onSubmit={submitTyped}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={text.typeHere} aria-label={text.typeHere} />
          <button className="btn" type="submit" disabled={busy}>{text.send}</button>
        </form>
        <History items={dash?.recent || []} text={text} />
        <button className="link" onClick={() => resetSampleData().then(refresh)}>{text.reset}</button>
      </main>

      <MicButton listening={listening} busy={busy} onClick={toggleMic} label={listening ? text.listening : text.tapToSpeak} />
    </div>
  );
}
