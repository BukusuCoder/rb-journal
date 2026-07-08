# RB Journal

A personal real-time trade journal: log trades, and track profit factor, win rate,
drawdown, and equity curve — segmented by session (London / New York / Asian) and date.

## Structure
```
rb-journal/
├── backend/            Node.js + Express + PostgreSQL API
│   ├── server.js       Routes + profit factor / win rate / drawdown logic
│   ├── db.js           Postgres connection pool
│   ├── schema.sql      Trades table + indexes
│   ├── package.json
│   └── .env.example
├── frontend/           React dashboard
│   ├── src/
│   │   ├── components/
│   │   │   ├── TradeForm.jsx        Manual trade entry
│   │   │   ├── TradeTable.jsx       Filterable trade log
│   │   │   ├── StatsDashboard.jsx   Profit factor / win rate / drawdown cards
│   │   │   └── EquityCurve.jsx      Chart.js cumulative P/L chart
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── api.js       Axios client for the backend
│   │   └── index.js
│   ├── package.json
│   └── .env.example
└── DEPLOYMENT.md       Step-by-step Render + Vercel + DNS setup
```

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/stats` | Profit factor, win rate, drawdown, equity curve. Optional query params: `session`, `date`, `symbol`, `startingBalance` |
| `GET` | `/trades` | List trades. Optional query params: `session`, `date`, `symbol`, `from`, `to` |
| `GET` | `/trades/summary` | Trades grouped by date + session |
| `POST` | `/trade` | Log a new trade |
| `DELETE` | `/trade/:id` | Remove a trade |
| `GET` | `/health` | Uptime check |

### POST /trade body
```json
{
  "date": "2026-07-07",
  "session": "London",
  "symbol": "EURUSD",
  "direction": "Buy",
  "entry_price": 1.0850,
  "exit_price": 1.0872,
  "volume": 0.5,
  "profit_loss": 110.00,
  "commission": -2.00,
  "swap": -0.50
}
```

## Calculation notes

- **Net P/L** used throughout stats = `profit_loss + commission + swap` (commission/swap
  are expected as broker-signed values, usually negative — flip the sign in `server.js`
  if your broker reports them as positive costs).
- **Profit Factor** = gross profit ÷ gross loss. Returned as `null` if there are no
  losing trades yet (avoids `Infinity` in JSON).
- **Win Rate** = winning trades ÷ total trades × 100.
- **Drawdown** is computed in JS (`calculateDrawdown` in `server.js`) by walking the
  ordered equity curve and tracking peak-to-trough distance, both in currency and as a
  percentage of the running peak.

## Quick start

See [DEPLOYMENT.md](./DEPLOYMENT.md) for full Render/Vercel/DNS steps. Locally:

```bash
# Backend
cd backend && cp .env.example .env && npm install && npm run dev

# Frontend (separate terminal)
cd frontend && cp .env.example .env && npm install && npm start
```
