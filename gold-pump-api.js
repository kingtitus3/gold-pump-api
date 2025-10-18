// Deploy this to Railway, Render, or similar cloud service
// This will proxy requests to your local Gold Pump system

const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3001;

// Enable CORS for all origins
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Cache for API responses (5 second cache)
let cache = {
  totals: null,
  status: null,
  lastUpdated: 0
};

const CACHE_DURATION = 5000; // 5 seconds

// Function to fetch data from your Gold Pump system
async function fetchFromGoldPump(endpoint) {
  try {
    // This needs to be updated to your actual Gold Pump system URL
    // For now, this will fail until you provide the correct URL
    const response = await fetch(`http://127.0.0.1:8787${endpoint}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error(`Error fetching from Gold Pump ${endpoint}:`, error.message);
    return null;
  }
}

// Function to get cached or fresh data
async function getCachedData(type, endpoint) {
  const now = Date.now();
  
  // Return cached data if it's still fresh
  if (cache[type] && (now - cache.lastUpdated) < CACHE_DURATION) {
    return cache[type];
  }
  
  // Fetch fresh data
  const data = await fetchFromGoldPump(endpoint);
  if (data) {
    cache[type] = data;
    cache.lastUpdated = now;
  }
  
  return cache[type] || { error: 'Unable to fetch data from Gold Pump system' };
}

// API Routes
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: Date.now(),
    service: 'Gold Pump Public API',
    version: '1.0.0'
  });
});

app.get('/api/totals', async (req, res) => {
  try {
    const data = await getCachedData('totals', '/totals');
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch totals data' });
  }
});

app.get('/api/status', async (req, res) => {
  try {
    const data = await getCachedData('status', '/');
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch status data' });
  }
});

app.get('/api/data', async (req, res) => {
  try {
    const [totals, status] = await Promise.all([
      getCachedData('totals', '/totals'),
      getCachedData('status', '/')
    ]);
    
    res.json({
      totals,
      status,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch data' });
  }
});

app.get('/', (req, res) => {
  res.json({
    service: 'Gold Pump Public API',
    version: '1.0.0',
    endpoints: {
      '/health': 'Health check',
      '/api/totals': 'Get distribution totals',
      '/api/status': 'Get system status',
      '/api/data': 'Get both totals and status'
    },
    cache_duration: '5 seconds',
    source: 'Gold Pump Distribution System'
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('API Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🌐 Gold Pump Public API Server running on port ${PORT}`);
  console.log(`📊 Available endpoints:`);
  console.log(`   - Health: http://localhost:${PORT}/health`);
  console.log(`   - Totals: http://localhost:${PORT}/api/totals`);
  console.log(`   - Status: http://localhost:${PORT}/api/status`);
  console.log(`   - Combined: http://localhost:${PORT}/api/data`);
  console.log(`🔗 CORS enabled for all origins`);
});

module.exports = app;
