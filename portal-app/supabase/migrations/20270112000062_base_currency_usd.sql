-- 0062: The firm's base currency is US dollars.
-- New rates, quotes, budgets, invoices and expense claims start in USD. Records already made keep the currency
-- they were made in: an amount is never relabelled without being converted.
alter table finance_settings alter column currency set default 'USD';
alter table line_rates alter column currency set default 'USD';
alter table family_budgets alter column currency set default 'USD';
alter table invoices alter column currency set default 'USD';
alter table quotes alter column currency set default 'USD';
alter table expenses alter column currency set default 'USD';
update finance_settings set currency = 'USD', updated_at = now() where id = 1 and currency <> 'USD';
