import React, { useEffect, useState, useCallback } from 'react';
import { getTrades, deleteTrade } from '../api';

const SESSIONS = ['All', 'London', 'New York', 'Asian'];

export default function TradeTable({ refreshKey, onChange }) {
  const [trades, setTrades] = useState([]);
  const [session, setSession] = useState('All');
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchTrades = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (session !== 'All') params.session = session;
      if (date) params.date = date;
      const res = await getTrades(params);
      setTrades(res.data);
    } catch (err) {
      setError('Failed to load trades');
    } finally {
      setLoading(false);
    }
  }, [session, date]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades, refreshKey]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this trade?')) return;
    await deleteTrade(id);
    fetchTrades();
    if (onChange) onChange();
  };

  return (
    <div className="card">
      <h2>Trades</h2>

      <div className="filters">
        <label>
          Session
          <select value={session} onChange={(e) => setSession(e.target.value)}>
            {SESSIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>

        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        {(session !== 'All' || date) && (
          <button type="button" className="secondary" onClick={() => { setSession('All'); setDate(''); }}>
            Clear filters
          </button>
        )}
      </div>

      {loading && <p>Loading trades...</p>}
      {error && <p className="error-text">{error}</p>}

      {!loading && trades.length === 0 && <p>No trades found.</p>}

      {!loading && trades.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Session</th>
                <th>Symbol</th>
                <th>Dir</th>
                <th>Entry</th>
                <th>Exit</th>
                <th>Volume</th>
                <th>P/L</th>
                <th>Comm</th>
                <th>Swap</th>
                <th>Net</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => (
                <tr key={t.id}>
                  <td>{t.date?.slice(0, 10)}</td>
                  <td>{t.session}</td>
                  <td>{t.symbol}</td>
                  <td>{t.direction}</td>
                  <td>{Number(t.entry_price).toFixed(5)}</td>
                  <td>{Number(t.exit_price).toFixed(5)}</td>
                  <td>{Number(t.volume).toFixed(2)}</td>
                  <td>{Number(t.profit_loss).toFixed(2)}</td>
                  <td>{Number(t.commission).toFixed(2)}</td>
                  <td>{Number(t.swap).toFixed(2)}</td>
                  <td className={Number(t.net_pl) >= 0 ? 'positive' : 'negative'}>
                    {Number(t.net_pl).toFixed(2)}
                  </td>
                  <td>
                    <button type="button" className="link-btn" onClick={() => handleDelete(t.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
