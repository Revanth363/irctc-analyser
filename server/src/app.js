import express from 'express';
import cors from 'cors';
import trainsRoutes from './routes/trains.routes.js';
import analysisRoutes from './routes/analysis.routes.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/trains', trainsRoutes);
app.use('/api/analysis', analysisRoutes);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`IRCTC Analyser server running on http://0.0.0.0:${PORT}`);
});
