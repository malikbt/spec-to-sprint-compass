-- DayDay Phase B: financial ledger
-- Sign convention: a POSITIVE balance is the amount DayDay owes the supplier.
-- balance = opening balance + finalized purchase lines - payments - returns.
-- A negative balance is "credit in DayDay's favour" and is flagged for review in the UI.

create or replace function public.dd_norm(_t text) returns text
language sql immutable as $$ select lower(regexp_replace(btrim(coalesce(_t,'')), '\s+', ' ', 'g')) $$;

create or replace function public.dd_phone_key(_t text) returns text
language sql immutable as $$ select right(regexp_replace(coalesce(_t,''), '\D', '', 'g'), 8) $$;

create or replace function public.dd_unit_is_integer(_u text) returns boolean
language sql immutable as $$ select _u in ('piece','box','pack','bottle','can','bag','crate','bunch','tray') $$;

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  name_norm text generated always as (public.dd_norm(name)) stored,
  phone text not null check (length(regexp_replace(phone, '\D', '', 'g')) between 8 and 15),
  phone_key text generated always as (public.dd_phone_key(phone)) stored,
  address text check (address is null or length(address) <= 300),
  notes text check (notes is null or length(notes) <= 1000),
  status text not null default 'active' check (status in ('active','pending','disabled','rejected')),
  duplicate_matches jsonb,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  disabled_at timestamptz,
  disabled_by uuid references public.profiles(id),
  decided_by uuid references public.profiles(id),
  decided_at timestamptz,
  decision_reason text
);
create index suppliers_name_norm_idx on public.suppliers (name_norm);
create index suppliers_phone_key_idx on public.suppliers (phone_key);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  name_norm text generated always as (public.dd_norm(name)) stored,
  unit text not null check (unit in ('kg','g','l','ml','piece','box','pack','bottle','can','bag','crate','bunch','tray')),
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_name_norm_idx on public.items (name_norm);

create table public.opening_balances (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null unique references public.suppliers(id),
  amount numeric(14,3) not null check (amount >= 0),
  effective_date date not null,
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.balance_verifications (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers(id),
  as_of_date date not null,
  reported_balance numeric(14,3) not null,
  calculated_balance numeric(14,3) not null,
  discrepancy numeric(14,3) not null,
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
create index balance_verifications_supplier_idx on public.balance_verifications (supplier_id, as_of_date);

create table public.purchases (
  id uuid primary key,
  supplier_id uuid not null references public.suppliers(id),
  effective_date date not null,
  entry_mode text not null check (entry_mode in ('standard','quick')),
  invoice_ref text check (invoice_ref is null or length(invoice_ref) <= 80),
  invoice_date date,
  notes text check (notes is null or length(notes) <= 1000),
  status text not null check (status in ('finalized','pending','cancelled')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  correction_count integer not null default 0,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id),
  cancel_reason text
);
create index purchases_supplier_date_idx on public.purchases (supplier_id, effective_date);
create index purchases_created_by_idx on public.purchases (created_by, created_at desc);

create table public.purchase_lines (
  id uuid primary key,
  purchase_id uuid not null references public.purchases(id),
  line_no integer not null,
  item_id uuid not null references public.items(id),
  quantity numeric(14,3) not null check (quantity > 0),
  unit_price numeric(14,3) not null check (unit_price > 0),
  calculated_total numeric(14,3) not null,
  override_total numeric(14,3) check (override_total is null or override_total >= 0),
  override_reason text,
  override_by uuid references public.profiles(id),
  override_at timestamptz,
  line_total numeric(14,3) generated always as (coalesce(override_total, calculated_total)) stored,
  stock_count numeric(14,3) not null check (stock_count >= 0),
  status text not null default 'active' check (status in ('active','pending','cancelled','removed')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (override_total is null or (override_reason is not null and length(btrim(override_reason)) > 0 and override_by is not null and override_at is not null))
);
create index purchase_lines_purchase_idx on public.purchase_lines (purchase_id);
create index purchase_lines_item_idx on public.purchase_lines (item_id);

create table public.payments (
  id uuid primary key,
  supplier_id uuid not null references public.suppliers(id),
  amount numeric(14,3) not null check (amount > 0),
  effective_date date not null,
  reference text check (reference is null or length(reference) <= 80),
  notes text check (notes is null or length(notes) <= 1000),
  needs_review boolean not null default false,
  excess_amount numeric(14,3),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  correction_count integer not null default 0
);
create index payments_supplier_date_idx on public.payments (supplier_id, effective_date);

create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id),
  purchase_id uuid not null references public.purchases(id),
  amount numeric(14,3) not null check (amount > 0),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (payment_id, purchase_id)
);
create index payment_allocations_purchase_idx on public.payment_allocations (purchase_id);

create table public.supplier_returns (
  id uuid primary key,
  supplier_id uuid not null references public.suppliers(id),
  item_id uuid not null references public.items(id),
  quantity numeric(14,3) not null check (quantity > 0),
  total_value numeric(14,3) not null check (total_value > 0),
  effective_date date not null,
  reason text not null check (length(btrim(reason)) between 1 and 500),
  needs_review boolean not null default false,
  excess_amount numeric(14,3),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  correction_count integer not null default 0
);
create index supplier_returns_supplier_date_idx on public.supplier_returns (supplier_id, effective_date);
create index supplier_returns_item_idx on public.supplier_returns (item_id);

create table public.corrections (
  id uuid primary key,
  entity_type text not null check (entity_type in ('purchase','payment','return','opening_balance')),
  entity_id uuid not null,
  before_data jsonb not null,
  after_data jsonb not null,
  reason text,
  corrected_by uuid not null references public.profiles(id),
  corrected_at timestamptz not null default now()
);
create index corrections_entity_idx on public.corrections (entity_type, entity_id, corrected_at);

create table public.cancellation_requests (
  id uuid primary key,
  purchase_id uuid not null references public.purchases(id),
  requested_by uuid not null references public.profiles(id),
  reason text not null check (length(btrim(reason)) between 1 and 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_by uuid references public.profiles(id),
  decided_at timestamptz,
  decision_reason text,
  created_at timestamptz not null default now()
);
create unique index cancellation_one_pending on public.cancellation_requests (purchase_id) where status = 'pending';

create table public.notifications (
  id bigint generated always as identity primary key,
  recipient_id uuid not null references public.profiles(id),
  category text not null,
  kind text not null,
  params jsonb not null default '{}'::jsonb,
  entity_type text,
  entity_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('purchase','payment')),
  entity_id uuid not null,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','application/pdf')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 5242880),
  uploaded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  superseded_at timestamptz,
  superseded_by uuid references public.profiles(id)
);
create index attachments_entity_idx on public.attachments (entity_type, entity_id);

grant select on public.suppliers, public.items, public.opening_balances, public.balance_verifications,
  public.purchases, public.purchase_lines, public.payments, public.payment_allocations, public.supplier_returns,
  public.corrections, public.cancellation_requests, public.notifications, public.attachments to authenticated;
grant all on public.suppliers, public.items, public.opening_balances, public.balance_verifications,
  public.purchases, public.purchase_lines, public.payments, public.payment_allocations, public.supplier_returns,
  public.corrections, public.cancellation_requests, public.notifications, public.attachments to service_role;

alter table public.suppliers enable row level security;
alter table public.items enable row level security;
alter table public.opening_balances enable row level security;
alter table public.balance_verifications enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_lines enable row level security;
alter table public.payments enable row level security;
alter table public.payment_allocations enable row level security;
alter table public.supplier_returns enable row level security;
alter table public.corrections enable row level security;
alter table public.cancellation_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.attachments enable row level security;

create policy "Active users read suppliers" on public.suppliers for select to authenticated
  using (public.is_active_session() and (status in ('active','disabled') or created_by = auth.uid() or public.has_role(auth.uid(),'owner')));
create policy "Active users read items" on public.items for select to authenticated using (public.is_active_session());
create policy "Active users read opening balances" on public.opening_balances for select to authenticated using (public.is_active_session());
create policy "Active users read verifications" on public.balance_verifications for select to authenticated using (public.is_active_session());
create policy "Active users read purchases" on public.purchases for select to authenticated using (public.is_active_session());
create policy "Active users read purchase lines" on public.purchase_lines for select to authenticated using (public.is_active_session());
create policy "Active users read payments" on public.payments for select to authenticated using (public.is_active_session());
create policy "Active users read allocations" on public.payment_allocations for select to authenticated using (public.is_active_session());
create policy "Active users read returns" on public.supplier_returns for select to authenticated using (public.is_active_session());
create policy "Active users read corrections" on public.corrections for select to authenticated using (public.is_active_session());
create policy "Requester or owner reads cancellations" on public.cancellation_requests for select to authenticated
  using (public.is_active_session() and (requested_by = auth.uid() or public.has_role(auth.uid(),'owner')));
create policy "Recipient reads own notifications" on public.notifications for select to authenticated
  using (public.is_active_session() and recipient_id = auth.uid());
create policy "Active users read attachments" on public.attachments for select to authenticated using (public.is_active_session());

create or replace function public.dd_actor() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_active_session() then raise exception 'not_allowed'; end if;
  return auth.uid();
end $$;

create or replace function public.dd_today() returns date
language sql stable as $$ select (now() at time zone 'Africa/Tunis')::date $$;

create or replace function public.dd_owner_id() returns uuid
language sql stable security definer set search_path = public as $$
  select user_id from public.user_roles where role = 'owner' limit 1
$$;

create or replace function public.dd_display_name(_uid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when public.is_active_session() then (select display_name from public.profiles where id = _uid) end
$$;

create or replace function public.user_directory()
returns table (id uuid, display_name text, username text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.dd_actor();
  return query select p.id, p.display_name, p.username from public.profiles p order by p.display_name;
end $$;

create or replace function public.dd_num(_v text, _field text, _allow_zero boolean default false) returns numeric
language plpgsql immutable as $$
declare _n numeric;
begin
  if _v is null or btrim(_v) = '' then raise exception '%_required', _field; end if;
  begin _n := _v::numeric; exception when others then raise exception '%_invalid', _field; end;
  if _n <> round(_n, 3) then raise exception '%_precision', _field; end if;
  if _n < 0 or (not _allow_zero and _n = 0) then raise exception '%_positive', _field; end if;
  if _n >= 100000000000 then raise exception '%_too_large', _field; end if;
  return round(_n, 3);
end $$;

create or replace function public.dd_text(_v text, _max integer) returns text
language plpgsql immutable as $$
begin
  if _v is null or btrim(_v) = '' then return null; end if;
  if length(btrim(_v)) > _max then raise exception 'text_too_long'; end if;
  return btrim(_v);
end $$;

create or replace function public.dd_date(_v text, _field text default 'date') returns date
language plpgsql stable as $$
declare _d date;
begin
  if _v is null or btrim(_v) = '' then raise exception '%_required', _field; end if;
  begin _d := _v::date; exception when others then raise exception '%_invalid', _field; end;
  if _d > public.dd_today() then raise exception 'future_date'; end if;
  return _d;
end $$;

create or replace function public.dd_date_warnings(_d date, _supplier_created timestamptz) returns jsonb
language plpgsql stable as $$
declare _w jsonb := '[]'::jsonb; _sc date := (_supplier_created at time zone 'Africa/Tunis')::date;
begin
  if _d < public.dd_today() - 7 then _w := _w || jsonb_build_object('code','backdated_7','date',_d); end if;
  if _d < _sc then _w := _w || jsonb_build_object('code','before_supplier_created','supplier_created',_sc); end if;
  return _w;
end $$;

create or replace function public.dd_unacked(_w jsonb, _ack text[]) returns boolean
language sql immutable as $$
  select exists (select 1 from jsonb_array_elements(_w) x where not ((x->>'code') = any(coalesce(_ack, '{}'))))
$$;

create or replace function public.dd_notify(_recipient uuid, _category text, _kind text, _params jsonb, _entity_type text, _entity_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if _recipient is null then return; end if;
  insert into public.notifications (recipient_id, category, kind, params, entity_type, entity_id)
  values (_recipient, _category, _kind, coalesce(_params,'{}'::jsonb), _entity_type, _entity_id);
end $$;

create or replace function public.dd_notify_owner(_actor uuid, _category text, _kind text, _params jsonb, _entity_type text, _entity_id text)
returns void language plpgsql security definer set search_path = public as $$
declare _o uuid := public.dd_owner_id();
begin
  if _o is null or _o = _actor then return; end if;
  perform public.dd_notify(_o, _category, _kind, _params, _entity_type, _entity_id);
end $$;

create or replace function public.dd_can_correct(_actor uuid, _created_by uuid, _created_at timestamptz) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if public.has_role(_actor, 'owner') then return; end if;
  if _created_by <> _actor then raise exception 'not_your_record'; end if;
  if now() - _created_at > interval '48 hours' then raise exception 'correction_window_closed'; end if;
end $$;

create or replace function public.dd_balance(_sid uuid, _as_of date default null) returns numeric
language sql stable security definer set search_path = public as $$
  select
    coalesce((select sum(o.amount) from public.opening_balances o where o.supplier_id = _sid and (_as_of is null or o.effective_date <= _as_of)), 0)
  + coalesce((select sum(l.line_total) from public.purchase_lines l join public.purchases p on p.id = l.purchase_id
               where p.supplier_id = _sid and p.status = 'finalized' and l.status = 'active' and (_as_of is null or p.effective_date <= _as_of)), 0)
  - coalesce((select sum(y.amount) from public.payments y where y.supplier_id = _sid and (_as_of is null or y.effective_date <= _as_of)), 0)
  - coalesce((select sum(r.total_value) from public.supplier_returns r where r.supplier_id = _sid and (_as_of is null or r.effective_date <= _as_of)), 0)
$$;

create or replace function public.dd_purchase_total(_pid uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(line_total), 0) from public.purchase_lines where purchase_id = _pid and status = 'active'
$$;

create or replace function public.supplier_balance(_sid uuid) returns numeric
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.dd_actor();
  return public.dd_balance(_sid);
end $$;

create or replace function public.supplier_balances()
returns table (supplier_id uuid, name text, status text, balance numeric, needs_review boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.dd_actor();
  return query
    select s.id, s.name, s.status, public.dd_balance(s.id),
      exists (select 1 from public.payments y where y.supplier_id = s.id and y.needs_review)
      or exists (select 1 from public.supplier_returns r where r.supplier_id = s.id and r.needs_review)
    from public.suppliers s where s.status in ('active','disabled')
    order by public.dd_balance(s.id) desc, s.name;
end $$;

create or replace function public.supplier_ledger(_sid uuid)
returns table (entry_type text, entry_id uuid, effective_date date, entered_at timestamptz, reference text, detail text,
               status text, amount numeric, effect numeric, balance numeric, needs_review boolean, related_id uuid)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.dd_actor();
  return query
  with e as (
    select 'opening'::text t, 0 o, ob.id i, ob.effective_date d, ob.created_at a, null::text ref, ob.notes det, 'active'::text st,
           ob.amount::numeric amt, ob.amount::numeric eff, false nr, null::uuid rel
      from public.opening_balances ob where ob.supplier_id = _sid
    union all
    select 'purchase', 1, p.id, p.effective_date, p.created_at, p.invoice_ref, null, p.status,
           public.dd_purchase_total(p.id), case when p.status = 'finalized' then public.dd_purchase_total(p.id) else 0 end, false, null
      from public.purchases p where p.supplier_id = _sid
    union all
    select 'payment', 2, y.id, y.effective_date, y.created_at, y.reference, null, 'active', y.amount, -y.amount, y.needs_review, null
      from public.payments y where y.supplier_id = _sid
    union all
    select 'return', 3, r.id, r.effective_date, r.created_at, null, r.reason, 'active', r.total_value, -r.total_value, r.needs_review, r.item_id
      from public.supplier_returns r where r.supplier_id = _sid
    union all
    select 'allocation', 4, al.id, y.effective_date, al.created_at, pp.invoice_ref, null, 'active', al.amount, 0::numeric, false, al.purchase_id
      from public.payment_allocations al join public.payments y on y.id = al.payment_id join public.purchases pp on pp.id = al.purchase_id
      where y.supplier_id = _sid
  )
  select e.t, e.i, e.d, e.a, e.ref, e.det, e.st, e.amt, e.eff,
         sum(e.eff) over (order by e.d, e.o, e.a, e.i rows unbounded preceding), e.nr, e.rel
  from e order by e.d, e.o, e.a, e.i;
end $$;

create or replace function public.purchase_spending(_from date, _to date) returns numeric
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'not_allowed'; end if;
  return coalesce((select sum(l.line_total) from public.purchase_lines l join public.purchases p on p.id = l.purchase_id
    where p.status = 'finalized' and l.status = 'active' and p.effective_date between _from and _to), 0);
end $$;

create or replace function public.item_last_prices(_item_ids uuid[])
returns table (item_id uuid, unit_price numeric, effective_date date)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.dd_actor();
  return query
    select distinct on (l.item_id) l.item_id, l.unit_price, p.effective_date
    from public.purchase_lines l join public.purchases p on p.id = l.purchase_id
    where l.item_id = any(_item_ids) and p.status = 'finalized' and l.status = 'active'
    order by l.item_id, p.effective_date desc, p.created_at desc, l.line_no desc;
end $$;

create or replace function public.recent_frequent_items(_limit integer default 8)
returns table (item_id uuid, last_used timestamptz, uses_30d bigint)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.dd_actor();
  return query
    select l.item_id, max(l.created_at), count(*) filter (where l.created_at > now() - interval '30 days')
    from public.purchase_lines l join public.items i on i.id = l.item_id
    where l.status <> 'removed' and i.is_active
    group by l.item_id order by max(l.created_at) desc limit greatest(1, least(_limit, 50));
end $$;

create or replace function public.dd_item_has_history(_iid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.purchase_lines where item_id = _iid)
      or exists (select 1 from public.supplier_returns where item_id = _iid)
$$;

create or replace function public.item_history_flags(_item_ids uuid[])
returns table (item_id uuid, has_history boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.dd_actor();
  return query select x, public.dd_item_has_history(x) from unnest(_item_ids) x;
end $$;

create view public.purchase_list with (security_invoker = true) as
  select p.id, p.supplier_id, s.name as supplier_name, p.effective_date, p.entry_mode, p.invoice_ref, p.invoice_date,
         p.status, p.created_by, public.dd_display_name(p.created_by) as creator_name, p.created_at, p.correction_count,
         public.dd_purchase_total(p.id) as total,
         (select count(*) from public.purchase_lines l where l.purchase_id = p.id and l.status <> 'removed') as line_count,
         (select string_agg(i.name, ', ' order by l.line_no) from public.purchase_lines l join public.items i on i.id = l.item_id
           where l.purchase_id = p.id and l.status <> 'removed') as item_names,
         (select string_agg(l.item_id::text, ',') from public.purchase_lines l where l.purchase_id = p.id and l.status <> 'removed') as item_ids
  from public.purchases p join public.suppliers s on s.id = p.supplier_id;

create view public.payment_list with (security_invoker = true) as
  select y.id, y.supplier_id, s.name as supplier_name, y.amount, y.effective_date, y.reference, y.notes, y.needs_review, y.excess_amount,
         y.created_by, public.dd_display_name(y.created_by) as creator_name, y.created_at, y.correction_count,
         coalesce((select sum(a.amount) from public.payment_allocations a where a.payment_id = y.id), 0) as allocated
  from public.payments y join public.suppliers s on s.id = y.supplier_id;

create view public.return_list with (security_invoker = true) as
  select r.id, r.supplier_id, s.name as supplier_name, r.item_id, i.name as item_name, i.unit, r.quantity, r.total_value,
         r.effective_date, r.reason, r.needs_review, r.excess_amount, r.created_by, public.dd_display_name(r.created_by) as creator_name,
         r.created_at, r.correction_count
  from public.supplier_returns r join public.suppliers s on s.id = r.supplier_id join public.items i on i.id = r.item_id;

grant select on public.purchase_list, public.payment_list, public.return_list to authenticated;
grant select on public.purchase_list, public.payment_list, public.return_list to service_role;

create or replace function public.dd_supplier_matches(_name text, _phone text, _exclude uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'phone', s.phone, 'status', s.status,
           'match', case when s.name_norm = public.dd_norm(_name) then 'name' else 'phone' end) order by s.name), '[]'::jsonb)
  from public.suppliers s
  where s.status <> 'rejected' and (_exclude is null or s.id <> _exclude)
    and (s.name_norm = public.dd_norm(_name) or (public.dd_phone_key(_phone) <> '' and s.phone_key = public.dd_phone_key(_phone)))
$$;

create or replace function public.create_supplier(_p jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _actor uuid := public.dd_actor();
  _id uuid := (_p->>'id')::uuid;
  _name text := public.dd_text(_p->>'name', 120);
  _phone text := public.dd_text(_p->>'phone', 30);
  _ctx text := coalesce(_p->>'context', 'standalone');
  _m jsonb; _status text := 'active'; _w jsonb := '[]'::jsonb;
begin
  if _id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.suppliers where id = _id) then
    if (select created_by from public.suppliers where id = _id) <> _actor then raise exception 'id_conflict'; end if;
    return jsonb_build_object('status','saved','id',_id,'replayed',true,'supplier_status',(select status from public.suppliers where id = _id));
  end if;
  if _name is null then raise exception 'name_required'; end if;
  if _phone is null then raise exception 'phone_required'; end if;
  if length(regexp_replace(_phone, '\D', '', 'g')) not between 8 and 15 then raise exception 'phone_invalid'; end if;
  _m := public.dd_supplier_matches(_name, _phone, null);
  if jsonb_array_length(_m) > 0 then _w := _w || jsonb_build_object('code','duplicate_supplier','matches',_m); end if;
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  if jsonb_array_length(_m) > 0 and _ctx = 'purchase' and not public.has_role(_actor,'owner') then _status := 'pending'; end if;
  insert into public.suppliers (id, name, phone, address, notes, status, duplicate_matches, created_by)
  values (_id, _name, _phone, public.dd_text(_p->>'address', 300), public.dd_text(_p->>'notes', 1000), _status,
          case when jsonb_array_length(_m) > 0 then _m end, _actor);
  perform public.write_audit(_actor, 'catalogue', 'supplier_created', 'supplier', _id::text, 'Supplier created: ' || _name,
    null, jsonb_build_object('name',_name,'phone',_phone,'status',_status), null,
    case when jsonb_array_length(_m) > 0 then jsonb_build_object('possible_duplicates', _m) end);
  if _status = 'pending' then
    perform public.dd_notify_owner(_actor, 'duplicate_supplier', 'supplier_review_requested', jsonb_build_object('name',_name), 'supplier', _id::text);
  end if;
  return jsonb_build_object('status','saved','id',_id,'replayed',false,'supplier_status',_status);
end $$;

create or replace function public.update_supplier(_p jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _actor uuid := public.dd_actor();
  _s public.suppliers;
  _name text := public.dd_text(_p->>'name', 120);
  _phone text := public.dd_text(_p->>'phone', 30);
  _m jsonb; _w jsonb := '[]'::jsonb;
begin
  select * into _s from public.suppliers where id = (_p->>'id')::uuid for update;
  if not found then raise exception 'not_found'; end if;
  if not public.has_role(_actor,'owner') and _s.created_by <> _actor then raise exception 'not_your_record'; end if;
  if _name is null then raise exception 'name_required'; end if;
  if _phone is null then raise exception 'phone_required'; end if;
  if length(regexp_replace(_phone, '\D', '', 'g')) not between 8 and 15 then raise exception 'phone_invalid'; end if;
  if public.dd_norm(_name) <> _s.name_norm or public.dd_phone_key(_phone) <> _s.phone_key then
    _m := public.dd_supplier_matches(_name, _phone, _s.id);
    if jsonb_array_length(_m) > 0 then _w := _w || jsonb_build_object('code','duplicate_supplier','matches',_m); end if;
  end if;
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  update public.suppliers set name = _name, phone = _phone, address = public.dd_text(_p->>'address',300),
    notes = public.dd_text(_p->>'notes',1000), updated_at = now() where id = _s.id;
  perform public.write_audit(_actor, 'catalogue', 'supplier_updated', 'supplier', _s.id::text, 'Supplier updated: ' || _name,
    jsonb_build_object('name',_s.name,'phone',_s.phone,'address',_s.address,'notes',_s.notes),
    jsonb_build_object('name',_name,'phone',_phone,'address',public.dd_text(_p->>'address',300),'notes',public.dd_text(_p->>'notes',1000)));
  return jsonb_build_object('status','saved','id',_s.id);
end $$;

create or replace function public.decide_supplier(_sid uuid, _approve boolean, _reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _s public.suppliers; _n integer;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  select * into _s from public.suppliers where id = _sid for update;
  if not found then raise exception 'not_found'; end if;
  if _s.status <> 'pending' then raise exception 'not_pending'; end if;
  if _approve then
    update public.suppliers set status = 'active', decided_by = _actor, decided_at = now(), decision_reason = public.dd_text(_reason,500), updated_at = now() where id = _sid;
    update public.purchases set status = 'finalized', updated_at = now() where supplier_id = _sid and status = 'pending';
  else
    update public.suppliers set status = 'rejected', decided_by = _actor, decided_at = now(), decision_reason = public.dd_text(_reason,500), updated_at = now() where id = _sid;
    update public.purchases set status = 'cancelled', cancelled_at = now(), cancelled_by = _actor, cancel_reason = 'supplier_rejected', updated_at = now()
      where supplier_id = _sid and status = 'pending';
  end if;
  get diagnostics _n = row_count;
  perform public.write_audit(_actor, 'approval', case when _approve then 'supplier_approved' else 'supplier_rejected' end, 'supplier', _sid::text,
    case when _approve then 'Supplier approved: ' else 'Supplier rejected: ' end || _s.name, null, null, public.dd_text(_reason,500),
    jsonb_build_object('affected_purchases', _n));
  perform public.dd_notify(_s.created_by, 'duplicate_supplier', case when _approve then 'supplier_approved' else 'supplier_rejected' end,
    jsonb_build_object('name', _s.name, 'purchases', _n, 'reason', public.dd_text(_reason,500)), 'supplier', _sid::text);
  return jsonb_build_object('status','saved','affected_purchases',_n);
end $$;

create or replace function public.set_supplier_status(_sid uuid, _active boolean, _pending_decision text default null, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _s public.suppliers; _pending integer; _bal numeric; _w jsonb := '[]'::jsonb;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  select * into _s from public.suppliers where id = _sid for update;
  if not found then raise exception 'not_found'; end if;
  if _active then
    if _s.status <> 'disabled' then raise exception 'not_disabled'; end if;
    update public.suppliers set status = 'active', disabled_at = null, disabled_by = null, updated_at = now() where id = _sid;
    perform public.write_audit(_actor, 'catalogue', 'supplier_reactivated', 'supplier', _sid::text, 'Supplier reactivated: ' || _s.name);
    return jsonb_build_object('status','saved');
  end if;
  if _s.status <> 'active' then raise exception 'not_active'; end if;
  select count(*) into _pending from public.purchases p where p.supplier_id = _sid
    and (p.status = 'pending' or (p.status = 'finalized' and exists (select 1 from public.purchase_lines l where l.purchase_id = p.id and l.status = 'pending')));
  if _pending > 0 and coalesce(_pending_decision,'') not in ('cancel','leave') then
    return jsonb_build_object('status','decision_required','pending_count',_pending);
  end if;
  _bal := public.dd_balance(_sid);
  if _bal <> 0 then _w := _w || jsonb_build_object('code','outstanding_balance','balance',_bal); end if;
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  if _pending > 0 and _pending_decision = 'cancel' then
    update public.purchase_lines l set status = 'cancelled', updated_at = now()
      from public.purchases p where p.id = l.purchase_id and p.supplier_id = _sid and l.status = 'pending';
    update public.purchases set status = 'cancelled', cancelled_at = now(), cancelled_by = _actor, cancel_reason = 'supplier_disabled', updated_at = now()
      where supplier_id = _sid and status = 'pending';
  end if;
  update public.suppliers set status = 'disabled', disabled_at = now(), disabled_by = _actor, updated_at = now() where id = _sid;
  perform public.write_audit(_actor, 'catalogue', 'supplier_disabled', 'supplier', _sid::text, 'Supplier disabled: ' || _s.name, null, null, null,
    jsonb_build_object('balance', _bal, 'pending_purchases', _pending, 'pending_decision', _pending_decision));
  return jsonb_build_object('status','saved');
end $$;

create or replace function public.set_opening_balance(_sid uuid, _amount text, _effective_date text, _notes text default null, _reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _s public.suppliers; _o public.opening_balances; _amt numeric; _d date;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  select * into _s from public.suppliers where id = _sid;
  if not found or _s.status not in ('active','disabled') then raise exception 'supplier_unavailable'; end if;
  _amt := public.dd_num(_amount, 'amount', true);
  _d := public.dd_date(_effective_date);
  select * into _o from public.opening_balances where supplier_id = _sid for update;
  if not found then
    insert into public.opening_balances (supplier_id, amount, effective_date, notes, created_by)
    values (_sid, _amt, _d, public.dd_text(_notes,1000), _actor) returning * into _o;
    perform public.write_audit(_actor, 'financial', 'opening_balance_created', 'supplier', _sid::text, 'Opening balance recorded for ' || _s.name,
      null, jsonb_build_object('amount',_amt,'effective_date',_d));
  else
    if _o.amount = _amt and _o.effective_date = _d and coalesce(_o.notes,'') = coalesce(public.dd_text(_notes,1000),'') then raise exception 'no_changes'; end if;
    insert into public.corrections (id, entity_type, entity_id, before_data, after_data, reason, corrected_by)
    values (gen_random_uuid(), 'opening_balance', _o.id, to_jsonb(_o) - 'updated_at',
            jsonb_build_object('amount',_amt,'effective_date',_d,'notes',public.dd_text(_notes,1000)), public.dd_text(_reason,500), _actor);
    update public.opening_balances set amount = _amt, effective_date = _d, notes = public.dd_text(_notes,1000), updated_at = now() where id = _o.id;
    perform public.write_audit(_actor, 'financial', 'opening_balance_corrected', 'supplier', _sid::text, 'Opening balance corrected for ' || _s.name,
      jsonb_build_object('amount',_o.amount,'effective_date',_o.effective_date), jsonb_build_object('amount',_amt,'effective_date',_d), public.dd_text(_reason,500));
  end if;
  return jsonb_build_object('status','saved');
end $$;

create or replace function public.record_balance_verification(_p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _id uuid := (_p->>'id')::uuid; _s public.suppliers; _d date; _rep numeric; _calc numeric; _txt text;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  if _id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.balance_verifications where id = _id) then return jsonb_build_object('status','saved','id',_id,'replayed',true); end if;
  select * into _s from public.suppliers where id = (_p->>'supplier_id')::uuid;
  if not found then raise exception 'supplier_required'; end if;
  _d := public.dd_date(_p->>'as_of_date');
  _txt := btrim(coalesce(_p->>'reported_balance',''));
  if _txt = '' then raise exception 'amount_required'; end if;
  begin _rep := _txt::numeric; exception when others then raise exception 'amount_invalid'; end;
  if _rep <> round(_rep,3) then raise exception 'amount_precision'; end if;
  _calc := public.dd_balance(_s.id, _d);
  insert into public.balance_verifications (id, supplier_id, as_of_date, reported_balance, calculated_balance, discrepancy, notes, created_by)
  values (_id, _s.id, _d, _rep, _calc, _rep - _calc, public.dd_text(_p->>'notes',1000), _actor);
  perform public.write_audit(_actor, 'financial', 'balance_verification', 'supplier', _s.id::text, 'Supplier-reported balance checked for ' || _s.name,
    null, jsonb_build_object('as_of',_d,'reported',_rep,'calculated',_calc,'discrepancy',_rep - _calc));
  return jsonb_build_object('status','saved','id',_id,'calculated',_calc,'discrepancy',_rep - _calc);
end $$;

create or replace function public.dd_item_matches(_name text, _exclude uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'unit', i.unit, 'is_active', i.is_active) order by i.name), '[]'::jsonb)
  from public.items i where i.name_norm = public.dd_norm(_name) and (_exclude is null or i.id <> _exclude)
$$;

create or replace function public.create_item(_p jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _id uuid := (_p->>'id')::uuid; _name text := public.dd_text(_p->>'name',120); _unit text := _p->>'unit';
        _m jsonb; _w jsonb := '[]'::jsonb;
begin
  if _id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.items where id = _id) then return jsonb_build_object('status','saved','id',_id,'replayed',true); end if;
  if _name is null then raise exception 'name_required'; end if;
  if _unit is null or _unit not in ('kg','g','l','ml','piece','box','pack','bottle','can','bag','crate','bunch','tray') then raise exception 'unit_invalid'; end if;
  _m := public.dd_item_matches(_name, null);
  if jsonb_array_length(_m) > 0 then _w := _w || jsonb_build_object('code','duplicate_item','matches',_m); end if;
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  insert into public.items (id, name, unit, created_by) values (_id, _name, _unit, _actor);
  perform public.write_audit(_actor, 'catalogue', 'item_created', 'item', _id::text, 'Item created: ' || _name, null,
    jsonb_build_object('name',_name,'unit',_unit), null, case when jsonb_array_length(_m) > 0 then jsonb_build_object('possible_duplicates',_m) end);
  if jsonb_array_length(_m) > 0 and not public.has_role(_actor,'owner') then
    perform public.dd_notify_owner(_actor, 'duplicate_item', 'item_possible_duplicate', jsonb_build_object('name',_name), 'item', _id::text);
  end if;
  return jsonb_build_object('status','saved','id',_id,'replayed',false);
end $$;

create or replace function public.dd_apply_item_change(_actor uuid, _iid uuid, _name text, _unit text, _active boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _i public.items; _owner boolean := public.has_role(_actor,'owner'); _hist boolean; _new_name text; _staff uuid;
begin
  select * into _i from public.items where id = _iid for update;
  if not found then raise exception 'not_found'; end if;
  _hist := public.dd_item_has_history(_iid);
  _new_name := coalesce(public.dd_text(_name,120), _i.name);
  if _unit is not null and _unit <> _i.unit then
    if _hist then raise exception 'unit_locked'; end if;
    if _unit not in ('kg','g','l','ml','piece','box','pack','bottle','can','bag','crate','bunch','tray') then raise exception 'unit_invalid'; end if;
  end if;
  if _new_name <> _i.name and _hist and not _owner then raise exception 'rename_needs_approval'; end if;
  if _active is not null and _active <> _i.is_active and not _owner then raise exception 'not_allowed'; end if;
  update public.items set name = _new_name, unit = coalesce(_unit, unit), is_active = coalesce(_active, is_active), updated_at = now() where id = _iid;
  if _new_name <> _i.name then
    perform public.write_audit(_actor, 'catalogue', 'item_renamed', 'item', _iid::text, 'Item renamed: ' || _i.name || ' -> ' || _new_name,
      jsonb_build_object('name',_i.name), jsonb_build_object('name',_new_name));
    if _hist then
      for _staff in select distinct l.created_by from public.purchase_lines l
        where l.item_id = _iid and l.created_at > now() - interval '7 days' and l.created_by <> _actor loop
        perform public.dd_notify(_staff, 'item_rename', 'item_renamed_by_owner', jsonb_build_object('old',_i.name,'new',_new_name), 'item', _iid::text);
      end loop;
    end if;
  end if;
  if _unit is not null and _unit <> _i.unit then
    perform public.write_audit(_actor, 'catalogue', 'item_unit_changed', 'item', _iid::text, 'Item unit changed: ' || _new_name,
      jsonb_build_object('unit',_i.unit), jsonb_build_object('unit',_unit));
  end if;
  if _active is not null and _active <> _i.is_active then
    perform public.write_audit(_actor, 'catalogue', case when _active then 'item_reactivated' else 'item_deactivated' end, 'item', _iid::text,
      case when _active then 'Item reactivated: ' else 'Item deactivated: ' end || _new_name,
      jsonb_build_object('is_active',_i.is_active), jsonb_build_object('is_active',_active));
  end if;
end $$;

create or replace function public.update_item(_p jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _iid uuid := (_p->>'id')::uuid; _i public.items; _m jsonb; _w jsonb := '[]'::jsonb;
begin
  select * into _i from public.items where id = _iid;
  if not found then raise exception 'not_found'; end if;
  if public.dd_text(_p->>'name',120) is null then raise exception 'name_required'; end if;
  if public.dd_norm(_p->>'name') <> _i.name_norm then
    _m := public.dd_item_matches(_p->>'name', _iid);
    if jsonb_array_length(_m) > 0 then _w := _w || jsonb_build_object('code','duplicate_item','matches',_m); end if;
  end if;
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  perform public.dd_apply_item_change(_actor, _iid, _p->>'name', _p->>'unit', case when _p ? 'is_active' then (_p->>'is_active')::boolean end);
  return jsonb_build_object('status','saved','id',_iid);
end $$;

create or replace function public.bulk_update_items(_changes jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _c jsonb; _w jsonb := '[]'::jsonb; _m jsonb; _n integer := 0;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  if jsonb_typeof(_changes) is distinct from 'array' or jsonb_array_length(_changes) = 0 then raise exception 'no_changes'; end if;
  for _c in select * from jsonb_array_elements(_changes) loop
    if _c ? 'name' then
      if public.dd_text(_c->>'name',120) is null then raise exception 'name_required'; end if;
      if public.dd_norm(_c->>'name') <> (select name_norm from public.items where id = (_c->>'id')::uuid) then
        _m := public.dd_item_matches(_c->>'name', (_c->>'id')::uuid);
        if jsonb_array_length(_m) > 0 then _w := _w || jsonb_build_object('code','duplicate_item','matches',_m,'for',_c->>'name'); end if;
      end if;
    end if;
  end loop;
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  for _c in select * from jsonb_array_elements(_changes) loop
    perform public.dd_apply_item_change(_actor, (_c->>'id')::uuid, _c->>'name', _c->>'unit', case when _c ? 'is_active' then (_c->>'is_active')::boolean end);
    _n := _n + 1;
  end loop;
  return jsonb_build_object('status','saved','updated',_n);
end $$;

create or replace function public.delete_unused_item(_iid uuid, _confirm_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _i public.items;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  select * into _i from public.items where id = _iid for update;
  if not found then raise exception 'not_found'; end if;
  if public.dd_item_has_history(_iid) then raise exception 'item_has_history'; end if;
  if coalesce(_confirm_name,'') <> _i.name then raise exception 'confirm_name_mismatch'; end if;
  delete from public.items where id = _iid;
  perform public.write_audit(_actor, 'catalogue', 'item_deleted', 'item', _iid::text, 'Unused item permanently deleted: ' || _i.name, to_jsonb(_i), null);
  return jsonb_build_object('status','saved');
end $$;

create or replace function public.dd_attach(_actor uuid, _entity_type text, _entity_id uuid, _files jsonb)
returns void language plpgsql security definer set search_path = public, storage as $$
declare _f jsonb; _path text;
begin
  if _files is null or jsonb_typeof(_files) <> 'array' then return; end if;
  for _f in select * from jsonb_array_elements(_files) loop
    _path := _f->>'path';
    if _path is null or split_part(_path, '/', 1) <> _actor::text then raise exception 'attachment_invalid'; end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'attachments' and o.name = _path) then raise exception 'attachment_missing'; end if;
    insert into public.attachments (entity_type, entity_id, storage_path, file_name, mime_type, size_bytes, uploaded_by)
    values (_entity_type, _entity_id, _path, left(coalesce(_f->>'file_name','file'),200), _f->>'mime_type', (_f->>'size_bytes')::integer, _actor);
  end loop;
end $$;

create or replace function public.dd_purchase_snapshot(_pid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'supplier_id', p.supplier_id, 'supplier_name', s.name, 'effective_date', p.effective_date, 'invoice_ref', p.invoice_ref,
    'invoice_date', p.invoice_date, 'notes', p.notes, 'status', p.status, 'entry_mode', p.entry_mode,
    'created_by', p.created_by, 'creator_name', (select display_name from public.profiles where id = p.created_by), 'created_at', p.created_at,
    'total', public.dd_purchase_total(p.id),
    'lines', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'item_id', l.item_id, 'item_name', i.name, 'unit', i.unit,
              'quantity', l.quantity, 'unit_price', l.unit_price, 'calculated_total', l.calculated_total, 'override_total', l.override_total,
              'override_reason', l.override_reason, 'line_total', l.line_total, 'stock_count', l.stock_count, 'status', l.status) order by l.line_no)
            from public.purchase_lines l join public.items i on i.id = l.item_id where l.purchase_id = p.id and l.status <> 'removed'), '[]'::jsonb),
    'attachments', coalesce((select jsonb_agg(a.id order by a.created_at) from public.attachments a
            where a.entity_type = 'purchase' and a.entity_id = p.id and a.superseded_at is null), '[]'::jsonb))
  from public.purchases p join public.suppliers s on s.id = p.supplier_id where p.id = _pid
$$;

create or replace function public.dd_validate_line(_l jsonb, _keep_item uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare _i public.items; _q numeric; _pr numeric; _st numeric; _calc numeric; _ov numeric; _reason text;
begin
  select * into _i from public.items where id = (_l->>'item_id')::uuid;
  if not found then raise exception 'item_required'; end if;
  if not _i.is_active and (_keep_item is null or _keep_item <> _i.id) then raise exception 'item_inactive'; end if;
  _q := public.dd_num(_l->>'quantity', 'quantity');
  if public.dd_unit_is_integer(_i.unit) and _q <> trunc(_q) then raise exception 'quantity_integer'; end if;
  _pr := public.dd_num(_l->>'unit_price', 'unit_price');
  _st := public.dd_num(_l->>'stock_count', 'stock_count', true);
  if public.dd_unit_is_integer(_i.unit) and _st <> trunc(_st) then raise exception 'stock_count_integer'; end if;
  _calc := round(_q * _pr, 3);
  if _l->>'override_total' is not null and btrim(_l->>'override_total') <> '' then
    _ov := public.dd_num(_l->>'override_total', 'override_total', true);
    if _ov = _calc then _ov := null;
    else
      _reason := public.dd_text(_l->>'override_reason', 500);
      if _reason is null then raise exception 'override_reason_required'; end if;
    end if;
  end if;
  return jsonb_build_object('id', coalesce((_l->>'id')::uuid, gen_random_uuid()), 'item_id', _i.id, 'quantity', _q, 'unit_price', _pr,
    'stock_count', _st, 'calculated_total', _calc, 'override_total', _ov, 'override_reason', case when _ov is null then null else _reason end,
    'line_total', coalesce(_ov, _calc));
end $$;

create or replace function public.dd_purchase_dup_checks(_sid uuid, _d date, _ref text, _norm jsonb, _exclude uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare _w jsonb := '[]'::jsonb; _total numeric; _pairs jsonb; _dups jsonb; _dl jsonb;
begin
  select coalesce(sum((x->>'line_total')::numeric),0),
         jsonb_agg(jsonb_build_array(x->>'item_id', (x->>'quantity')::numeric) order by x->>'item_id', (x->>'quantity')::numeric)
    into _total, _pairs from jsonb_array_elements(_norm) x;
  with c as (
    select p.id, p.invoice_ref, public.dd_purchase_total(p.id) total,
      (select jsonb_agg(jsonb_build_array(l.item_id::text, l.quantity) order by l.item_id::text, l.quantity)
         from public.purchase_lines l where l.purchase_id = p.id and l.status not in ('removed','cancelled')) pairs
    from public.purchases p where p.supplier_id = _sid and p.effective_date = _d and p.status <> 'cancelled' and (_exclude is null or p.id <> _exclude))
  select jsonb_agg(public.dd_purchase_snapshot(c.id)) into _dups from c
   where c.total = _total or c.pairs = _pairs
      or (public.dd_text(_ref,80) is not null and public.dd_norm(c.invoice_ref) = public.dd_norm(_ref));
  if _dups is not null then _w := _w || jsonb_build_object('code','duplicate_purchase','matches',_dups,'new_total',_total); end if;
  select jsonb_agg(jsonb_build_object('purchase_id', p.id, 'effective_date', p.effective_date, 'invoice_ref', p.invoice_ref,
           'item_name', i.name, 'unit', i.unit, 'quantity', l.quantity, 'unit_price', l.unit_price, 'line_total', l.line_total,
           'creator_name', (select display_name from public.profiles where id = p.created_by)))
    into _dl
    from public.purchase_lines l join public.purchases p on p.id = l.purchase_id join public.items i on i.id = l.item_id
   where p.supplier_id = _sid and p.effective_date = _d and p.status <> 'cancelled' and l.status not in ('removed','cancelled')
     and (_exclude is null or p.id <> _exclude)
     and exists (select 1 from jsonb_array_elements(_norm) x where (x->>'item_id')::uuid = l.item_id
                   and (x->>'quantity')::numeric = l.quantity and (x->>'unit_price')::numeric = l.unit_price);
  if _dl is not null then _w := _w || jsonb_build_object('code','duplicate_line','matches',_dl); end if;
  return _w;
end $$;

create or replace function public.create_purchase(_p jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _actor uuid := public.dd_actor();
  _id uuid := (_p->>'id')::uuid;
  _s public.suppliers; _d date; _mode text := coalesce(_p->>'mode','standard');
  _w jsonb; _norm jsonb := '[]'::jsonb; _l jsonb; _status text; _n integer := 0;
begin
  if _id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.purchases where id = _id) then
    if (select created_by from public.purchases where id = _id) <> _actor then raise exception 'id_conflict'; end if;
    return jsonb_build_object('status','saved','id',_id,'replayed',true);
  end if;
  select * into _s from public.suppliers where id = (_p->>'supplier_id')::uuid;
  if not found then raise exception 'supplier_required'; end if;
  if _s.status = 'active' then _status := 'finalized';
  elsif _s.status = 'pending' and _s.created_by = _actor then _status := 'pending';
  else raise exception 'supplier_unavailable'; end if;
  _d := public.dd_date(_p->>'effective_date');
  if _mode not in ('standard','quick') then raise exception 'mode_invalid'; end if;
  if jsonb_typeof(_p->'lines') is distinct from 'array' or jsonb_array_length(_p->'lines') = 0 then raise exception 'lines_required'; end if;
  if _mode = 'quick' then
    if jsonb_array_length(_p->'lines') <> 1 then raise exception 'quick_one_line'; end if;
    if coalesce((_p->>'price_confirmed')::boolean, false) is not true then raise exception 'price_confirmation_required'; end if;
  end if;
  if _p->>'invoice_date' is not null and btrim(_p->>'invoice_date') <> '' then perform public.dd_date(_p->>'invoice_date', 'invoice_date'); end if;
  for _l in select * from jsonb_array_elements(_p->'lines') loop
    _norm := _norm || jsonb_build_array(public.dd_validate_line(_l, null));
  end loop;
  _w := public.dd_date_warnings(_d, _s.created_at) || public.dd_purchase_dup_checks(_s.id, _d, _p->>'invoice_ref', _norm, null);
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;

  insert into public.purchases (id, supplier_id, effective_date, entry_mode, invoice_ref, invoice_date, notes, status, created_by)
  values (_id, _s.id, _d, _mode, public.dd_text(_p->>'invoice_ref',80), nullif(btrim(coalesce(_p->>'invoice_date','')),'')::date,
          public.dd_text(_p->>'notes',1000), _status, _actor);
  for _l in select * from jsonb_array_elements(_norm) loop
    _n := _n + 1;
    insert into public.purchase_lines (id, purchase_id, line_no, item_id, quantity, unit_price, calculated_total, override_total, override_reason,
      override_by, override_at, stock_count, status, created_by)
    values ((_l->>'id')::uuid, _id, _n, (_l->>'item_id')::uuid, (_l->>'quantity')::numeric, (_l->>'unit_price')::numeric,
      (_l->>'calculated_total')::numeric, (_l->>'override_total')::numeric, _l->>'override_reason',
      case when _l->>'override_total' is not null then _actor end, case when _l->>'override_total' is not null then now() end,
      (_l->>'stock_count')::numeric, 'active', _actor);
  end loop;
  perform public.dd_attach(_actor, 'purchase', _id, _p->'attachments');
  perform public.write_audit(_actor, 'financial', 'purchase_created', 'purchase', _id::text,
    'Purchase recorded: ' || _s.name || ' ' || public.dd_purchase_total(_id)::text || ' TND', null, public.dd_purchase_snapshot(_id), null,
    case when jsonb_array_length(_w) > 0 then jsonb_build_object('acknowledged_warnings', (select jsonb_agg(x->>'code') from jsonb_array_elements(_w) x)) end);
  return jsonb_build_object('status','saved','id',_id,'replayed',false,'purchase_status',_status);
end $$;

create or replace function public.correct_purchase(_correction_id uuid, _pid uuid, _p jsonb, _reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  _actor uuid := public.dd_actor();
  _pu public.purchases; _before jsonb; _after jsonb; _d date; _l jsonb; _v jsonb; _old public.purchase_lines; _n integer;
  _alloc numeric; _keep uuid[] := '{}';
begin
  if _correction_id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.corrections where id = _correction_id) then return jsonb_build_object('status','saved','id',_pid,'replayed',true); end if;
  select * into _pu from public.purchases where id = _pid for update;
  if not found then raise exception 'not_found'; end if;
  perform public.dd_can_correct(_actor, _pu.created_by, _pu.created_at);
  if _pu.status = 'cancelled' then raise exception 'purchase_cancelled'; end if;
  _before := public.dd_purchase_snapshot(_pid);
  _d := public.dd_date(_p->>'effective_date');
  if _p->>'invoice_date' is not null and btrim(_p->>'invoice_date') <> '' then perform public.dd_date(_p->>'invoice_date', 'invoice_date'); end if;
  if jsonb_typeof(_p->'lines') is distinct from 'array' or jsonb_array_length(_p->'lines') = 0 then raise exception 'lines_required'; end if;

  update public.purchases set effective_date = _d, invoice_ref = public.dd_text(_p->>'invoice_ref',80),
    invoice_date = nullif(btrim(coalesce(_p->>'invoice_date','')),'')::date, notes = public.dd_text(_p->>'notes',1000), updated_at = now()
  where id = _pid;

  select coalesce(max(line_no),0) into _n from public.purchase_lines where purchase_id = _pid;
  for _l in select * from jsonb_array_elements(_p->'lines') loop
    select * into _old from public.purchase_lines where id = (_l->>'id')::uuid and purchase_id = _pid and status = 'active';
    if found then
      _v := public.dd_validate_line(_l, _old.item_id);
      update public.purchase_lines set item_id = (_v->>'item_id')::uuid, quantity = (_v->>'quantity')::numeric, unit_price = (_v->>'unit_price')::numeric,
        calculated_total = (_v->>'calculated_total')::numeric, override_total = (_v->>'override_total')::numeric, override_reason = _v->>'override_reason',
        override_by = case when (_v->>'override_total') is null then null
                           when _old.override_total is not distinct from (_v->>'override_total')::numeric and _old.override_reason is not distinct from _v->>'override_reason' then _old.override_by
                           else _actor end,
        override_at = case when (_v->>'override_total') is null then null
                           when _old.override_total is not distinct from (_v->>'override_total')::numeric and _old.override_reason is not distinct from _v->>'override_reason' then _old.override_at
                           else now() end,
        stock_count = (_v->>'stock_count')::numeric, updated_at = now()
      where id = _old.id;
      _keep := _keep || _old.id;
    else
      if exists (select 1 from public.purchase_lines where id = (_l->>'id')::uuid) then raise exception 'line_conflict'; end if;
      _v := public.dd_validate_line(_l, null);
      _n := _n + 1;
      insert into public.purchase_lines (id, purchase_id, line_no, item_id, quantity, unit_price, calculated_total, override_total, override_reason,
        override_by, override_at, stock_count, status, created_by)
      values ((_v->>'id')::uuid, _pid, _n, (_v->>'item_id')::uuid, (_v->>'quantity')::numeric, (_v->>'unit_price')::numeric,
        (_v->>'calculated_total')::numeric, (_v->>'override_total')::numeric, _v->>'override_reason',
        case when _v->>'override_total' is not null then _actor end, case when _v->>'override_total' is not null then now() end,
        (_v->>'stock_count')::numeric, 'active', _actor);
      _keep := _keep || (_v->>'id')::uuid;
    end if;
  end loop;
  update public.purchase_lines set status = 'removed', updated_at = now() where purchase_id = _pid and status = 'active' and not (id = any(_keep));

  if _p ? 'attachments_remove' then
    update public.attachments set superseded_at = now(), superseded_by = _actor
    where entity_type = 'purchase' and entity_id = _pid and superseded_at is null
      and id in (select (x #>> '{}')::uuid from jsonb_array_elements(_p->'attachments_remove') x);
  end if;
  perform public.dd_attach(_actor, 'purchase', _pid, _p->'attachments_add');

  select coalesce(sum(amount),0) into _alloc from public.payment_allocations where purchase_id = _pid;
  if _alloc > public.dd_purchase_total(_pid) then raise exception 'allocation_exceeds_total'; end if;

  _after := public.dd_purchase_snapshot(_pid);
  if (_before - 'created_at') = (_after - 'created_at') then raise exception 'no_changes'; end if;
  update public.purchases set correction_count = correction_count + 1 where id = _pid;
  insert into public.corrections (id, entity_type, entity_id, before_data, after_data, reason, corrected_by)
  values (_correction_id, 'purchase', _pid, _before, _after, public.dd_text(_reason,500), _actor);
  perform public.write_audit(_actor, 'financial', 'purchase_corrected', 'purchase', _pid::text, 'Purchase corrected', _before, _after, public.dd_text(_reason,500));
  perform public.dd_notify_owner(_actor, 'purchase_correction', 'purchase_corrected',
    jsonb_build_object('supplier', _before->>'supplier_name', 'before_total', _before->'total', 'after_total', _after->'total'), 'purchase', _pid::text);
  return jsonb_build_object('status','saved','id',_pid,'replayed',false);
end $$;

create or replace function public.request_purchase_cancellation(_request_id uuid, _pid uuid, _reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _pu public.purchases;
begin
  if _request_id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.cancellation_requests where id = _request_id) then return jsonb_build_object('status','saved','replayed',true); end if;
  select * into _pu from public.purchases where id = _pid;
  if not found then raise exception 'not_found'; end if;
  if _pu.created_by <> _actor and not public.has_role(_actor,'owner') then raise exception 'not_your_record'; end if;
  if _pu.status = 'cancelled' then raise exception 'purchase_cancelled'; end if;
  if public.dd_text(_reason,500) is null then raise exception 'reason_required'; end if;
  if exists (select 1 from public.cancellation_requests where purchase_id = _pid and status = 'pending') then raise exception 'request_already_pending'; end if;
  insert into public.cancellation_requests (id, purchase_id, requested_by, reason) values (_request_id, _pid, _actor, public.dd_text(_reason,500));
  perform public.write_audit(_actor, 'approval', 'cancellation_requested', 'purchase', _pid::text, 'Purchase cancellation requested', null, null, public.dd_text(_reason,500));
  perform public.dd_notify_owner(_actor, 'cancellation', 'cancellation_requested', jsonb_build_object('reason', public.dd_text(_reason,500)), 'purchase', _pid::text);
  return jsonb_build_object('status','saved','replayed',false);
end $$;

create or replace function public.dd_cancel_purchase(_actor uuid, _pid uuid, _reason text) returns void
language plpgsql security definer set search_path = public as $$
declare _before jsonb;
begin
  if exists (select 1 from public.payment_allocations where purchase_id = _pid) then raise exception 'has_allocations'; end if;
  _before := public.dd_purchase_snapshot(_pid);
  update public.purchases set status = 'cancelled', cancelled_at = now(), cancelled_by = _actor, cancel_reason = _reason, updated_at = now() where id = _pid;
  perform public.write_audit(_actor, 'financial', 'purchase_cancelled', 'purchase', _pid::text, 'Purchase cancelled (record kept)', _before,
    public.dd_purchase_snapshot(_pid), _reason);
end $$;

create or replace function public.decide_purchase_cancellation(_request_id uuid, _approve boolean, _reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _r public.cancellation_requests; _pu public.purchases;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  select * into _r from public.cancellation_requests where id = _request_id for update;
  if not found then raise exception 'not_found'; end if;
  if _r.status <> 'pending' then raise exception 'not_pending'; end if;
  select * into _pu from public.purchases where id = _r.purchase_id for update;
  if _approve then
    if _pu.status = 'cancelled' then raise exception 'purchase_cancelled'; end if;
    perform public.dd_cancel_purchase(_actor, _pu.id, _r.reason);
  end if;
  update public.cancellation_requests set status = case when _approve then 'approved' else 'rejected' end, decided_by = _actor, decided_at = now(),
    decision_reason = public.dd_text(_reason,500) where id = _request_id;
  perform public.write_audit(_actor, 'approval', case when _approve then 'cancellation_approved' else 'cancellation_rejected' end, 'purchase', _pu.id::text,
    case when _approve then 'Cancellation approved' else 'Cancellation rejected' end, null, null, public.dd_text(_reason,500));
  perform public.dd_notify(_r.requested_by, 'cancellation', case when _approve then 'cancellation_approved' else 'cancellation_rejected' end,
    jsonb_build_object('reason', public.dd_text(_reason,500)), 'purchase', _pu.id::text);
  return jsonb_build_object('status','saved');
end $$;

create or replace function public.owner_cancel_purchase(_request_id uuid, _pid uuid, _reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _pu public.purchases;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  if _request_id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.cancellation_requests where id = _request_id) then return jsonb_build_object('status','saved','replayed',true); end if;
  if public.dd_text(_reason,500) is null then raise exception 'reason_required'; end if;
  select * into _pu from public.purchases where id = _pid for update;
  if not found then raise exception 'not_found'; end if;
  if _pu.status = 'cancelled' then raise exception 'purchase_cancelled'; end if;
  perform public.dd_cancel_purchase(_actor, _pid, public.dd_text(_reason,500));
  update public.cancellation_requests set status = 'approved', decided_by = _actor, decided_at = now() where purchase_id = _pid and status = 'pending';
  insert into public.cancellation_requests (id, purchase_id, requested_by, reason, status, decided_by, decided_at)
  values (_request_id, _pid, _actor, public.dd_text(_reason,500), 'approved', _actor, now());
  return jsonb_build_object('status','saved','replayed',false);
end $$;

create or replace function public.dd_payment_snapshot(_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select (to_jsonb(y) - 'updated_at' - 'correction_count') || jsonb_build_object('supplier_name', s.name,
    'attachments', coalesce((select jsonb_agg(a.id order by a.created_at) from public.attachments a where a.entity_type = 'payment' and a.entity_id = y.id and a.superseded_at is null), '[]'::jsonb))
  from public.payments y join public.suppliers s on s.id = y.supplier_id where y.id = _id
$$;

create or replace function public.dd_payment_warnings(_s public.suppliers, _d date, _amt numeric, _ref text, _exclude uuid, _exclude_amount numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare _w jsonb; _latest date; _dups jsonb; _bal numeric;
begin
  _w := public.dd_date_warnings(_d, _s.created_at);
  select max(effective_date) into _latest from public.payments where supplier_id = _s.id and (_exclude is null or id <> _exclude);
  if _latest is not null and _d < _latest then _w := _w || jsonb_build_object('code','before_latest_payment','latest_date',_latest); end if;
  select jsonb_agg(jsonb_build_object('id', y.id, 'supplier_name', _s.name, 'effective_date', y.effective_date, 'amount', y.amount,
           'reference', y.reference, 'notes', y.notes, 'creator_name', (select display_name from public.profiles where id = y.created_by), 'created_at', y.created_at))
    into _dups from public.payments y
   where y.supplier_id = _s.id and y.effective_date = _d and y.amount = _amt and public.dd_norm(y.reference) = public.dd_norm(_ref)
     and (_exclude is null or y.id <> _exclude);
  if _dups is not null then _w := _w || jsonb_build_object('code','duplicate_payment','matches',_dups); end if;
  _bal := public.dd_balance(_s.id) + coalesce(_exclude_amount, 0);
  if _amt > greatest(_bal, 0) then
    _w := _w || jsonb_build_object('code','overpayment','balance',_bal,'excess', _amt - greatest(_bal,0));
  end if;
  return _w;
end $$;

create or replace function public.create_payment(_p jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _id uuid := (_p->>'id')::uuid; _s public.suppliers; _d date; _amt numeric; _w jsonb; _ov jsonb;
begin
  if _id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.payments where id = _id) then
    if (select created_by from public.payments where id = _id) <> _actor then raise exception 'id_conflict'; end if;
    return jsonb_build_object('status','saved','id',_id,'replayed',true);
  end if;
  select * into _s from public.suppliers where id = (_p->>'supplier_id')::uuid;
  if not found then raise exception 'supplier_required'; end if;
  if _s.status <> 'active' then raise exception 'supplier_unavailable'; end if;
  _amt := public.dd_num(_p->>'amount', 'amount');
  _d := public.dd_date(_p->>'effective_date');
  _w := public.dd_payment_warnings(_s, _d, _amt, _p->>'reference', null, 0);
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  select x into _ov from jsonb_array_elements(_w) x where x->>'code' = 'overpayment';
  insert into public.payments (id, supplier_id, amount, effective_date, reference, notes, needs_review, excess_amount, created_by)
  values (_id, _s.id, _amt, _d, public.dd_text(_p->>'reference',80), public.dd_text(_p->>'notes',1000), _ov is not null, (_ov->>'excess')::numeric, _actor);
  perform public.dd_attach(_actor, 'payment', _id, _p->'attachments');
  perform public.write_audit(_actor, 'financial', 'payment_created', 'payment', _id::text, 'Payment recorded: ' || _s.name || ' ' || _amt::text || ' TND',
    null, public.dd_payment_snapshot(_id), null,
    case when jsonb_array_length(_w) > 0 then jsonb_build_object('acknowledged_warnings', (select jsonb_agg(x->>'code') from jsonb_array_elements(_w) x)) end);
  if _ov is not null then
    perform public.dd_notify_owner(_actor, 'overpayment', 'overpayment_recorded', jsonb_build_object('supplier', _s.name, 'amount', _amt, 'excess', _ov->'excess'), 'payment', _id::text);
  end if;
  return jsonb_build_object('status','saved','id',_id,'replayed',false);
end $$;

create or replace function public.correct_payment(_correction_id uuid, _id uuid, _p jsonb, _reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _y public.payments; _s public.suppliers; _before jsonb; _after jsonb; _amt numeric; _d date; _bal numeric; _alloc numeric;
begin
  if _correction_id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.corrections where id = _correction_id) then return jsonb_build_object('status','saved','id',_id,'replayed',true); end if;
  select * into _y from public.payments where id = _id for update;
  if not found then raise exception 'not_found'; end if;
  perform public.dd_can_correct(_actor, _y.created_by, _y.created_at);
  select * into _s from public.suppliers where id = _y.supplier_id;
  _before := public.dd_payment_snapshot(_id);
  _amt := public.dd_num(_p->>'amount', 'amount');
  _d := public.dd_date(_p->>'effective_date');
  select coalesce(sum(amount),0) into _alloc from public.payment_allocations where payment_id = _id;
  if _alloc > _amt then raise exception 'allocation_exceeds_total'; end if;
  _bal := public.dd_balance(_s.id) + _y.amount;
  update public.payments set amount = _amt, effective_date = _d, reference = public.dd_text(_p->>'reference',80), notes = public.dd_text(_p->>'notes',1000),
    needs_review = _amt > greatest(_bal,0), excess_amount = case when _amt > greatest(_bal,0) then _amt - greatest(_bal,0) end, updated_at = now()
  where id = _id;
  if _p ? 'attachments_remove' then
    update public.attachments set superseded_at = now(), superseded_by = _actor
    where entity_type = 'payment' and entity_id = _id and superseded_at is null
      and id in (select (x #>> '{}')::uuid from jsonb_array_elements(_p->'attachments_remove') x);
  end if;
  perform public.dd_attach(_actor, 'payment', _id, _p->'attachments_add');
  _after := public.dd_payment_snapshot(_id);
  if (_before - 'needs_review' - 'excess_amount') = (_after - 'needs_review' - 'excess_amount') then raise exception 'no_changes'; end if;
  update public.payments set correction_count = correction_count + 1 where id = _id;
  insert into public.corrections (id, entity_type, entity_id, before_data, after_data, reason, corrected_by)
  values (_correction_id, 'payment', _id, _before, _after, public.dd_text(_reason,500), _actor);
  perform public.write_audit(_actor, 'financial', 'payment_corrected', 'payment', _id::text, 'Payment corrected', _before, _after, public.dd_text(_reason,500));
  perform public.dd_notify_owner(_actor, 'payment_correction', 'payment_corrected',
    jsonb_build_object('supplier', _s.name, 'before_amount', _y.amount, 'after_amount', _amt), 'payment', _id::text);
  return jsonb_build_object('status','saved','id',_id,'replayed',false);
end $$;

create or replace function public.set_payment_allocations(_payment_id uuid, _allocations jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _y public.payments; _a jsonb; _sum numeric := 0; _amt numeric; _pu public.purchases; _before jsonb; _after jsonb; _other numeric;
begin
  if not public.has_role(_actor,'owner') then raise exception 'not_allowed'; end if;
  select * into _y from public.payments where id = _payment_id for update;
  if not found then raise exception 'not_found'; end if;
  if jsonb_typeof(_allocations) is distinct from 'array' then raise exception 'allocations_invalid'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('purchase_id', purchase_id, 'amount', amount) order by purchase_id), '[]'::jsonb) into _before
    from public.payment_allocations where payment_id = _payment_id;
  delete from public.payment_allocations where payment_id = _payment_id;
  for _a in select * from jsonb_array_elements(_allocations) loop
    _amt := public.dd_num(_a->>'amount', 'amount');
    select * into _pu from public.purchases where id = (_a->>'purchase_id')::uuid for update;
    if not found or _pu.supplier_id <> _y.supplier_id or _pu.status <> 'finalized' then raise exception 'allocation_purchase_invalid'; end if;
    select coalesce(sum(amount),0) into _other from public.payment_allocations where purchase_id = _pu.id;
    if _other + _amt > public.dd_purchase_total(_pu.id) then raise exception 'allocation_exceeds_purchase'; end if;
    insert into public.payment_allocations (payment_id, purchase_id, amount, created_by) values (_payment_id, _pu.id, _amt, _actor);
    _sum := _sum + _amt;
  end loop;
  if _sum > _y.amount then raise exception 'allocation_exceeds_payment'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('purchase_id', purchase_id, 'amount', amount) order by purchase_id), '[]'::jsonb) into _after
    from public.payment_allocations where payment_id = _payment_id;
  if _before = _after then raise exception 'no_changes'; end if;
  perform public.write_audit(_actor, 'financial', 'payment_allocated', 'payment', _payment_id::text, 'Payment allocation changed (total paid unchanged)', _before, _after);
  return jsonb_build_object('status','saved','allocated',_sum);
end $$;

create or replace function public.dd_return_snapshot(_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select (to_jsonb(r) - 'updated_at' - 'correction_count') || jsonb_build_object('supplier_name', s.name, 'item_name', i.name, 'unit', i.unit)
  from public.supplier_returns r join public.suppliers s on s.id = r.supplier_id join public.items i on i.id = r.item_id where r.id = _id
$$;

create or replace function public.dd_return_warnings(_s public.suppliers, _iid uuid, _q numeric, _val numeric, _d date, _exclude uuid, _exclude_value numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare _w jsonb; _latest date; _last numeric; _implied numeric; _bal numeric;
begin
  _w := public.dd_date_warnings(_d, _s.created_at);
  select max(effective_date) into _latest from public.supplier_returns where supplier_id = _s.id and (_exclude is null or id <> _exclude);
  if _latest is not null and _d < _latest then _w := _w || jsonb_build_object('code','before_latest_return','latest_date',_latest); end if;
  select l.unit_price into _last from public.purchase_lines l join public.purchases p on p.id = l.purchase_id
   where l.item_id = _iid and p.status = 'finalized' and l.status = 'active' order by p.effective_date desc, p.created_at desc, l.line_no desc limit 1;
  _implied := round(_val / _q, 3);
  if _last is not null and _implied <> _last then _w := _w || jsonb_build_object('code','implied_price','implied',_implied,'last_price',_last); end if;
  _bal := public.dd_balance(_s.id) + coalesce(_exclude_value, 0);
  if _val > greatest(_bal, 0) then _w := _w || jsonb_build_object('code','excess_return','balance',_bal,'excess', _val - greatest(_bal,0)); end if;
  return _w;
end $$;

create or replace function public.dd_validate_return(_p jsonb, out o_item uuid, out o_q numeric, out o_val numeric, out o_d date, out o_reason text)
language plpgsql stable security definer set search_path = public as $$
declare _i public.items;
begin
  select * into _i from public.items where id = (_p->>'item_id')::uuid;
  if not found then raise exception 'item_required'; end if;
  o_item := _i.id;
  o_q := public.dd_num(_p->>'quantity', 'quantity');
  if public.dd_unit_is_integer(_i.unit) and o_q <> trunc(o_q) then raise exception 'quantity_integer'; end if;
  o_val := public.dd_num(_p->>'total_value', 'total_value');
  o_d := public.dd_date(_p->>'effective_date');
  o_reason := public.dd_text(_p->>'reason', 500);
  if o_reason is null then raise exception 'reason_required'; end if;
end $$;

create or replace function public.create_return(_p jsonb, _ack text[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _id uuid := (_p->>'id')::uuid; _s public.suppliers; _v record; _w jsonb; _ex jsonb;
begin
  if _id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.supplier_returns where id = _id) then
    if (select created_by from public.supplier_returns where id = _id) <> _actor then raise exception 'id_conflict'; end if;
    return jsonb_build_object('status','saved','id',_id,'replayed',true);
  end if;
  select * into _s from public.suppliers where id = (_p->>'supplier_id')::uuid;
  if not found then raise exception 'supplier_required'; end if;
  if _s.status <> 'active' then raise exception 'supplier_unavailable'; end if;
  select * into _v from public.dd_validate_return(_p);
  _w := public.dd_return_warnings(_s, _v.o_item, _v.o_q, _v.o_val, _v.o_d, null, 0);
  if public.dd_unacked(_w, _ack) then return jsonb_build_object('status','warnings','warnings',_w); end if;
  select x into _ex from jsonb_array_elements(_w) x where x->>'code' = 'excess_return';
  insert into public.supplier_returns (id, supplier_id, item_id, quantity, total_value, effective_date, reason, needs_review, excess_amount, created_by)
  values (_id, _s.id, _v.o_item, _v.o_q, _v.o_val, _v.o_d, _v.o_reason, _ex is not null, (_ex->>'excess')::numeric, _actor);
  perform public.write_audit(_actor, 'financial', 'return_created', 'return', _id::text, 'Return recorded: ' || _s.name || ' ' || _v.o_val::text || ' TND',
    null, public.dd_return_snapshot(_id), _v.o_reason,
    case when jsonb_array_length(_w) > 0 then jsonb_build_object('acknowledged_warnings', (select jsonb_agg(x->>'code') from jsonb_array_elements(_w) x)) end);
  if _ex is not null then
    perform public.dd_notify_owner(_actor, 'excess_return', 'excess_return_recorded', jsonb_build_object('supplier', _s.name, 'value', _v.o_val, 'excess', _ex->'excess'), 'return', _id::text);
  end if;
  return jsonb_build_object('status','saved','id',_id,'replayed',false);
end $$;

create or replace function public.correct_return(_correction_id uuid, _id uuid, _p jsonb, _reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare _actor uuid := public.dd_actor(); _r public.supplier_returns; _before jsonb; _after jsonb; _v record; _bal numeric;
begin
  if _correction_id is null then raise exception 'id_required'; end if;
  if exists (select 1 from public.corrections where id = _correction_id) then return jsonb_build_object('status','saved','id',_id,'replayed',true); end if;
  select * into _r from public.supplier_returns where id = _id for update;
  if not found then raise exception 'not_found'; end if;
  perform public.dd_can_correct(_actor, _r.created_by, _r.created_at);
  _before := public.dd_return_snapshot(_id);
  select * into _v from public.dd_validate_return(_p);
  _bal := public.dd_balance(_r.supplier_id) + _r.total_value;
  update public.supplier_returns set item_id = _v.o_item, quantity = _v.o_q, total_value = _v.o_val, effective_date = _v.o_d, reason = _v.o_reason,
    needs_review = _v.o_val > greatest(_bal,0), excess_amount = case when _v.o_val > greatest(_bal,0) then _v.o_val - greatest(_bal,0) end, updated_at = now()
  where id = _id;
  _after := public.dd_return_snapshot(_id);
  if (_before - 'needs_review' - 'excess_amount') = (_after - 'needs_review' - 'excess_amount') then raise exception 'no_changes'; end if;
  update public.supplier_returns set correction_count = correction_count + 1 where id = _id;
  insert into public.corrections (id, entity_type, entity_id, before_data, after_data, reason, corrected_by)
  values (_correction_id, 'return', _id, _before, _after, public.dd_text(_reason,500), _actor);
  perform public.write_audit(_actor, 'financial', 'return_corrected', 'return', _id::text, 'Return corrected', _before, _after, public.dd_text(_reason,500));
  perform public.dd_notify_owner(_actor, 'return_correction', 'return_corrected',
    jsonb_build_object('supplier', _before->>'supplier_name', 'before_value', _r.total_value, 'after_value', _v.o_val), 'return', _id::text);
  return jsonb_build_object('status','saved','id',_id,'replayed',false);
end $$;

revoke execute on function public.dd_actor(), public.dd_owner_id(), public.dd_balance(uuid, date), public.dd_purchase_total(uuid),
  public.dd_notify(uuid,text,text,jsonb,text,text), public.dd_notify_owner(uuid,text,text,jsonb,text,text), public.dd_can_correct(uuid,uuid,timestamptz),
  public.dd_supplier_matches(text,text,uuid), public.dd_item_matches(text,uuid), public.dd_item_has_history(uuid),
  public.dd_apply_item_change(uuid,uuid,text,text,boolean), public.dd_attach(uuid,text,uuid,jsonb), public.dd_purchase_snapshot(uuid),
  public.dd_validate_line(jsonb,uuid), public.dd_purchase_dup_checks(uuid,date,text,jsonb,uuid), public.dd_cancel_purchase(uuid,uuid,text),
  public.dd_payment_snapshot(uuid), public.dd_payment_warnings(public.suppliers,date,numeric,text,uuid,numeric),
  public.dd_return_snapshot(uuid), public.dd_return_warnings(public.suppliers,uuid,numeric,numeric,date,uuid,numeric), public.dd_validate_return(jsonb)
  from public, anon, authenticated;

revoke execute on function public.dd_display_name(uuid), public.user_directory(), public.supplier_balance(uuid), public.supplier_balances(),
  public.supplier_ledger(uuid), public.purchase_spending(date,date), public.item_last_prices(uuid[]), public.recent_frequent_items(integer),
  public.item_history_flags(uuid[]), public.create_supplier(jsonb,text[]), public.update_supplier(jsonb,text[]), public.decide_supplier(uuid,boolean,text),
  public.set_supplier_status(uuid,boolean,text,text[]), public.set_opening_balance(uuid,text,text,text,text), public.record_balance_verification(jsonb),
  public.create_item(jsonb,text[]), public.update_item(jsonb,text[]), public.bulk_update_items(jsonb,text[]), public.delete_unused_item(uuid,text),
  public.create_purchase(jsonb,text[]), public.correct_purchase(uuid,uuid,jsonb,text), public.request_purchase_cancellation(uuid,uuid,text),
  public.decide_purchase_cancellation(uuid,boolean,text), public.owner_cancel_purchase(uuid,uuid,text),
  public.create_payment(jsonb,text[]), public.correct_payment(uuid,uuid,jsonb,text), public.set_payment_allocations(uuid,jsonb),
  public.create_return(jsonb,text[]), public.correct_return(uuid,uuid,jsonb,text)
  from public, anon;
grant execute on function public.dd_display_name(uuid), public.user_directory(), public.supplier_balance(uuid), public.supplier_balances(),
  public.supplier_ledger(uuid), public.purchase_spending(date,date), public.item_last_prices(uuid[]), public.recent_frequent_items(integer),
  public.item_history_flags(uuid[]), public.create_supplier(jsonb,text[]), public.update_supplier(jsonb,text[]), public.decide_supplier(uuid,boolean,text),
  public.set_supplier_status(uuid,boolean,text,text[]), public.set_opening_balance(uuid,text,text,text,text), public.record_balance_verification(jsonb),
  public.create_item(jsonb,text[]), public.update_item(jsonb,text[]), public.bulk_update_items(jsonb,text[]), public.delete_unused_item(uuid,text),
  public.create_purchase(jsonb,text[]), public.correct_purchase(uuid,uuid,jsonb,text), public.request_purchase_cancellation(uuid,uuid,text),
  public.decide_purchase_cancellation(uuid,boolean,text), public.owner_cancel_purchase(uuid,uuid,text),
  public.create_payment(jsonb,text[]), public.correct_payment(uuid,uuid,jsonb,text), public.set_payment_allocations(uuid,jsonb),
  public.create_return(jsonb,text[]), public.correct_return(uuid,uuid,jsonb,text)
  to authenticated;

create policy "Active users upload own attachments" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and public.is_active_session() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Active users read attachments" on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and public.is_active_session());
