import React, { useState } from 'react';
import TradeForm from './components/TradeForm';
import TradeTable from './components/TradeTable';
import StatsDashboard from './components/StatsDashboard';

export default function App() {
  // Bumping refreshKey re-triggers fetches in child components after a
  // trade is logged or deleted, keeping stats/table in sync.
  const [refreshKey, setRefreshKey] = useState(0);
  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>RB Journal</h1>
        <p className="tagline">Real-time trade logging &amp; performance dashboard</p>
      </header>

      <main className="app-main">
        <StatsDashboard refreshKey={refreshKey} />
        <TradeForm onTradeLogged={triggerRefresh} />
        <TradeTable refreshKey={refreshKey} onChange={triggerRefresh} />
      </main>

      <footer className="app-footer">
        <span>RB Journal — personal trading log</span>
      </footer>
    </div>
  );
}
