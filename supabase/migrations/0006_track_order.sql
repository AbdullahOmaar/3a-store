-- 0006: تتبّع الطلب من القاعدة — العيب اللي كان بيمنع أي عميل يتابع طلبه الحقيقي.
-- قبل كده صفحة /track كانت بتقرا من ذاكرة المتصفح بس (localStorage)، فطلب اتسجل
-- على السيرفر مستحيل يتلاقى، وكانت بترفض أي رقم أقل من ٣ خانات (وأرقام الطلبات بتبدأ من ١).
-- الدالة دي بترجع الطلب لصاحبه بس: رقم الطلب + الموبايل اللي اتعمل بيه.

create or replace function public.norm_phone(p text) returns text
language sql immutable as $$
  select case
    when left(d, 2) = '20' and length(d) = 12 then '0' || substr(d, 3)
    else d
  end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) s;
$$;

create or replace function public.track_order(p_number int, p_phone text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  v_items jsonb;
  v_history jsonb;
begin
  if p_number is null or coalesce(public.norm_phone(p_phone), '') = '' then
    raise exception 'اكتب رقم الطلب ورقم الموبايل';
  end if;

  select * into o from public.orders
   where order_number = p_number
     and public.norm_phone(phone) = public.norm_phone(p_phone)
   limit 1;
  if not found then
    raise exception 'البيانات دي مش متطابقة مع أي طلب — راجع رقم الطلب والموبايل';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'name', p.name_ar, 'size', v.size_label, 'color', v.color_name_ar,
           'qty', oi.qty, 'unit_price', oi.unit_price) order by oi.id), '[]'::jsonb)
    into v_items
    from public.order_items oi
    join public.product_variants v on v.id = oi.variant_id
    join public.products p on p.id = oi.product_id
   where oi.order_id = o.id;

  select coalesce(jsonb_agg(jsonb_build_object('to_status', h.to_status, 'at', h.created_at) order by h.created_at), '[]'::jsonb)
    into v_history
    from public.order_status_history h
   where h.order_id = o.id;

  return jsonb_build_object(
    'number', o.order_number,
    'status', o.status,
    'created_at', o.created_at,
    'subtotal', o.subtotal,
    'discount', o.discount,
    'shipping_fee', o.shipping_fee,
    'total', o.total,
    'address', o.address,
    'governorate', (select name_ar from public.governorates where id = o.governorate_id),
    'city', (select name_ar from public.cities where id = o.city_id),
    'items', v_items,
    'history', v_history
  );
end $$;

revoke all on function public.track_order(int, text) from public;
grant execute on function public.track_order(int, text) to anon, authenticated;
