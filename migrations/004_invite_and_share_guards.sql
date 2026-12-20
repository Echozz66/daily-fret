delete from invitation where code like 'REPLICAINVITE%';

alter table share add column if not exists created_by integer;

alter table market add column if not exists share_code text;

update market
set share_code = upper(substr(md5(random()::text || id::text || clock_timestamp()::text), 1, 12))
where share_code is null;

create unique index if not exists market_share_code_idx on market (share_code);
