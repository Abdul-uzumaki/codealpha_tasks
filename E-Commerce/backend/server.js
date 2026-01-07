const express = require('express');
const cors = require('cors');
const { register, login } = require('./auth');
const { authenticateToken } = require('./middleware');
const { products } = require('./data');
const { addOrder, getUserOrders } = require('./users');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Public routes
app.get('/api/products', (req, res) => {
  res.json(products);
});

app.get('/api/products/:id', (req, res) => {
  const product = products.find(p => p.id === parseInt(req.params.id));
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  res.json(product);
});

app.post('/api/register', register);
app.post('/api/login', login);

// Protected routes
app.get('/api/profile', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/orders', authenticateToken, (req, res) => {
  const { items, total } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'No items in order' });
  }

  const order = {
    id: Date.now().toString(),
    userId: req.user.id,
    items,
    total,
    status: 'pending',
    createdAt: new Date()
  };

  addOrder(order);

  res.json({
    message: 'Order placed successfully',
    order
  });
});

app.get('/api/orders', authenticateToken, (req, res) => {
  const orders = getUserOrders(req.user.id);
  res.json(orders);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});