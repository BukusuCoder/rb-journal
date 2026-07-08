import React, { useState } from 'react';
import { postTrade } from '../api';

const SESSIONS = ['London', 'New York', 'Asian'];
const DIRECTIONS = ['Buy', 'Sell'];

const emptyForm = {
  date: new Date().toISOString().slice(0, 10),
  session: 'London',
  symbol: '',
  direction: 'Buy',
  entry_price: '',
  exit_price: '',
  volume: '',
  profit_loss: '',
  commission: '0',
  swap: '0',
};

export default function TradeForm({ onTradeLogged }) {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(false);

    try {
      const payload = {
        ...form,
        entry_price: parseFloat(form.entry_price),
        exit_price: parseFloat(form.exit_price),
        volume: parseFloat(form.volume),
        profit_loss: parseFloat(form.profit_loss),
        commission: parseFloat(form.commission || 0),
        swap: parseFloat(form.swap || 0),
      };

      await postTrade(payload);
      setSuccess(true);
      setForm(emptyForm);
      if (onTradeLogged) onTradeLogged();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to log trade');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="card trade-form" onSubmit={handleSubmit}>
      <h2>Log Trade</h2>

      <div className="form-grid">
        <label>
          Date
          <input type="date" name="date" value={form.date} onChange={handleChange} required />
        </label>

        <label>
          Session
          <select name="session" value={form.session} onChange={handleChange}>
            {SESSIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>

        <label>
          Symbol
          <input type="text" name="symbol" placeholder="EURUSD" value={form.symbol} onChange={handleChange} required />
        </label>

        <label>
          Direction
          <select name="direction" value={form.direction} onChange={handleChange}>
            {DIRECTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>

        <label>
          Entry Price
          <input type="number" step="0.00001" name="entry_price" value={form.entry_price} onChange={handleChange} required />
        </label>

        <label>
          Exit Price
          <input type="number" step="0.00001" name="exit_price" value={form.exit_price} onChange={handleChange} required />
        </label>

        <label>
          Volume (lots)
          <input type="number" step="0.01" name="volume" value={form.volume} onChange={handleChange} required />
        </label>

        <label>
          Profit / Loss
          <input type="number" step="0.01" name="profit_loss" value={form.profit_loss} onChange={handleChange} required />
        </label>

        <label>
          Commission
          <input type="number" step="0.01" name="commission" value={form.commission} onChange={handleChange} />
        </label>

        <label>
          Swap
          <input type="number" step="0.01" name="swap" value={form.swap} onChange={handleChange} />
        </label>
      </div>

      {error && <p className="error-text">{error}</p>}
      {success && <p className="success-text">Trade logged.</p>}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Logging...' : 'Log Trade'}
      </button>
    </form>
  );
}
