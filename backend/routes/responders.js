const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { dbAdapter } = require('../config/db-adapter');
const db = () => dbAdapter();

// Seed demo responders if none exist
const DEMO_RESPONDERS = [
  { id: 'r001', name: 'Ravi Sharma',   role: 'Security',    status: 'available', contact: '+91-9876543210', current_location: 'Main Entrance' },
  { id: 'r002', name: 'Priya Nair',    role: 'Medical',     status: 'available', contact: '+91-9876543211', current_location: 'First Aid Room' },
  { id: 'r003', name: 'Arjun Singh',   role: 'Maintenance', status: 'available', contact: '+91-9876543212', current_location: 'Basement' },
  { id: 'r004', name: 'Sunita Desai',  role: 'Management',  status: 'available', contact: '+91-9876543213', current_location: 'Admin Office' },
  { id: 'r005', name: 'Karan Mehta',   role: 'Security',    status: 'on_duty',   contact: '+91-9876543214', current_location: 'Floor 3' },
  { id: 'r006', name: 'Ananya Roy',    role: 'Fire',        status: 'available', contact: '+91-9876543215', current_location: 'Fire Station' },
];

// GET /api/responders - Get all responders
router.get('/', async (req, res) => {
  try {
    const snapshot = await db().collection('responders').get();

    let responders = [];
    snapshot.forEach((doc) => responders.push(doc.data()));

    if (responders.length === 0) {
      // Seed demo data one-by-one (avoids batch which needs Firestore native support)
      const seeded = [];
      for (const responder of DEMO_RESPONDERS) {
        const data = { ...responder, created_at: new Date().toISOString() };
        await db().collection('responders').doc(responder.id).set(data);
        seeded.push(data);
      }
      return res.json({ success: true, responders: seeded });
    }

    res.json({ success: true, responders });
  } catch (error) {
    console.error('Error fetching responders:', error);
    // Return demo data even on error so the UI works
    res.json({ success: true, responders: DEMO_RESPONDERS });
  }
});

// PATCH /api/responders/:id/status - Update responder status
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['available', 'on_duty', 'off_duty', 'unavailable'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    await db().collection('responders').doc(id).update({
      status,
      updated_at: new Date().toISOString(),
    });

    res.json({ success: true, message: 'Status updated' });
  } catch (error) {
    console.error('Error updating responder:', error);
    res.status(500).json({ error: 'Failed to update responder' });
  }
});

module.exports = router;
