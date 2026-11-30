# DukaanSathi – voice-first business assistant for Indian shopkeepers

Speak in Hindi, Hinglish or English. DukaanSathi records sales, expenses and udhaar, and answers questions in voice and text.

## Run (one command)

```bash
docker compose up --build
```

Open http://localhost:3000. Sample data loads automatically. No API key or `.env` file is needed.

## Environment variables

All variables are listed in `.env.example` with placeholder values. None is required.

| Variable | Purpose | Without it |
|---|---|---|
| `GROQ_API_KEY` | optional AI fallback for sentences the rules cannot read | screen shows "key not set"; built-in parser is used |
| `PORT` | backend port (default 5000) | default is used |
| `MONGO_URI` | MongoDB address (set in docker-compose.yml) | default is used |
| `TZ` | time zone for "today" totals | Asia/Kolkata in Docker |

Do not commit real keys.

## Folder structure

```
docker-compose.yml     starts mongo + backend + frontend
.env.example           optional GROQ_API_KEY
backend/               Node.js + Express + MongoDB (all server code)
  src/server.js        app start, DB connect with retry
  src/routes.js        /api/assistant/parse, /commit, /dashboard
  src/parser.js        Hindi/Hinglish intent + amount + name parser (no key)
  src/llm.js           optional Groq fallback (only if GROQ_API_KEY is set)
  src/models.js, seed.js
frontend/              React (Vite) – all UI code
  src/App.jsx, voice.js, offlineQueue.js, components/
```

## Try saying

- "Aaj 500 rupaye ki chini aur 300 rupaye ka aata becha" → asks "sahi hai?" → say "haan"
- "Aaj dukaan ke liye 200 rupaye ka samaan kharida" → saved directly
- "Ramesh ne 300 rupaye udhaar liye"
- "Aaj meri total sale kitni hui?", "Mera total udhaar kitna hai?", "Kaunsa samaan khatam hone wala hai?"

Voice input needs Chrome or Edge (Web Speech API). A text box is always available.

## Voice problems handled

Low-confidence speech → asks to repeat. Sales, udhaar and amounts of ₹5,000+ are read back before saving. Missing amount or name → asks again. Offline → entries kept in localStorage and processed when the connection returns. Hinglish works because the parser accepts Roman and Devanagari words and number words like "teen sau".

## Dev without Docker

```bash
cd backend && npm install && npm start      # needs MongoDB on localhost:27017
cd frontend && npm install && npm run dev   # http://localhost:3000
cd backend && npm test                      # parser tests
```
