-- 0005_seed_defaults.sql
-- Default platform settings, initial coin price history, and starter investment plans

INSERT INTO public.platform_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.coin_price_history (price_usd, reason)
SELECT 1.250000, 'Initial platform coin price configuration'
WHERE NOT EXISTS (SELECT 1 FROM public.coin_price_history);

INSERT INTO public.investment_plans (name, description, duration_days, daily_return_pct, min_amount, max_amount, is_active)
SELECT * FROM (VALUES
  ('Starter Yield 15D', 'Short-term fixed-duration centralized yield plan with daily accrual.', 15, 1.2000, 50.00, 5000.00, true),
  ('Growth Capital 30D', 'Balanced 30-day locked principal plan with competitive daily returns.', 30, 1.8000, 250.00, 25000.00, true),
  ('Premier Vault 60D', 'Extended 60-day institutional-tier centralized investment plan.', 60, 2.5000, 1000.00, 100000.00, true)
) AS v(name, description, duration_days, daily_return_pct, min_amount, max_amount, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.investment_plans);
