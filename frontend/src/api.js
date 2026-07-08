// api.js — centralized axios client for RB Journal backend
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

export const getTrades = (params = {}) => api.get('/trades', { params });
export const getStats = (params = {}) => api.get('/stats', { params });
export const postTrade = (trade) => api.post('/trade', trade);
export const deleteTrade = (id) => api.delete(`/trade/${id}`);

export default api;
