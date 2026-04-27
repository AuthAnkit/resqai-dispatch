import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Incidents API
export const incidentsAPI = {
  // Create new incident
  create: async (data) => {
    const response = await api.post('/incidents', data);
    return response.data;
  },

  // Get all incidents
  getAll: async (params = {}) => {
    const response = await api.get('/incidents', { params });
    return response.data;
  },

  // Get single incident
  getById: async (id) => {
    const response = await api.get(`/incidents/${id}`);
    return response.data;
  },

  // Update incident status
  updateStatus: async (id, status, actorName, assigned_to) => {
    const response = await api.patch(`/incidents/${id}/status`, {
      status,
      actorName,
      assigned_to,
    });
    return response.data;
  },

  // Add event to incident
  addEvent: async (id, type, message, actorName) => {
    const response = await api.post(`/incidents/${id}/events`, {
      type,
      message,
      actorName,
    });
    return response.data;
  },

  // Get statistics
  getStats: async () => {
    const response = await api.get('/incidents/stats/summary');
    return response.data;
  },
};

export default api;
