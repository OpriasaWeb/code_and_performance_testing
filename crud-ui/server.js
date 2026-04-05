const express = require('express');
const cors = require('cors');
const Datastore = require('nedb-promises');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve the UI
app.use(express.static(path.join(__dirname, 'public')));

// In-memory + file-backed DB (no external DB needed)
const db = Datastore.create({
  filename: path.join(__dirname, 'data', 'products.db'),
  autoload: true,
});

// ─────────────────────────────────────────
// ROOT
// ─────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    message: 'Node.js CRUD API — JMeter Ready',
    version: '1.0.0',
    endpoints: {
      'GET    /api/products':          'List all products',
      'GET    /api/products/:id':      'Get single product',
      'POST   /api/products':          'Create product',
      'PUT    /api/products/:id':      'Update product',
      'DELETE /api/products/:id':      'Delete product',
      'POST   /api/products/seed':     'Seed sample data',
      'DELETE /api/products/all':      'Wipe all products',
    },
  });
});

// ─────────────────────────────────────────
// GET ALL
// ─────────────────────────────────────────
app.get('/api/products', async (req, res) => {
  try {
    const { name, category, minPrice, maxPrice } = req.query;
    const query = {};
    if (name)     query.name     = new RegExp(name, 'i');
    if (category) query.category = new RegExp(category, 'i');
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = parseFloat(minPrice);
      if (maxPrice) query.price.$lte = parseFloat(maxPrice);
    }
    const products = await db.find(query).sort({ createdAt: -1 });
    res.json({ success: true, count: products.length, data: products });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────
// GET ONE
// ─────────────────────────────────────────
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await db.findOne({ _id: req.params.id });
    if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
    res.json({ success: true, data: product });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────
app.post('/api/products', async (req, res) => {
  try {
    const { name, category, price, stock, description } = req.body;
    if (!name || !category || price === undefined) {
      return res.status(400).json({ success: false, error: 'name, category, and price are required' });
    }
    const product = await db.insert({
      name,
      category,
      price: parseFloat(price),
      stock: parseInt(stock) || 0,
      description: description || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    res.status(201).json({ success: true, data: product });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────
app.put('/api/products/:id', async (req, res) => {
  try {
    const existing = await db.findOne({ _id: req.params.id });
    if (!existing) return res.status(404).json({ success: false, error: 'Product not found' });

    const { name, category, price, stock, description } = req.body;
    const update = {
      ...(name        !== undefined && { name }),
      ...(category    !== undefined && { category }),
      ...(price       !== undefined && { price: parseFloat(price) }),
      ...(stock       !== undefined && { stock: parseInt(stock) }),
      ...(description !== undefined && { description }),
      updatedAt: new Date().toISOString(),
    };
    await db.update({ _id: req.params.id }, { $set: update });
    const updated = await db.findOne({ _id: req.params.id });
    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────
app.delete('/api/products/:id', async (req, res) => {
  try {
    const existing = await db.findOne({ _id: req.params.id });
    if (!existing) return res.status(404).json({ success: false, error: 'Product not found' });
    await db.remove({ _id: req.params.id });
    res.json({ success: true, message: `Product "${existing.name}" deleted` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────
// SEED — POST /api/products/seed
// ─────────────────────────────────────────
app.post('/api/products/seed', async (req, res) => {
  try {
    const samples = [
      { name: 'Mechanical Keyboard',  category: 'Electronics', price: 89.99,  stock: 50,  description: 'TKL layout, brown switches' },
      { name: 'USB-C Hub 7-in-1',     category: 'Electronics', price: 34.99,  stock: 120, description: '4K HDMI, USB 3.0, SD card' },
      // { name: 'Ergonomic Mouse',      category: 'Electronics', price: 49.99,  stock: 75,  description: 'Wireless, 6 buttons' },
      // { name: 'Standing Desk Mat',    category: 'Furniture',   price: 29.99,  stock: 200, description: 'Anti-fatigue foam' },
      // { name: 'Monitor Arm Dual',     category: 'Furniture',   price: 69.99,  stock: 40,  description: 'Fits 13–27 inch displays' },
      // { name: 'Webcam 1080p',         category: 'Electronics', price: 59.99,  stock: 90,  description: 'Auto-focus, built-in mic' },
      // { name: 'Laptop Stand',         category: 'Accessories', price: 24.99,  stock: 300, description: 'Aluminum, adjustable height' },
      // { name: 'Cable Management Kit', category: 'Accessories', price: 12.99,  stock: 500, description: 'Velcro straps + clips' },
      // { name: 'LED Desk Lamp',        category: 'Lighting',    price: 39.99,  stock: 60,  description: 'Color temp control, USB charging port' },
      // { name: 'Noise Cancelling Headset', category: 'Electronics', price: 149.99, stock: 30, description: 'Over-ear, 30hr battery' },
    ];
    const now = new Date().toISOString();
    const docs = samples.map(s => ({ ...s, createdAt: now, updatedAt: now }));
    const inserted = await db.insert(docs);
    res.status(201).json({ success: true, message: `${inserted.length} products seeded`, data: inserted });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────
// WIPE ALL — DELETE /api/products/all
// ─────────────────────────────────────────
app.delete('/api/products/all', async (req, res) => {
  try {
    const count = await db.remove({}, { multi: true });
    res.json({ success: true, message: `Deleted ${count} products` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─────────────────────────────────────────
// 404 handler
// ─────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, error: `Route ${req.method} ${req.path} not found` });
});

// ─────────────────────────────────────────
// START
// ─────────────────────────────────────────
const fs = require('fs');
if (!fs.existsSync(path.join(__dirname, 'data'))) {
  fs.mkdirSync(path.join(__dirname, 'data'));
}

app.listen(PORT, () => {
  console.log(`\n🚀  CRUD API running at http://localhost:${PORT}`);
  console.log(`📋  Endpoints:`);
  console.log(`    GET    http://localhost:${PORT}/api/products`);
  console.log(`    GET    http://localhost:${PORT}/api/products/:id`);
  console.log(`    POST   http://localhost:${PORT}/api/products`);
  console.log(`    PUT    http://localhost:${PORT}/api/products/:id`);
  console.log(`    DELETE http://localhost:${PORT}/api/products/:id`);
  console.log(`    POST   http://localhost:${PORT}/api/products/seed   ← seed sample data`);
  console.log(`    DELETE http://localhost:${PORT}/api/products/all    ← wipe all\n`);
});

module.exports = app;
