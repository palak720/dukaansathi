export default function Welcome({ lang, setLang, onStart }) {
  return (
    <main className="welcome">
      <h1 className="brand">दुकान<span>साथी</span></h1>
      <p className="greeting">{lang === 'en' ? 'Namaste! Keep your shop accounts just by speaking.' : 'नमस्ते! अपनी दुकान का हिसाब बोलकर रखिए।'}</p>
      <div className="lang-row" role="group" aria-label="Language">
        <button className={lang === 'hi' ? 'lang on' : 'lang'} onClick={() => setLang('hi')}>हिन्दी</button>
        <button className={lang === 'en' ? 'lang on' : 'lang'} onClick={() => setLang('en')}>English</button>
      </div>
      <p className="hint">{lang === 'en' ? 'Hinglish works too. Speak the way you normally do.' : 'Hinglish भी चलेगा – जैसे आप बोलते हैं वैसे बोलिए।'}</p>
      <button className="big-start" onClick={onStart}>{lang === 'en' ? 'Start' : 'शुरू करें'}</button>
    </main>
  );
}
