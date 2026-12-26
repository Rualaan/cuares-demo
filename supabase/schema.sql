-- =====================================================================
--  CUARES · Base de datos para Supabase
--  Cómo usarlo: Supabase > SQL Editor > New query > pega todo > Run.
--  Se puede ejecutar más de una vez sin perder datos.
-- =====================================================================

-- ---------- Tablas de contenido ----------
create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb
);
insert into public.settings (id) values (1) on conflict do nothing;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  image_url text not null default '',
  kind text not null default 'novedad' check (kind in ('promocion','novedad','cumple')),
  starts_on date,
  ends_on date,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  image_url text not null default '',
  category text not null default '',
  price numeric(10,2) check (price >= 0),
  old_price numeric(10,2) check (old_price >= 0),
  in_stock boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  price numeric(10,2) check (price >= 0),
  minutes int check (minutes > 0),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.barbers (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  image_url text not null default '',
  available boolean not null default true,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  image_url text not null default '',
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- Cambia cada vez que el administrador edita algo: así la web se actualiza sola.
create table if not exists public.site_version (
  id int primary key default 1 check (id = 1),
  updated_at timestamptz not null default now()
);
insert into public.site_version (id) values (1) on conflict do nothing;

-- ---------- Tablas privadas ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  dni text not null unique check (dni ~ '^[0-9]{8}$'),
  phone text not null unique check (phone ~ '^9[0-9]{8}$'),
  birth_date date not null check (birth_date > '1900-01-01'),
  promos boolean not null default false,
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_sessions (
  token_hash text primary key,
  customer_id uuid not null references public.customers (id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists public.login_attempts (
  phone text not null,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_idx on public.login_attempts (phone, created_at);

-- ---------- Funciones auxiliares ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

-- Fecha de hoy en la barbería (si no estás en Perú, cambia la zona aquí y en config.js)
create or replace function public.today_local() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Lima')::date;
$$;

-- Los nacidos el 29 de febrero celebran el 28 en años no bisiestos
create or replace function public.is_birthday(birth date) returns boolean
language sql stable set search_path = '' as $$
  select to_char(birth, 'MMDD') = to_char(public.today_local(), 'MMDD')
      or (to_char(birth, 'MMDD') = '0229'
          and to_char(public.today_local(), 'MMDD') = '0228'
          and to_char(public.today_local() + 1, 'MMDD') = '0301');
$$;

create or replace function public.touch_site() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.site_version set updated_at = now() where id = 1;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['settings','posts','products','services','barbers','gallery'] loop
    execute format('drop trigger if exists touch_site on public.%I', t);
    execute format('create trigger touch_site after insert or update or delete on public.%I
                    for each statement execute function public.touch_site()', t);
  end loop;
end $$;

-- ---------- Cuentas de clientes (celular + DNI) ----------
-- El navegador nunca lee la tabla customers: solo puede llamar a estas funciones.
create or replace function public.new_customer_session(p_customer uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := gen_random_uuid()::text || gen_random_uuid()::text;
begin
  delete from public.customer_sessions where expires_at < now();
  insert into public.customer_sessions (token_hash, customer_id, expires_at)
  values (encode(sha256(v_token::bytea), 'hex'), p_customer, now() + interval '90 days');
  return v_token;
end $$;

create or replace function public.customer_register(
  p_dni text, p_phone text, p_birth date, p_consent boolean, p_promos boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_consent is not true then
    return jsonb_build_object('ok', false, 'error', 'Debes aceptar el uso de tus datos para crear la cuenta.');
  end if;
  if p_dni is null or p_dni !~ '^[0-9]{8}$' then
    return jsonb_build_object('ok', false, 'error', 'El DNI debe tener 8 números.');
  end if;
  if p_phone is null or p_phone !~ '^9[0-9]{8}$' then
    return jsonb_build_object('ok', false, 'error', 'El celular debe tener 9 números y empezar con 9.');
  end if;
  if p_birth is null or p_birth <= '1900-01-01' or p_birth > public.today_local() then
    return jsonb_build_object('ok', false, 'error', 'Revisa tu fecha de nacimiento.');
  end if;
  begin
    insert into public.customers (dni, phone, birth_date, promos)
    values (p_dni, p_phone, p_birth, coalesce(p_promos, false)) returning id into v_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'Ya hay una cuenta con esos datos. Prueba a iniciar sesión.');
  end;
  return jsonb_build_object('ok', true, 'token', public.new_customer_session(v_id));
end $$;

create or replace function public.customer_login(p_phone text, p_dni text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_phone is null or p_phone !~ '^9[0-9]{8}$' or p_dni is null then
    return jsonb_build_object('ok', false, 'error', 'El celular o el DNI no coinciden.');
  end if;
  -- Un intento a la vez por celular, para que el límite no se pueda esquivar en paralelo
  perform pg_advisory_xact_lock(hashtext(p_phone));
  delete from public.login_attempts where created_at < now() - interval '1 day';
  if (select count(*) from public.login_attempts
      where phone = p_phone and created_at > now() - interval '15 minutes') >= 5 then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera 15 minutos y vuelve a probar.');
  end if;
  select id into v_id from public.customers where phone = p_phone and dni = p_dni;
  if v_id is null then
    insert into public.login_attempts (phone) values (p_phone);
    return jsonb_build_object('ok', false, 'error', 'El celular o el DNI no coinciden.');
  end if;
  delete from public.login_attempts where phone = p_phone;
  return jsonb_build_object('ok', true, 'token', public.new_customer_session(v_id));
end $$;

create or replace function public.customer_me(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.customers; v_bday boolean;
begin
  select cu.* into c from public.customers cu
  join public.customer_sessions s on s.customer_id = cu.id
  where s.token_hash = encode(sha256(p_token::bytea), 'hex') and s.expires_at > now();
  if c.id is null then return null; end if;
  v_bday := public.is_birthday(c.birth_date);
  return jsonb_build_object(
    'phone_end', right(c.phone, 3),
    'birth_md', to_char(c.birth_date, 'MM-DD'),
    'promos', c.promos,
    'birthday', v_bday,
    'offers', case when v_bday then coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title,
             'description', p.description, 'image_url', p.image_url) order by p.sort, p.created_at desc)
      from public.posts p
      where p.kind = 'cumple' and p.active
        and (p.starts_on is null or p.starts_on <= public.today_local())
        and (p.ends_on is null or p.ends_on >= public.today_local())
    ), '[]'::jsonb) else '[]'::jsonb end);
end $$;

create or replace function public.customer_set_promos(p_token text, p_promos boolean) returns void
language sql security definer set search_path = '' as $$
  update public.customers set promos = coalesce(p_promos, false)
  where id = (select customer_id from public.customer_sessions
              where token_hash = encode(sha256(p_token::bytea), 'hex') and expires_at > now());
$$;

create or replace function public.customer_logout(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.customer_sessions where token_hash = encode(sha256(p_token::bytea), 'hex');
$$;

-- ---------- Permisos ----------
revoke execute on function public.is_admin(), public.today_local(), public.is_birthday(date),
  public.touch_site(), public.new_customer_session(uuid),
  public.customer_register(text, text, date, boolean, boolean), public.customer_login(text, text),
  public.customer_me(text), public.customer_set_promos(text, boolean), public.customer_logout(text)
from public, anon, authenticated;

grant execute on function public.today_local(),
  public.customer_register(text, text, date, boolean, boolean), public.customer_login(text, text),
  public.customer_me(text), public.customer_set_promos(text, boolean), public.customer_logout(text)
to anon, authenticated;
grant execute on function public.is_admin() to authenticated;

revoke all on public.settings, public.posts, public.products, public.services, public.barbers,
  public.gallery, public.site_version, public.admins, public.customers,
  public.customer_sessions, public.login_attempts from anon, authenticated;
grant select on public.settings, public.posts, public.products, public.services,
  public.barbers, public.gallery, public.site_version to anon, authenticated;
grant insert, update, delete on public.settings, public.posts, public.products,
  public.services, public.barbers, public.gallery to authenticated;
grant select, delete on public.customers to authenticated;

alter table public.settings enable row level security;
alter table public.posts enable row level security;
alter table public.products enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.gallery enable row level security;
alter table public.site_version enable row level security;
alter table public.admins enable row level security;
alter table public.customers enable row level security;
alter table public.customer_sessions enable row level security;
alter table public.login_attempts enable row level security;

do $$
declare t text;
begin
  -- El público solo ve lo activo
  foreach t in array array['products','services','barbers','gallery'] loop
    execute format('drop policy if exists "ver activos" on public.%I', t);
    execute format('create policy "ver activos" on public.%I for select to anon, authenticated using (active)', t);
  end loop;
  foreach t in array array['settings','site_version'] loop
    execute format('drop policy if exists "ver" on public.%I', t);
    execute format('create policy "ver" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
  -- Solo los administradores gestionan
  foreach t in array array['settings','posts','products','services','barbers','gallery','customers'] loop
    execute format('drop policy if exists "admin gestiona" on public.%I', t);
    execute format('create policy "admin gestiona" on public.%I for all to authenticated
                    using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- Las ofertas de cumpleaños no son públicas: solo llegan por customer_me()
drop policy if exists "ver activos" on public.posts;
create policy "ver activos" on public.posts for select to anon, authenticated using (
  active and kind <> 'cumple'
  and (starts_on is null or starts_on <= public.today_local())
  and (ends_on is null or ends_on >= public.today_local())
);

-- ---------- Imágenes ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/webp','image/png','image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "admin gestiona media" on storage.objects;
create policy "admin gestiona media" on storage.objects for all to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));

-- ---------- Actualización en vivo ----------
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'site_version') then
    alter publication supabase_realtime add table public.site_version;
  end if;
end $$;

-- =====================================================================
--  ÚLTIMO PASO: convertirte en administrador
--  1. Authentication > Users > Add user: tu correo y una contraseña fuerte.
--  2. Quita los guiones de abajo, pon tu correo y ejecuta solo esas líneas.
-- =====================================================================
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'TU-CORREO@ejemplo.com';
