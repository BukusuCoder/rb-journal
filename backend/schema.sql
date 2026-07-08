-- RB Journal — PostgreSQL schema
-- Run this once against your database (Render Postgres, or local psql)

CREATE TABLE IF NOT EXISTS trades (
    id             SERIAL PRIMARY KEY,
    date           DATE NOT NULL,
    session        VARCHAR(20) NOT NULL CHECK (session IN ('London', 'New York', 'Asian')),
    symbol         VARCHAR(20) NOT NULL,
    direction      VARCHAR(5) NOT NULL CHECK (direction IN ('Buy', 'Sell')),
    entry_price    NUMERIC(12,5) NOT NULL,
    exit_price     NUMERIC(12,5) NOT NULL,
    volume         NUMERIC(10,2) NOT NULL,
    profit_loss    NUMERIC(12,2) NOT NULL,
    commission     NUMERIC(10,2) DEFAULT 0,
    swap           NUMERIC(10,2) DEFAULT 0,
    created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Speeds up the filters we use most: by date and by session
CREATE INDEX IF NOT EXISTS idx_trades_date ON trades(date);
CREATE INDEX IF NOT EXISTS idx_trades_session ON trades(session);
CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(symbol);
