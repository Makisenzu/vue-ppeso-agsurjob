-- 183 · NSRP Form 2 employer list: indexes for its search, municipality filter and order
-- The page (Provincial and Municipal PESO) searches employers.establishments with ILIKE '%word%' on the name,
-- trade name, acronym and TIN, filters by municipality the same way, and lists them by name a page at a time.
-- One multicolumn trigram GIN index serves any of those columns; also used by the "find existing establishment"
-- picker. Indexes only: no data or access change. pg_trgm is in extensions since 160. Safe to re-run.

CREATE INDEX IF NOT EXISTS idx_establishments_search_trgm
  ON employers.establishments USING gin (
    business_name extensions.gin_trgm_ops,
    trade_name extensions.gin_trgm_ops,
    acronym extensions.gin_trgm_ops,
    tin extensions.gin_trgm_ops,
    city_municipality extensions.gin_trgm_ops
  );

CREATE INDEX IF NOT EXISTS idx_establishments_name_order
  ON employers.establishments (business_name, id);
