create or replace function public.get_workspace_pnl(
  target_workspace uuid,
  period_start date,
  period_end date
)
returns table (
  gross_sales bigint,
  discounts bigint,
  net_revenue bigint,
  cogs bigint,
  gross_profit bigint,
  opex bigint,
  net_profit bigint,
  units_sold numeric,
  gross_margin_percent numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  with sales as (
    select
      coalesce(sum(gross_total) filter (where not is_voided), 0)::bigint as gross_sales,
      coalesce(sum(discount_total) filter (where not is_voided), 0)::bigint as discounts,
      coalesce(sum(net_total) filter (where not is_voided), 0)::bigint as net_revenue
    from public.sales_orders
    where workspace_id = target_workspace
      and sale_date::date between period_start and period_end
  ),
  sale_costs as (
    select
      coalesce(sum(i.quantity * i.unit_cogs_snapshot), 0)::bigint as cogs,
      coalesce(sum(i.quantity), 0)::numeric as units_sold
    from public.sales_order_items i
    join public.sales_orders o on o.id = i.order_id
    where o.workspace_id = target_workspace
      and o.sale_date::date between period_start and period_end
      and not o.is_voided
  ),
  expenses as (
    select coalesce(sum(amount), 0)::bigint as opex
    from public.cashbook_entries
    where workspace_id = target_workspace
      and entry_type = 'OPEX'
      and not is_voided
      and entry_date between period_start and period_end
  ),
  totals as (
    select
      sales.gross_sales,
      sales.discounts,
      sales.net_revenue,
      sale_costs.cogs,
      sale_costs.units_sold,
      expenses.opex,
      (sales.net_revenue - sale_costs.cogs)::bigint as gross_profit
    from sales, sale_costs, expenses
  )
  select
    gross_sales,
    discounts,
    net_revenue,
    cogs,
    gross_profit,
    opex,
    (gross_profit - opex)::bigint as net_profit,
    units_sold,
    case when net_revenue = 0 then 0 else round((gross_profit::numeric / net_revenue::numeric) * 100, 2) end as gross_margin_percent
  from totals;
$$;

create or replace function public.get_workspace_inventory_valuation(target_workspace uuid)
returns table (
  category text,
  units numeric,
  inventory_value bigint,
  average_selling_price bigint,
  estimated_margin_percent numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    category,
    coalesce(sum(stock_on_hand), 0)::numeric as units,
    coalesce(sum(stock_on_hand * weighted_avg_cost), 0)::bigint as inventory_value,
    coalesce(round(avg(selling_price)), 0)::bigint as average_selling_price,
    case
      when sum(stock_on_hand * selling_price) = 0 then 0
      else round((sum(stock_on_hand * (selling_price - weighted_avg_cost)) / sum(stock_on_hand * selling_price)) * 100, 2)
    end as estimated_margin_percent
  from public.catalog_items
  where workspace_id = target_workspace and is_active
  group by category
  order by inventory_value desc;
$$;
