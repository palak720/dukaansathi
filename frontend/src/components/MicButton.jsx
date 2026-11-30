export default function MicButton({ listening, busy, onClick, label }) {
  return (
    <div className="dock">
      <button
        className={`mic ${listening ? 'live' : ''}`}
        onClick={onClick}
        disabled={busy}
        aria-label={label}
        aria-pressed={listening}
      >
        <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true">
          <path fill="currentColor" d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4a1 1 0 1 0-2 0 5 5 0 0 1-10 0 1 1 0 1 0-2 0 7 7 0 0 0 6 6.92V21H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.08A7 7 0 0 0 19 11Z" />
        </svg>
      </button>
      <span className="mic-label">{label}</span>
    </div>
  );
}
