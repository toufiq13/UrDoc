const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 5000;

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Example GET endpoint
app.get('/api/items', (req, res) => {
  res.json({
    items: [
      { id: 1, name: 'Item One', description: 'First sample item' },
      { id: 2, name: 'Item Two', description: 'Second sample item' },
      { id: 3, name: 'Item Three', description: 'Third sample item' },
    ],
  });
});

// Example POST endpoint
app.post('/api/items', (req, res) => {
  const { name, description } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }
  // In a real app you'd persist this to a database
  const newItem = { id: Date.now(), name, description: description || '' };
  res.status(201).json({ message: 'Item created', item: newItem });
});

// ─── 404 & Error handlers ─────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅  Backend running at http://localhost:${PORT}`);
});
