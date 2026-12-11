-- 0063: US rules (decision 11 Dec). There is no VAT in the US, and advisory services are generally not subject to
-- sales tax, so the firm's tax rate starts at 0%. Operations can still set a rate in Finance settings where a state
-- requires one. The column keeps its name (vat_rate); screens call it sales tax.
alter table finance_settings alter column vat_rate set default 0;
update finance_settings set vat_rate = 0, updated_at = now() where id = 1 and vat_rate <> 0;
