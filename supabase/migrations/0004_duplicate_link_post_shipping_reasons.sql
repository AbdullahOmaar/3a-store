-- مهاجرة 0004 — إصلاحا ST-D4 + ST-D5 (دفعة فجوات ٢)
-- ST-D4: إلغاء «طلب مكرر» لازم يتربط برقم الطلب الأصلي (orders.duplicate_of)
-- ST-D5: فشل التسليم والاسترجاع لازم لهم سبب من قايمة ما بعد الشحن (orders.delivery_reason_code)
-- (الدوال create-or-replace — نسخة محدثة من دوال 0001 بنفس المنطق + القاعدتين الجديدتين)

alter table public.orders
  add column if not exists duplicate_of bigint references public.orders (order_number);

alter table public.orders
  add column if not exists delivery_reason_code text check (delivery_reason_code in
    ('refused_at_door','damaged','wrong_size','wrong_item','other'));

create or replace function public.enforce_order_transition() returns trigger
language plpgsql as $$
declare allowed boolean;
begin
  if new.status = old.status then return new; end if;
  allowed :=
    (old.status='new'       and new.status in ('confirmed','cancelled')) or
    (old.status='confirmed' and new.status in ('preparing','cancelled')) or
    (old.status='preparing' and new.status in ('shipped','cancelled')) or
    (old.status='shipped'   and new.status in ('delivered','delivery_failed','returned')) or
    (old.status='delivery_failed' and new.status in ('shipped','returned','cancelled')
       and coalesce(old.delivery_attempts,0) < 2 or
     old.status='delivery_failed' and new.status in ('returned','cancelled')) or
    (old.status='delivered' and new.status = 'returned');
  if not allowed then
    raise exception 'مينفعش الطلب يتحرك من % إلى %', old.status, new.status;
  end if;
  -- بوابة التأكيد: مفيش تجهيز/شحن من غير تأكيد مع العميل
  if new.status in ('preparing','shipped') and not new.confirmed_with_customer then
    raise exception 'أكّد الطلب مع العميل الأول (تليفون/واتساب)';
  end if;
  -- الإلغاء بسبب مرمّز إلزامي؛ و«تاني» بنص حر 10 حروف على الأقل
  if new.status = 'cancelled' then
    if new.cancel_reason_code is null then raise exception 'اختار سبب الإلغاء الأول'; end if;
    if new.cancel_reason_code = 'other' and char_length(coalesce(new.cancel_reason_note,'')) < 10 then
      raise exception 'سبب الإلغاء «تاني» محتاج توضيح 10 حروف على الأقل';
    end if;
    if new.cancel_reason_code = 'no_answer' and new.contact_attempts < 3 then
      raise exception '«العميل مش بيرد» محتاجة 3 محاولات اتصال موثقة على الأقل';
    end if;
    -- ST-D4: «طلب مكرر» لازم يتربط برقم الطلب الأصلي
    if new.cancel_reason_code = 'duplicate' and new.duplicate_of is null then
      raise exception 'اكتب رقم الطلب الأصلي';
    end if;
  end if;
  -- ST-D5: فشل التسليم والاسترجاع لازم لهم سبب من قايمة ما بعد الشحن
  if new.status = 'delivery_failed' and new.delivery_reason_code is null then
    raise exception 'اختار سبب فشل التسليم الأول';
  end if;
  if new.status = 'returned' and new.delivery_reason_code is null then
    raise exception 'اختار سبب الاسترجاع الأول';
  end if;
  return new;
end $$;

create or replace function public.log_order_transition() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status <> old.status then
    insert into public.order_status_history (order_id, from_status, to_status, actor, reason_code, note, meta)
    values (new.id, old.status, new.status, auth.uid(),
      coalesce(new.cancel_reason_code, new.delivery_reason_code),
      new.cancel_reason_note,
      case when new.duplicate_of is not null
        then jsonb_build_object('duplicate_of', new.duplicate_of)
        else '{}'::jsonb end);
  end if;
  return new;
end $$;
