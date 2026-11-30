import { useCallback, useEffect, useRef, useState } from 'react';
import Welcome from './components/Welcome.jsx';
import MicButton from './components/MicButton.jsx';
import ConfirmCard from './components/ConfirmCard.jsx';
import Dashboard from './components/Dashboard.jsx';
import History from './components/History.jsx';
import { S, GREETING } from './strings.js';
import { parseSpeech, commitDrafts, getDashboard, resetSampleData, clearData, checkHealth } from './api.js';
import { listen, speak, voiceSupported, hasVoice } from './voice.js';
import { enqueue, dequeue, queueSize } from './offlineQueue.js';

// "haan / nahi" spoken while a confirmation is waiting
const END = '(?:\\s|$|[.,!।])';
const YES = new RegExp(`^(?:haan|han|haa|ha|हाँ|हां|हा|जी|सही|sahi|theek|ठीक|yes|yeah|correct)${END}`, 'i');
const NO = new RegExp(`^(?:nahi|nahin|nhi|नहीं|नही|no|galat|गलत|cancel)${END}`, 'i');
const MIN_CONFIDENCE = 0.3;

export default function App() {
  const [started, setStarted] = useState(false);
  const [lang, setLang] = useState('hi');
  const [dash, setDash] = useState(null);
  const [pending, setPending] = useState(null);   // sale / udhaar waiting for "haan"
  const [reply, setReply] = useState('');
  const [heard, setHeard] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [serverOk, setServerOk] = useState(null); // null = not checked yet
  const [llmOn, setLlmOn] = useState(false);
  const [queued, setQueued] = useState(queueSize());
  const [typed, setTyped] = useState('');
  const recRef = useRef(null);
  const pendingRef = useRef(null);
  const text = S[lang];

  const say = useCallback((msg) => { setReply(msg); speak(msg, lang); }, [lang]);
  const refresh = useCallback(() => getDashboard().then(setDash).catch(() => {}), []);
  const setPend = (p) => { pendingRef.current = p; setPending(p); };

  // Is the backend reachable? Checked on start and every few seconds.
  useEffect(() => {
    if (!started) return undefined;
    let live = true;
    const ping = () => checkHealth().then((h) => { if (live) { setServerOk(Boolean(h.db)); setLlmOn(Boolean(h.llm)); } }).catch(() => live && setServerOk(false));
    ping();
    const id = setInterval(ping, 8000);
    return () => { live = false; clearInterval(id); };
  }, [started]);

  useEffect(() => { if (started && serverOk) refresh(); }, [started, serverOk, refresh]);

  // Offline (no network at all) keeps the sentence on the phone. A server error is shown as a server error.
  function handleFailure(err, spoken) {
    if (err.network || !navigator.onLine) {
      setQueued(enqueue(spoken));
      setReply(text.offline);
    } else {
      setServerOk(false);
      setReply(text.serverError);
    }
  }

  const handleText = useCallback(async (spoken) => {
    setHeard(spoken); setInterim('');
    const p = pendingRef.current;
    if (p && YES.test(spoken)) return confirm(p);
    if (p && NO.test(spoken)) return cancel();
    setBusy(true);
    try {
      const r = await parseSpeech(spoken, lang);
      setServerOk(true);
      if (r.kind === 'confirm') { setPend(r); say(r.reply); }
      else { setPend(null); say(r.reply); if (r.kind === 'saved') refresh(); }
    } catch (err) { handleFailure(err, spoken); }
    finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, say, refresh]);

  async function confirm(p) {
    setBusy(true);
    try {
      const r = await commitDrafts(p.drafts, lang, p.rawText);
      setPend(null); say(r.reply); refresh();
    } catch (err) { handleFailure(err, p.rawText || ''); }
    finally { setBusy(false); }
  }
  function cancel() { setPend(null); say(text.cancelled); }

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

  useEffect(() => { if (started && online && serverOk) syncQueue(); }, [started, online, serverOk, syncQueue]);

  function toggleMic() {
    if (listening) { recRef.current?.stop(); return; }   // tap again = stop and use what was heard
    window.speechSynthesis?.cancel();
    setInterim(''); setHeard('');
    let got = false, failed = false, timer = null;
    recRef.current = listen(lang, {
      onStart: () => { setListening(true); timer = setTimeout(() => recRef.current?.stop(), 12000); },
      onInterim: setInterim,
      onResult: (said, confidence) => {
        got = true;
        // Unclear speech (noise, mumbling): ask again instead of guessing.
        if (confidence > 0 && confidence < MIN_CONFIDENCE) { setInterim(''); return say(text.repeat); }
        handleText(said);
      },
      onError: (err) => {
        failed = true;
        if (err === 'not-allowed' || err === 'service-not-allowed') setReply(text.micDenied);
        else if (err === 'audio-capture') setReply(text.micMissing);
        else if (err === 'network') setReply(text.speechNetwork);
        else if (err === 'no-speech') say(text.noSpeech);
        else if (err !== 'aborted') say(text.repeat);
      },
      onEnd: () => {
        clearTimeout(timer);
        setListening(false); setInterim('');
        if (!got && !failed) say(text.noSpeech);
      },
    });
  }

  function submitTyped(e) {
    e.preventDefault();
    if (!typed.trim()) return;
    handleText(typed.trim());
    setTyped('');
  }

    // back to the welcome screen without refreshing the page
  function goHome() {
    recRef.current?.stop();
    window.speechSynthesis?.cancel();
    setPend(null); setReply(''); setHeard(''); setInterim('');
    setStarted(false);
  }

  function begin() {
    setStarted(true);
    speak(GREETING[lang], lang);
  }

  if (!started) return <Welcome lang={lang} setLang={setLang} onStart={begin} />;

  const shown = interim || heard;
  return (
    <div className="app">
      <header className="top">
       <button className="home-btn" onClick={goHome} aria-label="Home">
  <span aria-hidden="true">🏠</span>
  <span className="brand small">दुकान<span>साथी</span></span>
</button>
        <div className="lang-row compact">
          <button className={lang === 'hi' ? 'lang on' : 'lang'} onClick={() => setLang('hi')}>हिन्दी</button>
          <button className={lang === 'en' ? 'lang on' : 'lang'} onClick={() => setLang('en')}>EN</button>
        </div>
      </header>

      {!online && <div className="banner" role="alert">{text.offline}</div>}
      {online && serverOk === false && <div className="banner" role="alert">{text.serverDown}</div>}
      {queued > 0 && <div className="banner soft">{queued} {text.pending}</div>}
      {!voiceSupported && <div className="banner soft">{text.noVoice}</div>}
      {voiceSupported && /Edg\//.test(navigator.userAgent) && <div className="banner soft">{text.useChrome}</div>}
      {voiceSupported && lang === 'hi' && !hasVoice('hi') && <div className="banner soft">{text.noHindiVoice}</div>}

      <main className="content">
        <section className="speech" aria-live="polite">
          {shown && <p className="heard">“{shown}”</p>}
          <p className="reply">{listening ? text.listening : busy ? text.thinking : reply || text.tapToSpeak}</p>
        </section>

        {pending && <ConfirmCard pending={pending} text={text} onYes={() => confirm(pending)} onNo={cancel} />}

        <Dashboard data={dash} text={text} lang={lang} />
        <form className="typebox" onSubmit={submitTyped}>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={text.typeHere} aria-label={text.typeHere} />
          <button className="btn" type="submit" disabled={busy}>{text.send}</button>
        </form>
        <History items={dash?.recent || []} text={text} />
        <p className="muted" style={{ textAlign: 'center', fontSize: '0.9rem', margin: 0 }}>{llmOn ? text.aiOn : text.aiOff}</p>
        <button className="link" onClick={() => resetSampleData().then(refresh)}>{text.reset}</button>
        <button className="link" onClick={() => window.confirm(text.clearAsk) && clearData().then(refresh)}>{text.clear}</button>
      </main>

      <MicButton listening={listening} busy={busy} onClick={toggleMic} label={listening ? text.listening : text.tapToSpeak} />
    </div>
  );
}
