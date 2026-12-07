-- 0005: إشعار داخلي لكل طلب جديد (قرار المالك 2026-12-07)
-- الطلب بيتسجل في القاعدة، والإشعار بيروح لفريق المتجر على تليجرام — مش للعميل.
-- التصميم: تريجر بيكتب رسالة جاهزة في طابور (notification_outbox)، ومهمة مجدولة
-- بتبعت اللي في الطابور عبر pg_net. لو التوكن مش متظبط، الرسالة بتفضل في الطابور
-- (مفيش إشعار بيضيع)، ومفيش أي سر مكتوب في الكود.

create extension if not exists pg_net;

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  order_id uuid references public.orders (id) on delete cascade,
  message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts int not null default 0,
  last_error text
);

-- إعدادات الإشعار — صف واحد، مقروء بـservice_role بس (RLS مفعّل ومفيش أي سياسة)
create table if not exists public.notification_config (
  id boolean primary key default true check (id),
  telegram_token text,
  telegram_chat text
);
alter table public.notification_config enable row level security;
insert into public.notification_config (id) values (true) on conflict do nothing;

alter table public.notification_outbox enable row level security;

create or replace function public.order_notify_message(p_order public.orders)
returns text language sql stable as $$
  select format(
    E'طلب جديد #%s\n%s\nالإجمالي: %s ج.م (شحن %s) — دفع عند الاستلام\nالعميل: %s — %s\nالعنوان: %s — %s — %s',
    p_order.order_number,
    coalesce((select string_agg(format('• %s — %s / %s ×%s', p.name_ar, v.size_label, v.color_name_ar, oi.qty), E'\n')
              from public.order_items oi
              join public.product_variants v on v.id = oi.variant_id
              join public.products p on p.id = v.product_id
              where oi.order_id = p_order.id), ''),
    p_order.total, p_order.shipping_fee,
    p_order.full_name, p_order.phone,
    coalesce((select g.name_ar from public.governorates g where g.id = p_order.governorate_id), '—'),
    coalesce((select c.name_ar from public.cities c where c.id = p_order.city_id), '—'),
    p_order.address
  );
$$;

-- التريجر بيسجّل الطلب في الطابور من غير ما يبني الرسالة: التريجر بيشتغل قبل
-- سطور الطلب (order_items) ما تتكتب، فلو بنينا الرسالة هنا هتطلع من غير منتجات.
create or replace function public.enqueue_order_notification()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notification_outbox (kind, order_id)
  values ('order_new', new.id);
  return new;
end $$;

drop trigger if exists orders_enqueue_notification on public.orders;
create trigger orders_enqueue_notification
after insert on public.orders
for each row execute function public.enqueue_order_notification();

-- إرسال اللي في الطابور. بيرجع عدد اللي اتبعت. لو مفيش توكن/شات، مفيش إرسال.

-- الرسالة بتتبني وقت الإرسال، فالعمود لازم يقبل NULL
alter table public.notification_outbox alter column message drop not null;

create or replace function public.notify_pending()
returns int language plpgsql security definer set search_path = public as $$
declare
  cfg public.notification_config;
  r public.notification_outbox;
  sent int := 0;
begin
  select * into cfg from public.notification_config where id;
  if cfg.telegram_token is null or cfg.telegram_chat is null then
    return 0;
  end if;
  for r in
    select * from public.notification_outbox
    where sent_at is null and attempts < 5
    order by created_at
    limit 20
  loop
    -- الرسالة بتتبني وقت الإرسال (بعد ما سطور الطلب تكون اتكتبت)
    if r.message is null and r.order_id is not null then
      update public.notification_outbox
        set message = (select public.order_notify_message(o) from public.orders o where o.id = r.order_id)
        where id = r.id
        returning * into r;
    end if;
    perform net.http_post(
      url := 'https://api.telegram.org/bot' || cfg.telegram_token || '/sendMessage',
      body := jsonb_build_object('chat_id', cfg.telegram_chat, 'text', coalesce(r.message, 'طلب جديد')),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
    update public.notification_outbox
      set sent_at = now(), attempts = attempts + 1
      where id = r.id;
    sent := sent + 1;
  end loop;
  return sent;
end $$;

revoke all on function public.notify_pending() from anon, authenticated;
