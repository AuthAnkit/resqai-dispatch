const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const aiClassifier = require('../services/aiClassifier');
const { dbAdapter } = require('../config/db-adapter');
const db = () => dbAdapter();
const { dispatchAll } = require('../services/dispatchService');

// POST /api/incidents - Create new incident
router.post('/', async (req, res) => {
  try {
    const { message, location, source, userId, userName } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Classify incident using AI
    const classification = await aiClassifier.classifyIncident(message, location);

    if (!classification.success) {
      console.warn('AI classification failed, using fallback');
    }

    const classData = classification.data;

    // Create incident object
    const incident = {
      id: uuidv4(),
      message,
      location: location || 'Unknown',
      source: source || 'text',
      userId: userId || 'anonymous',
      userName: userName || 'Anonymous User',
      
      // AI Classification results
      incident_type: classData.incident_type,
      severity: classData.severity,
      confidence: classData.confidence,
      summary: classData.summary,
      recommended_actions: classData.recommended_actions,
      escalation_level: classData.escalation_level,
      requires_evacuation: classData.requires_evacuation || false,
      estimated_response_time: classData.estimated_response_time,
      responder_types: classData.responder_types,
      
      // Status tracking
      status: 'pending',
      assigned_to: null,
      acknowledged_at: null,
      in_progress_at: null,
      resolved_at: null,
      
      // Timestamps
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      
      // Events timeline
      events: [
        {
          id: uuidv4(),
          type: 'created',
          message: 'Incident reported',
          timestamp: new Date().toISOString(),
          actor: userName || 'System',
        },
        {
          id: uuidv4(),
          type: 'classified',
          message: `Classified as ${classData.incident_type} - ${classData.severity} severity`,
          timestamp: new Date().toISOString(),
          actor: 'AI System',
        },
      ],
    };

    // Save to Firestore
    await db().collection('incidents').doc(incident.id).set(incident);

    // Emit real-time update via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.emit('incident:created', incident);
    }

    // ── AUTO-DISPATCH ──────────────────────────────────────────────────────
    // Fire-and-forget: dispatch runs asynchronously so the API responds fast.
    // The dispatch report is stored via Socket.IO event 'incident:dispatched'.
    setImmediate(async () => {
      try {
        await dispatchAll(incident, db, io);
      } catch (err) {
        console.error('[incidents] Dispatch error (non-fatal):', err.message);
      }
    });
    // ───────────────────────────────────────────────────────────────────────

    res.status(201).json({
      success: true,
      incident,
      dispatch_initiated: true,
    });
  } catch (error) {
    console.error('Error creating incident:', error);
    res.status(500).json({ error: 'Failed to create incident' });
  }
});

// GET /api/incidents - Get all incidents
router.get('/', async (req, res) => {
  try {
    const { status, severity, limit = 50 } = req.query;

    let query = db().collection('incidents').orderBy('created_at', 'desc');

    if (status) {
      query = query.where('status', '==', status);
    }

    if (severity) {
      query = query.where('severity', '==', severity);
    }

    const snapshot = await query.limit(parseInt(limit)).get();
    const incidents = [];

    snapshot.forEach((doc) => {
      incidents.push(doc.data());
    });

    res.json({
      success: true,
      count: incidents.length,
      incidents,
    });
  } catch (error) {
    console.error('Error fetching incidents:', error);
    res.status(500).json({ error: 'Failed to fetch incidents' });
  }
});

// GET /api/incidents/:id - Get single incident
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await db().collection('incidents').doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    res.json({
      success: true,
      incident: doc.data(),
    });
  } catch (error) {
    console.error('Error fetching incident:', error);
    res.status(500).json({ error: 'Failed to fetch incident' });
  }
});

// PATCH /api/incidents/:id/status - Update incident status
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, actorName, assigned_to } = req.body;

    const validStatuses = ['pending', 'acknowledged', 'in_progress', 'resolved', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const incidentRef = db().collection('incidents').doc(id);
    const doc = await incidentRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const incident = doc.data();
    const updateData = {
      status,
      updated_at: new Date().toISOString(),
    };

    // Update timestamps based on status
    if (status === 'acknowledged' && !incident.acknowledged_at) {
      updateData.acknowledged_at = new Date().toISOString();
    } else if (status === 'in_progress' && !incident.in_progress_at) {
      updateData.in_progress_at = new Date().toISOString();
    } else if (status === 'resolved' && !incident.resolved_at) {
      updateData.resolved_at = new Date().toISOString();
    }

    if (assigned_to) {
      updateData.assigned_to = assigned_to;
    }

    // Add event to timeline
    const newEvent = {
      id: uuidv4(),
      type: 'status_change',
      message: `Status changed to ${status}`,
      timestamp: new Date().toISOString(),
      actor: actorName || 'Admin',
    };

    updateData.events = [...incident.events, newEvent];

    await incidentRef.update(updateData);

    const updatedDoc = await incidentRef.get();
    const updatedIncident = updatedDoc.data();

    // Emit real-time update
    const io = req.app.get('io');
    if (io) {
      io.emit('incident:updated', updatedIncident);
    }

    res.json({
      success: true,
      incident: updatedIncident,
    });
  } catch (error) {
    console.error('Error updating incident:', error);
    res.status(500).json({ error: 'Failed to update incident' });
  }
});

// POST /api/incidents/:id/events - Add event to incident timeline
router.post('/:id/events', async (req, res) => {
  try {
    const { id } = req.params;
    const { type, message, actorName } = req.body;

    const incidentRef = db().collection('incidents').doc(id);
    const doc = await incidentRef.get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    const incident = doc.data();
    const newEvent = {
      id: uuidv4(),
      type: type || 'update',
      message,
      timestamp: new Date().toISOString(),
      actor: actorName || 'System',
    };

    const events = [...incident.events, newEvent];

    await incidentRef.update({
      events,
      updated_at: new Date().toISOString(),
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('incident:event', { incidentId: id, event: newEvent });
    }

    res.json({
      success: true,
      event: newEvent,
    });
  } catch (error) {
    console.error('Error adding event:', error);
    res.status(500).json({ error: 'Failed to add event' });
  }
});

// GET /api/incidents/stats/summary - Get dashboard statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const snapshot = await db().collection('incidents').get();
    const incidents = [];
    snapshot.forEach((doc) => incidents.push(doc.data()));

    const stats = {
      total: incidents.length,
      active: incidents.filter((i) => ['pending', 'acknowledged', 'in_progress'].includes(i.status))
        .length,
      resolved: incidents.filter((i) => i.status === 'resolved').length,
      critical: incidents.filter((i) => i.severity === 'Critical').length,
      high: incidents.filter((i) => i.severity === 'High').length,
      by_type: {},
      recent: incidents.slice(0, 10),
    };

    incidents.forEach((i) => {
      stats.by_type[i.incident_type] = (stats.by_type[i.incident_type] || 0) + 1;
    });

    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

module.exports = router;
