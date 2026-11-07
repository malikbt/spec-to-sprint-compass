revoke all on public.suppliers, public.items, public.opening_balances, public.balance_verifications,
  public.purchases, public.purchase_lines, public.payments, public.payment_allocations, public.supplier_returns,
  public.corrections, public.cancellation_requests, public.notifications, public.attachments,
  public.purchase_list, public.payment_list, public.return_list from anon, authenticated;
grant select on public.suppliers, public.items, public.opening_balances, public.balance_verifications,
  public.purchases, public.purchase_lines, public.payments, public.payment_allocations, public.supplier_returns,
  public.corrections, public.cancellation_requests, public.notifications, public.attachments,
  public.purchase_list, public.payment_list, public.return_list to authenticated;