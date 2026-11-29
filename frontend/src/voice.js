// Thin wrapper over the browser's speech recognition and speech synthesis.
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

export const voiceSupported = Boolean(SR);

export function listen(lang, { onResult, onEnd, onError }) {
  if (!SR) return null;
  const rec = new SR();
  rec.lang = lang === 'en' ? 'en-IN' : 'hi-IN';   // Hinglish is understood through hi-IN
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.continuous = false;                          // stops by itself when the person stops talking
  rec.onresult = (e) => {
    const alt = e.results[0][0];
    onResult(alt.transcript, alt.confidence);
  };
  rec.onerror = (e) => onError && onError(e.error);
  rec.onend = () => onEnd && onEnd();
  rec.start();
  return rec;
}

export function speak(text, lang) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'en' ? 'en-IN' : 'hi-IN';
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}
