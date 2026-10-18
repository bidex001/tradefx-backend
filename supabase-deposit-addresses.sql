-- Configure the operator-provided BTC and ETH receive addresses.
-- Duplicate rows are kept but set inactive; one row per coin remains active.
begin;

with ranked as (
    select ctid, row_number() over (order by is_active desc, ctid) as row_number
    from public.deposit_settings
    where cryptocurrency = 'bitcoin'
)
update public.deposit_settings as setting
set wallet_address = 'bc1qh4hcjd9arhpwz5jz5gk8gu77rkm2krl2qjj9mv',
    minimum_amount = 0.0003,
    maximum_amount = null,
    is_active = (ranked.row_number = 1)
from ranked
where setting.ctid = ranked.ctid;

insert into public.deposit_settings (cryptocurrency, wallet_address, minimum_amount, maximum_amount, is_active)
select 'bitcoin', 'bc1qh4hcjd9arhpwz5jz5gk8gu77rkm2krl2qjj9mv', 0.0003, null, true
where not exists (
    select 1 from public.deposit_settings where cryptocurrency = 'bitcoin'
);

with ranked as (
    select ctid, row_number() over (order by is_active desc, ctid) as row_number
    from public.deposit_settings
    where cryptocurrency = 'ethereum'
)
update public.deposit_settings as setting
set wallet_address = '0xA6CaCFA1AFb79E02e11f6a0205BBCf2DfEd2C26B',
    minimum_amount = 0.00000001,
    maximum_amount = null,
    is_active = (ranked.row_number = 1)
from ranked
where setting.ctid = ranked.ctid;

insert into public.deposit_settings (cryptocurrency, wallet_address, minimum_amount, maximum_amount, is_active)
select 'ethereum', '0xA6CaCFA1AFb79E02e11f6a0205BBCf2DfEd2C26B', 0.00000001, null, true
where not exists (
    select 1 from public.deposit_settings where cryptocurrency = 'ethereum'
);

with ranked as (
    select ctid, row_number() over (order by is_active desc, ctid) as row_number
    from public.deposit_settings
    where cryptocurrency in ('tron', 'trx')
)
update public.deposit_settings as setting
set cryptocurrency = 'tron',
    wallet_address = 'TCjAgfkrn2WNgVC8M9MS9BrSAVasPxkHzw',
    minimum_amount = 0.00000001,
    maximum_amount = null,
    is_active = (ranked.row_number = 1)
from ranked
where setting.ctid = ranked.ctid;

insert into public.deposit_settings (cryptocurrency, wallet_address, minimum_amount, maximum_amount, is_active)
select 'tron', 'TCjAgfkrn2WNgVC8M9MS9BrSAVasPxkHzw', 0.00000001, null, true
where not exists (
    select 1 from public.deposit_settings where cryptocurrency in ('tron', 'trx')
);

commit;
