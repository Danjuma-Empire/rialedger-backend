create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  phone text,
  platform_role text not null default 'USER' check (platform_role in ('USER', 'SUPER_ADMIN')),
  created_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  business_name text not null,
  industry_category text not null,
  currency_code text not null default 'NGN',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'OWNER' check (role in ('OWNER', 'MANAGER', 'STAFF')),
  is_active boolean not null default true,
  primary key (workspace_id, user_id)
);

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  sku text not null,
  name text not null,
  category text not null,
  unit_of_measure text not null default 'UNIT',
  attributes jsonb not null default '{}'::jsonb,
  selling_price bigint not null check (selling_price >= 0),
  stock_on_hand numeric(12,2) not null default 0 check (stock_on_hand >= 0),
  weighted_avg_cost bigint not null default 0 check (weighted_avg_cost >= 0),
  reorder_level numeric(12,2) not null default 2,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (workspace_id, sku)
);

create table public.procurement_batches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  batch_code text not null,
  purchase_date date not null,
  supplier_or_market text,
  logistics_cost bigint not null default 0 check (logistics_cost >= 0),
  allocation_mode text not null default 'EQUAL_UNIT' check (allocation_mode in ('EQUAL_UNIT', 'VALUE_WEIGHTED')),
  receipt_url text,
  notes text,
  created_at timestamptz not null default now(),
  unique (workspace_id, batch_code)
);

create table public.procurement_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.procurement_batches(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id),
  quantity numeric(12,2) not null check (quantity > 0),
  raw_unit_cost bigint not null check (raw_unit_cost >= 0),
  allocated_logistics_unit bigint not null check (allocated_logistics_unit >= 0),
  final_landed_unit_cost bigint not null check (final_landed_unit_cost >= 0)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  full_name text not null,
  phone text,
  handle_or_email text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.sales_orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  order_code text not null,
  customer_id uuid references public.customers(id),
  sale_date timestamptz not null default now(),
  sales_channel text not null default 'WHATSAPP',
  gross_total bigint not null check (gross_total >= 0),
  discount_total bigint not null default 0 check (discount_total >= 0),
  net_total bigint not null check (net_total >= 0),
  payment_status text not null check (payment_status in ('PAID', 'PARTIAL', 'UNPAID')),
  amount_paid bigint not null default 0 check (amount_paid >= 0),
  is_voided boolean not null default false,
  void_reason text,
  notes text,
  created_at timestamptz not null default now(),
  unique (workspace_id, order_code),
  check (net_total = gross_total - discount_total)
);

create table public.sales_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.sales_orders(id) on delete cascade,
  item_id uuid not null references public.catalog_items(id),
  quantity numeric(12,2) not null check (quantity > 0),
  unit_list_price bigint not null check (unit_list_price >= 0),
  unit_discount bigint not null default 0 check (unit_discount >= 0),
  unit_sold_price bigint not null check (unit_sold_price >= 0),
  unit_cogs_snapshot bigint not null check (unit_cogs_snapshot >= 0)
);

create table public.cashbook_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  entry_date date not null,
  entry_type text not null check (entry_type in ('CAPITAL_IN', 'OWNER_DRAWING', 'OPEX', 'OTHER_INCOME')),
  category text not null,
  amount bigint not null check (amount >= 0),
  payment_method text not null default 'BANK_TRANSFER',
  is_voided boolean not null default false,
  void_reason text,
  notes text,
  created_at timestamptz not null default now()
);

create index idx_workspace_members_user on public.workspace_members(user_id);
create index idx_catalog_workspace on public.catalog_items(workspace_id);
create index idx_procurement_workspace on public.procurement_batches(workspace_id);
create index idx_sales_workspace_date on public.sales_orders(workspace_id, sale_date);
create index idx_cashbook_workspace_date on public.cashbook_entries(workspace_id, entry_date);

create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace and user_id = auth.uid() and is_active = true
  );
$$;

create or replace function public.is_workspace_owner(target_workspace uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target_workspace and user_id = auth.uid() and role = 'OWNER' and is_active = true
  );
$$;

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.workspaces enable row level security;
alter table public.workspaces force row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_members force row level security;
alter table public.catalog_items enable row level security;
alter table public.catalog_items force row level security;
alter table public.procurement_batches enable row level security;
alter table public.procurement_batches force row level security;
alter table public.procurement_items enable row level security;
alter table public.procurement_items force row level security;
alter table public.customers enable row level security;
alter table public.customers force row level security;
alter table public.sales_orders enable row level security;
alter table public.sales_orders force row level security;
alter table public.sales_order_items enable row level security;
alter table public.sales_order_items force row level security;
alter table public.cashbook_entries enable row level security;
alter table public.cashbook_entries force row level security;

create policy profiles_self on public.profiles for select using (id = auth.uid());
create policy workspaces_member_read on public.workspaces for select using (public.is_workspace_member(id));
create policy workspaces_owner_write on public.workspaces for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy members_read on public.workspace_members for select using (public.is_workspace_member(workspace_id));
create policy members_owner_write on public.workspace_members for all using (public.is_workspace_owner(workspace_id)) with check (public.is_workspace_owner(workspace_id));

create policy catalog_member_access on public.catalog_items for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy procurement_member_access on public.procurement_batches for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy procurement_items_member_access on public.procurement_items for all using (exists (select 1 from public.procurement_batches b where b.id = batch_id and public.is_workspace_member(b.workspace_id))) with check (exists (select 1 from public.procurement_batches b where b.id = batch_id and public.is_workspace_member(b.workspace_id)));
create policy customers_member_access on public.customers for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy sales_member_access on public.sales_orders for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
create policy sales_items_member_access on public.sales_order_items for all using (exists (select 1 from public.sales_orders o where o.id = order_id and public.is_workspace_member(o.workspace_id))) with check (exists (select 1 from public.sales_orders o where o.id = order_id and public.is_workspace_member(o.workspace_id)));
create policy cashbook_member_access on public.cashbook_entries for all using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id));
