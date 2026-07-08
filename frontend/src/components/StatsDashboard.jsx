import React, { useEffect, useState, useCallback } from 'react';
import { getStats } from '../api';
import EquityCurve from './EquityCurve';

export default function StatsDashboard({ refreshKey }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getStats();
      setStats(res.data);
    } catch (err) {
      setError('Failed to load stats');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats, refreshKey]);

  if (loading) return <div className="card"><p>Loading stats...</p></div>;
  if (error) return <div className="card"><p className="error-text">{error}</p></div>;
  if (!stats) return null;

  const {
    profitFactor, winRate, wins, losses, totalTrades,
    maxDrawdown, maxDrawdownPct, grossProfit, grossLoss, equityCurve,
  } = stats;

  return (
    <div className="card stats-dashboard">
      <h2>Dashboard</h2>
      <div className="stats-grid">
        <StatCard label="Profit Factor" value={profitFactor === null ? '—' : profitFactor} />
        <StatCard label="Win Rate" value={`${winRate}%`} sub={`${wins}W / ${losses}L of ${totalTrades}`} />
        <StatCard label="Max Drawdown" value={`$${maxDrawdown}`} sub={`${maxDrawdownPct}% of peak equity`} />
        <StatCard label="Gross Profit" value={`$${grossProfit}`} />
        <StatCard label="Gross Loss" value={`$${grossLoss}`} />
        <StatCard label="Total Trades" value={totalTrades} />
      </div>

      <EquityCurve equityCurve={equityCurve} />
    </div>
  );
}

function StatCard({ label, value, sub }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="stat-sub">{sub}</span>}
    </div>
  );
}
