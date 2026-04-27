const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { dbAdapter } = require('../config/db-adapter');
const db = () => dbAdapter();

// Predefined demo users for hackathon (replace with real DB in production)
const DEMO_USERS = [
  {
    id: 'admin_001',
    email: 'admin@resqai.com',
    password: bcrypt.hashSync('admin123', 10),
    name: 'Admin User',
    role: 'admin',
    department: 'Management',
  },
  {
    id: 'security_001',
    email: 'security@resqai.com',
    password: bcrypt.hashSync('security123', 10),
    name: 'Security Officer',
    role: 'responder',
    department: 'Security',
  },
  {
    id: 'staff_001',
    email: 'staff@resqai.com',
    password: bcrypt.hashSync('staff123', 10),
    name: 'Staff Member',
    role: 'staff',
    department: 'Operations',
  },
];

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Find user
    const user = DEMO_USERS.find((u) => u.email === email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
      },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// GET /api/auth/me
router.get('/me', require('../middleware/auth').authenticateToken, (req, res) => {
  res.json({ success: true, user: req.user });
});

// POST /api/auth/demo-login - Quick demo login for hackathon
router.post('/demo-login', (req, res) => {
  const { role = 'admin' } = req.body;

  const demoUser = DEMO_USERS.find((u) => u.role === role) || DEMO_USERS[0];

  const token = jwt.sign(
    {
      id: demoUser.id,
      email: demoUser.email,
      name: demoUser.name,
      role: demoUser.role,
      department: demoUser.department,
    },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({
    success: true,
    token,
    user: {
      id: demoUser.id,
      name: demoUser.name,
      email: demoUser.email,
      role: demoUser.role,
      department: demoUser.department,
    },
  });
});

module.exports = router;
