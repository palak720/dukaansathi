import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import routes from './routes.js';
import { seedIfEmpty } from './seed.js';
import { llmConfigured } from './llm.js';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1, llm: llmConfigured() }));
app.get('/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));

// While MongoDB is still starting, tell the app so it keeps entries locally.
app.use('/api', (_req, res, next) =>
  mongoose.connection.readyState === 1 ? next() : res.status(503).json({ error: 'database not ready' })
);
app.use('/api', routes);

const PORT = process.env.PORT || 5000;
const URI = process.env.MONGO_URI || 'mongodb://localhost:27017/dukaansathi';
app.listen(PORT, () => console.log(`DukaanSathi API on :${PORT}`));

async function connect() {
  for (;;) {
    try {
      await mongoose.connect(URI);
      await seedIfEmpty();
      console.log('MongoDB connected');
      return;
    } catch (e) {
      console.error('MongoDB not ready, retrying in 3s:', e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
connect();
