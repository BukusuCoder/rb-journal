// server.js — RB Journal backend
// Node.js + Express + PostgreSQL

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const VALID_SESSIONS = ['London', 'New York', 'Asian'];
const VALID_DIRECTIONS = ['Buy', 'Sell'];

/**
 * Net P/L per trade = profit_loss - commission - swap (both stored as costs).
 * We treat commission and swap as already-signed values as they come from the
 * broker (usually negative), so we ADD them. If your broker reports them as
 * positive "cost" numbers, flip the sign here.
 */
const netPlSql = `(profit_loss + commission + swap)`;

// ---------------------------------------------------------------------------
// Drawdown calculation (JS function)
// ---------------------------------------------------------------------------
/**
 * Computes the equity curve and max drawdown from an ordered list of trades.
 * @param {Array<{net_pl: number, date: string}>} trades - ordered oldest -> newest
 * @param {number} startingBalance - account balance before the first trade
 * @returns {{ equityCurve: Array, maxDrawdown: number, maxDrawdownPct: number }}
 */
function calculateDrawdown(trades, startingBalance = 0) {
  let equity = startingBalance;
  let peak = startingBalance;
  let maxDrawdown = 0;      // in currency
  let maxDrawdownPct = 0;   // as a percentage of peak

  const equityCurve = [];

  for (const t of trades) {
    equity += Number(t.net_pl);
    if (equity > peak) peak = equity;

    const drawdown = peak - equity;
    const drawdownPct = peak > 0 ? (drawdown / peak) * 100 : 0;

    if (drawdown > maxDrawdown) maxDrawdown = drawdown;
    if (drawdownPct > maxDrawdownPct) maxDrawdownPct = drawdownPct;

    equityCurve.push({
      date: t.date,
      equity: Number(equity.toFixed(2)),
      drawdown: Number(drawdown.toFixed(2)),
    });
  }

  return {
    equityCurve,
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
  };
}

// ---------------------------------------------------------------------------
// GET /stats — profit factor, win rate, drawdown (optionally filtered)
// ---------------------------------------------------------------------------
app.get('/stats', async (req, res) => {
  const { session, date, symbol, startingBalance } = req.query;

  try {
    const filters = [];
    const values = [];
    let idx = 1;

    if (session) {
      filters.push(`session = $${idx++}`);
      values.push(session);
    }
    if (date) {
      filters.push(`date = $${idx++}`);
      values.push(date);
    }
    if (symbol) {
      filters.push(`symbol = $${idx++}`);
      values.push(symbol);
    }
    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    // --- Profit Factor SQL ---
    // Profit Factor = gross profit / gross loss (absolute value)
    const profitFactorQuery = `
      SELECT
        COALESCE(SUM(CASE WHEN ${netPlSql} > 0 THEN ${netPlSql} ELSE 0 END), 0) AS gross_profit,
        COALESCE(SUM(CASE WHEN ${netPlSql} < 0 THEN ABS(${netPlSql}) ELSE 0 END), 0) AS gross_loss
      FROM trades
      ${whereClause};
    `;

    // --- Win Rate SQL ---
    // Win Rate = (winning trades / total trades) * 100
    const winRateQuery = `
      SELECT
        COUNT(*) FILTER (WHERE ${netPlSql} > 0) AS wins,
        COUNT(*) FILTER (WHERE ${netPlSql} < 0) AS losses,
        COUNT(*) FILTER (WHERE ${netPlSql} = 0) AS breakeven,
        COUNT(*) AS total
      FROM trades
      ${whereClause};
    `;

    // --- Trades ordered for equity curve / drawdown ---
    const orderedTradesQuery = `
      SELECT date, ${netPlSql} AS net_pl
      FROM trades
      ${whereClause}
      ORDER BY date ASC, created_at ASC, id ASC;
    `;

    const [pfResult, wrResult, tradesResult] = await Promise.all([
      pool.query(profitFactorQuery, values),
      pool.query(winRateQuery, values),
      pool.query(orderedTradesQuery, values),
    ]);

    const { gross_profit, gross_loss } = pfResult.rows[0];
    const grossProfit = Number(gross_profit);
    const grossLoss = Number(gross_loss);

    // Guard against divide-by-zero: if there are no losses, profit factor is
    // undefined/infinite — we report it as null (no losing trades yet) instead
    // of returning Infinity, which breaks JSON.
    const profitFactor = grossLoss === 0
      ? (grossProfit > 0 ? null : 0)
      : Number((grossProfit / grossLoss).toFixed(2));

    const { wins, losses, breakeven, total } = wrResult.rows[0];
    const totalTrades = Number(total);
    const winRate = totalTrades > 0
      ? Number(((Number(wins) / totalTrades) * 100).toFixed(2))
      : 0;

    const { equityCurve, maxDrawdown, maxDrawdownPct } = calculateDrawdown(
      tradesResult.rows,
      startingBalance ? Number(startingBalance) : 0
    );

    res.json({
      filters: { session: session || null, date: date || null, symbol: symbol || null },
      profitFactor,
      grossProfit: Number(grossProfit.toFixed(2)),
      grossLoss: Number(grossLoss.toFixed(2)),
      winRate,
      wins: Number(wins),
      losses: Number(losses),
      breakeven: Number(breakeven),
      totalTrades,
      maxDrawdown,
      maxDrawdownPct,
      equityCurve,
    });
  } catch (err) {
    console.error('GET /stats error:', err);
    res.status(500).json({ error: 'Failed to calculate stats' });
  }
});

// ---------------------------------------------------------------------------
// GET /trades — list trades, filterable by session/date/symbol
// e.g. GET /trades?session=London&date=2026-07-07
// ---------------------------------------------------------------------------
app.get('/trades', async (req, res) => {
  const { session, date, symbol, from, to } = req.query;

  try {
    const filters = [];
    const values = [];
    let idx = 1;

    if (session) {
      filters.push(`session = $${idx++}`);
      values.push(session);
    }
    if (date) {
      filters.push(`date = $${idx++}`);
      values.push(date);
    }
    if (symbol) {
      filters.push(`symbol = $${idx++}`);
      values.push(symbol);
    }
    if (from) {
      filters.push(`date >= $${idx++}`);
      values.push(from);
    }
    if (to) {
      filters.push(`date <= $${idx++}`);
      values.push(to);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    // Segregation by session and date query
    const query = `
      SELECT id, date, session, symbol, direction, entry_price, exit_price,
             volume, profit_loss, commission, swap,
             ${netPlSql} AS net_pl, created_at
      FROM trades
      ${whereClause}
      ORDER BY date DESC, created_at DESC, id DESC;
    `;

    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error('GET /trades error:', err);
    res.status(500).json({ error: 'Failed to fetch trades' });
  }
});

// ---------------------------------------------------------------------------
// GET /trades/summary — trades grouped by session and date (aggregate view)
// ---------------------------------------------------------------------------
app.get('/trades/summary', async (req, res) => {
  try {
    const query = `
      SELECT
        date,
        session,
        COUNT(*) AS trade_count,
        SUM(${netPlSql}) AS net_pl,
        COUNT(*) FILTER (WHERE ${netPlSql} > 0) AS wins,
        COUNT(*) FILTER (WHERE ${netPlSql} < 0) AS losses
      FROM trades
      GROUP BY date, session
      ORDER BY date DESC, session ASC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('GET /trades/summary error:', err);
    res.status(500).json({ error: 'Failed to fetch trade summary' });
  }
});

// ---------------------------------------------------------------------------
// POST /trade — log a new trade
// ---------------------------------------------------------------------------
app.post('/trade', async (req, res) => {
  const {
    date,
    session,
    symbol,
    direction,
    entry_price,
    exit_price,
    volume,
    profit_loss,
    commission = 0,
    swap = 0,
  } = req.body;

  // Basic validation
  const missing = [];
  if (!date) missing.push('date');
  if (!session) missing.push('session');
  if (!symbol) missing.push('symbol');
  if (!direction) missing.push('direction');
  if (entry_price === undefined) missing.push('entry_price');
  if (exit_price === undefined) missing.push('exit_price');
  if (volume === undefined) missing.push('volume');
  if (profit_loss === undefined) missing.push('profit_loss');

  if (missing.length) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!VALID_SESSIONS.includes(session)) {
    return res.status(400).json({ error: `session must be one of: ${VALID_SESSIONS.join(', ')}` });
  }
  if (!VALID_DIRECTIONS.includes(direction)) {
    return res.status(400).json({ error: `direction must be one of: ${VALID_DIRECTIONS.join(', ')}` });
  }

  try {
    const query = `
      INSERT INTO trades
        (date, session, symbol, direction, entry_price, exit_price, volume, profit_loss, commission, swap)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *;
    `;
    const values = [date, session, symbol, direction, entry_price, exit_price, volume, profit_loss, commission, swap];
    const result = await pool.query(query, values);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('POST /trade error:', err);
    res.status(500).json({ error: 'Failed to log trade' });
  }
});

// ---------------------------------------------------------------------------
// DELETE /trade/:id — remove a trade (handy for fixing manual entry mistakes)
// ---------------------------------------------------------------------------
app.delete('/trade/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM trades WHERE id = $1 RETURNING id;', [req.params.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Trade not found' });
    }
    res.json({ deleted: result.rows[0].id });
  } catch (err) {
    console.error('DELETE /trade/:id error:', err);
    res.status(500).json({ error: 'Failed to delete trade' });
  }
});

// ---------------------------------------------------------------------------
// Health check (useful for Render)
// ---------------------------------------------------------------------------
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`RB Journal backend running on port ${PORT}`);
});

module.exports = app;
