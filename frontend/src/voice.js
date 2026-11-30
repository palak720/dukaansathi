// Thin wrapper over the browser's speech recognition and speech synthesis.
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const voiceSupported = Boolean(SR);

const code = (lang) => (lang === 'en' ? 'en-IN' : 'hi-IN');

export function listen(lang, { onStart, onInterim, onResult, onEnd, onError }) {
  if (!SR) return null;
  const rec = new SR();
  rec.lang = code(lang);          // Hinglish is understood through hi-IN
  rec.interimResults = true;      // show words while the person is still speaking
  rec.maxAlternatives = 1;
  rec.continuous = false;         // stops by itself after the person stops talking
  rec.onstart = () => onStart && onStart();
  rec.onresult = (e) => {
    let interim = '', final = '', confidence = 0;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { final += r[0].transcript; confidence = r[0].confidence; }
      else interim += r[0].transcript;
    }
    if (interim && onInterim) onInterim(interim);
    if (final) onResult(final.trim(), confidence);
  };
  rec.onerror = (e) => onError && onError(e.error);
  rec.onend = () => onEnd && onEnd();
  try { rec.start(); } catch { onEnd && onEnd(); }
  return rec;
}

// Voices load asynchronously in Chrome, so we pick one every time we speak.
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
const findVoice = (lang) => {
  if (!synth) return null;
  const list = synth.getVoices();
  const want = code(lang);
  return list.find((v) => v.lang.replace('_', '-') === want) || list.find((v) => v.lang.toLowerCase().startsWith(want.slice(0, 2))) || null;
};
if (synth) synth.onvoiceschanged = () => {};

// true when a voice for this language exists (or voices are not loaded yet, so we cannot tell)
export const hasVoice = (lang) => !synth || synth.getVoices().length === 0 || Boolean(findVoice(lang));

export function speak(text, lang) {
  if (!synth || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = code(lang);
  const v = findVoice(lang);
  if (v) u.voice = v;
  u.rate = 0.92;
  synth.speak(u);
}
