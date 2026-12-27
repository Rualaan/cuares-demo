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
  phone text not null unique check (phone ~ '^9[0-9]{8}$'),
  pin_hash text, -- huella del PIN, nunca el PIN
  birth_date date not null check (birth_date > '1900-01-01'),
  promos boolean not null default false,
  consent_at timestamptz not null default now(),
  policy_version text not null default '',
  last_login_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_sessions (
  token_hash text primary key,
  customer_id uuid not null references public.customers (id) on delete cascade,
  expires_at timestamptz not null
);

-- ---------- Funciones auxiliares ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  -- aal2 = además de la contraseña, puso el código de su aplicación (verificación en dos pasos)
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.admins a where a.user_id = auth.uid());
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

-- ---------- Cuentas de clientes ----------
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
  public.customer_me(text), public.customer_set_promos(text, boolean), public.customer_logout(text)
from public, anon, authenticated;

grant execute on function public.today_local(),
  public.customer_me(text), public.customer_set_promos(text, boolean), public.customer_logout(text)
to anon, authenticated;
grant execute on function public.is_admin() to authenticated;

revoke all on public.settings, public.posts, public.products, public.services, public.barbers,
  public.gallery, public.site_version, public.admins, public.customers,
  public.customer_sessions from anon, authenticated;
grant select on public.settings, public.posts, public.products, public.services,
  public.barbers, public.gallery, public.site_version to anon, authenticated;
grant insert, update, delete on public.settings, public.posts, public.products,
  public.services, public.barbers, public.gallery to authenticated;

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
--  COLABORADORES Y AUDITORÍA
--  admins         -> control total
--  collaborators  -> crean, editan y ocultan contenido (no eliminan)
-- =====================================================================
create table if not exists public.collaborators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  email text not null,
  active boolean not null default true,
  password_changed_at timestamptz,
  updated_by uuid,
  created_at timestamptz not null default now()
);

-- Sin claves foráneas: el historial se conserva aunque se elimine al usuario.
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  day date not null default public.today_local(),
  actor_id uuid,
  actor text not null,
  actor_role text not null,
  action text not null,
  section text not null,
  row_id text,
  label text not null default '',
  changes jsonb not null default '{}'::jsonb
);
create index if not exists audit_log_day_idx on public.audit_log (day, id);

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.admins where user_id = auth.uid()) then 'admin'
    when exists (select 1 from public.collaborators where user_id = auth.uid() and active) then 'colaborador'
  end;
$$;

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  -- La función "staff" actúa con la clave del servidor e indica quién lo pidió en updated_by
  v_actor uuid := coalesce(auth.uid(), (r ->> 'updated_by')::uuid);
  v_hidden text[] := array['id', 'user_id', 'created_at', 'updated_by', 'created_by', 'barber_id', 'service_id'];
  v_label text;
  v_changes jsonb;
begin
  v_label := case tg_table_name
    when 'settings' then 'Configuración'
    when 'collaborators' then (r ->> 'name') || ' (' || (r ->> 'email') || ')'
    when 'customers' then 'Celular terminado en ' || right(r ->> 'phone', 3)
    when 'cuts' then (r ->> 'service') || ' · ' || (r ->> 'barber')
    else r ->> 'title' end;
  if tg_table_name = 'customers' then
    v_changes := '{}'; -- no se copian datos personales de quien pidió borrarse
  elsif tg_op = 'UPDATE' then
    if tg_table_name = 'settings' then o := o -> 'data'; n := n -> 'data'; end if;
    select jsonb_object_agg(k, jsonb_build_object('antes', o -> k, 'despues', n -> k)) into v_changes
    from (select jsonb_object_keys(o || n) k) x
    where (o -> k) is distinct from (n -> k) and k <> all (v_hidden);
    if v_changes is null then return null; end if; -- no cambió nada
  else
    v_changes := r - v_hidden;
  end if;
  insert into public.audit_log (actor_id, actor, actor_role, action, section, row_id, label, changes)
  values (
    v_actor,
    coalesce((select c.name || ' (' || c.email || ')' from public.collaborators c where c.user_id = v_actor),
             (select u.email from auth.users u where u.id = v_actor), 'Sistema'),
    case when exists (select 1 from public.admins where user_id = v_actor) then 'admin'
         when exists (select 1 from public.collaborators where user_id = v_actor) then 'colaborador'
         else 'sistema' end,
    case tg_op when 'INSERT' then 'crear' when 'UPDATE' then 'modificar' else 'eliminar' end,
    tg_table_name, coalesce(r ->> 'id', r ->> 'user_id'), coalesce(v_label, ''), v_changes);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['settings','posts','products','services','barbers','gallery','collaborators'] loop
    execute format('drop trigger if exists audit_row on public.%I', t);
    execute format('create trigger audit_row after insert or update or delete on public.%I
                    for each row execute function public.audit_row()', t);
  end loop;
end $$;
drop trigger if exists audit_row on public.customers;
create trigger audit_row after delete on public.customers for each row execute function public.audit_row();

revoke execute on function public.my_role(), public.audit_row() from public, anon, authenticated;
grant execute on function public.my_role() to authenticated;

-- Nadie puede escribir ni borrar la auditoría desde la web, tampoco el administrador
revoke all on public.collaborators, public.audit_log from anon, authenticated;
grant select on public.collaborators, public.audit_log to authenticated;
grant select, insert, update, delete on public.collaborators to service_role;
grant select on public.admins to service_role;
alter table public.collaborators enable row level security;
alter table public.audit_log enable row level security;
drop policy if exists "admin ve" on public.collaborators;
create policy "admin ve" on public.collaborators for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin ve" on public.audit_log;
create policy "admin ve" on public.audit_log for select to authenticated using ((select public.is_admin()));

do $$
declare t text; c text;
begin
  foreach t in array array['posts','products','services','barbers','gallery'] loop
    foreach c in array array['ve','crea','edita'] loop
      execute format('drop policy if exists "colaborador %s" on public.%I', c, t);
    end loop;
    execute format('create policy "colaborador ve" on public.%I for select to authenticated
                    using ((select public.my_role()) = ''colaborador'')', t);
    execute format('create policy "colaborador crea" on public.%I for insert to authenticated
                    with check ((select public.my_role()) = ''colaborador'')', t);
    execute format('create policy "colaborador edita" on public.%I for update to authenticated
                    using ((select public.my_role()) = ''colaborador'')
                    with check ((select public.my_role()) = ''colaborador'')', t);
  end loop;
end $$;

drop policy if exists "colaborador ve media" on storage.objects;
create policy "colaborador ve media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.my_role()) = 'colaborador');
drop policy if exists "colaborador sube media" on storage.objects;
create policy "colaborador sube media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.my_role()) = 'colaborador');

-- =====================================================================
--  ACCESO DE CLIENTES CON CELULAR Y PIN, LÍMITES Y LIMPIEZA DE DATOS
--  Solo se guarda una huella del PIN (bcrypt): nadie puede leerlo.
--  Entrar y registrarse pasan por la función "cliente", que limita los intentos.
-- =====================================================================
alter table public.customers drop column if exists dni;
alter table public.customers drop column if exists name;
alter table public.customers add column if not exists pin_hash text;
alter table public.customers add column if not exists active boolean not null default true; -- false = suspendida
alter table public.customers add column if not exists policy_version text not null default '';
alter table public.customers add column if not exists last_login_at timestamptz not null default now();
drop function if exists public.customer_register(text, text, date, boolean, boolean);
drop function if exists public.customer_login(text, text);
drop function if exists public.customer_enter(text);
drop function if exists public.customer_create(text, text, date, boolean, boolean, text);
drop table if exists public.login_attempts;
drop table if exists public.verified_phones;

-- La IP no se guarda en claro: "key" lleva una huella cifrada
create table if not exists public.rate_hits (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_idx on public.rate_hits (key, at);

-- Anota un uso y responde si aún está dentro del límite
create or replace function public.take_hit(p_key text, p_max int, p_minutes int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_key)); -- para que no se pueda esquivar en paralelo
  if (select count(*) from public.rate_hits
      where key = p_key and at > now() - make_interval(mins => p_minutes)) >= p_max then
    return false;
  end if;
  insert into public.rate_hits (key) values (p_key);
  return true;
end $$;

-- Devuelve el problema del PIN, o null si sirve
create or replace function public.pin_problem(p_pin text, p_birth date) returns text
language sql stable set search_path = '' as $$
  select case
    when p_pin is null or p_pin !~ '^[0-9]{6}$' then 'El PIN debe tener 6 números.'
    when p_pin ~ '^(.)\1{5}$' or strpos('01234567890', p_pin) > 0 or strpos('09876543210', p_pin) > 0
      then 'Ese PIN es muy fácil de adivinar. Elige otro.'
    when p_pin in (to_char(p_birth, 'DDMMYY'), to_char(p_birth, 'YYMMDD'), to_char(p_birth, 'MMDDYY'))
      then 'No uses tu fecha de nacimiento como PIN.'
  end;
$$;

create or replace function public.customer_create(
  p_phone text, p_pin text, p_birth date, p_consent boolean, p_promos boolean, p_policy text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_bad text;
begin
  if p_consent is not true then
    return jsonb_build_object('ok', false, 'error', 'Debes aceptar la política de privacidad para crear la cuenta.');
  end if;
  if p_birth is null or p_birth <= '1900-01-01' or p_birth > public.today_local() then
    return jsonb_build_object('ok', false, 'error', 'Revisa tu fecha de nacimiento.');
  end if;
  if p_birth > (public.today_local() - interval '18 years')::date then
    return jsonb_build_object('ok', false, 'error', 'Las cuentas son solo para mayores de 18 años.');
  end if;
  v_bad := public.pin_problem(p_pin, p_birth);
  if v_bad is not null then return jsonb_build_object('ok', false, 'error', v_bad); end if;
  begin
    insert into public.customers (phone, pin_hash, birth_date, promos, policy_version)
    values (p_phone, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)), p_birth,
            coalesce(p_promos, false), left(coalesce(p_policy, ''), 20)) returning id into v_id;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'Ese celular ya tiene una cuenta. Entra con tu PIN o pulsa «Olvidé mi PIN».');
  end;
  return jsonb_build_object('ok', true, 'token', public.new_customer_session(v_id));
end $$;

create or replace function public.customer_login(p_phone text, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.customers; v_hash text;
begin
  select * into c from public.customers where phone = p_phone;
  -- Si no hay cuenta se calcula igual, para que el tiempo de respuesta no lo delate
  v_hash := extensions.crypt(p_pin, coalesce(c.pin_hash, extensions.gen_salt('bf', 10)));
  if c.pin_hash is null or v_hash <> c.pin_hash then
    return jsonb_build_object('ok', false, 'error', 'El celular o el PIN no son correctos.');
  end if;
  if not c.active then
    return jsonb_build_object('ok', false, 'error', 'Tu cuenta está suspendida. Escríbenos por WhatsApp.');
  end if;
  update public.customers set last_login_at = now() where id = c.id;
  delete from public.rate_hits where key in ('login-phone:' || p_phone, 'login-phone-day:' || p_phone);
  return jsonb_build_object('ok', true, 'token', public.new_customer_session(c.id));
end $$;

-- El cliente cambia su PIN desde «Mi cuenta»; se cierran sus sesiones en otros equipos
create or replace function public.customer_change_pin(p_token text, p_old text, p_new text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.customers; v_token text := encode(sha256(p_token::bytea), 'hex'); v_bad text;
begin
  select cu.* into c from public.customers cu
  join public.customer_sessions s on s.customer_id = cu.id
  where s.token_hash = v_token and s.expires_at > now();
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'Tu sesión terminó. Entra otra vez.'); end if;
  v_bad := public.pin_problem(p_new, c.birth_date);
  if v_bad is not null then return jsonb_build_object('ok', false, 'error', v_bad); end if;
  if not public.take_hit('change-pin:' || c.id, 5, 15) then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera 15 minutos y vuelve a probar.');
  end if;
  if c.pin_hash is null or extensions.crypt(coalesce(p_old, ''), c.pin_hash) <> c.pin_hash then
    return jsonb_build_object('ok', false, 'error', 'Tu PIN actual no es correcto.');
  end if;
  update public.customers set pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = c.id;
  delete from public.customer_sessions where customer_id = c.id and token_hash <> v_token;
  return jsonb_build_object('ok', true);
end $$;

-- PIN olvidado: el administrador genera uno nuevo y lo envía al celular de la cuenta
create or replace function public.customer_reset_pin(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.customers; v_pin text;
begin
  if not public.is_admin() then raise exception 'Sin permiso' using errcode = '42501'; end if;
  select * into c from public.customers where id = p_id;
  if c.id is null then raise exception 'La cuenta no existe'; end if;
  loop
    v_pin := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
    exit when public.pin_problem(v_pin, c.birth_date) is null;
  end loop;
  update public.customers set pin_hash = extensions.crypt(v_pin, extensions.gen_salt('bf', 10)) where id = c.id;
  delete from public.customer_sessions where customer_id = c.id;
  delete from public.rate_hits where key in ('login-phone:' || c.phone, 'login-phone-day:' || c.phone, 'change-pin:' || c.id);
  insert into public.audit_log (actor_id, actor, actor_role, action, section, row_id, label)
  values (auth.uid(), coalesce((select email from auth.users where id = auth.uid()), ''), 'admin', 'modificar', 'customers',
          c.id::text, 'PIN del celular terminado en ' || right(c.phone, 3));
  return v_pin;
end $$;

-- El administrador corrige los datos de una cuenta o la suspende.
-- Las promociones solo se pueden quitar: aceptarlas le corresponde al cliente.
create or replace function public.customer_update(p_id uuid, p_phone text, p_birth date, p_promos boolean, p_active boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.customers; n public.customers; v_changes jsonb := '{}';
begin
  if not public.is_admin() then raise exception 'Sin permiso' using errcode = '42501'; end if;
  select * into c from public.customers where id = p_id for update;
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'Esa cuenta ya no existe.'); end if;
  if p_phone is null or p_phone !~ '^9[0-9]{8}$' then
    return jsonb_build_object('ok', false, 'error', 'El celular debe tener 9 números y empezar con 9.');
  end if;
  if p_birth is null or p_birth <= '1900-01-01' or p_birth > (public.today_local() - interval '18 years')::date then
    return jsonb_build_object('ok', false, 'error', 'Revisa la fecha de nacimiento: las cuentas son solo para mayores de 18 años.');
  end if;
  begin
    update public.customers set phone = p_phone, birth_date = p_birth,
      promos = promos and coalesce(p_promos, false), active = coalesce(p_active, active)
    where id = c.id returning * into n;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'Ya hay otra cuenta con ese celular.');
  end;
  if n.phone <> c.phone or not n.active then
    delete from public.customer_sessions where customer_id = c.id;
  end if;
  -- La auditoría no copia el celular completo ni la fecha de nacimiento
  if n.phone <> c.phone then v_changes := v_changes || jsonb_build_object('phone', jsonb_build_object('antes', 'terminado en ' || right(c.phone, 3), 'despues', 'terminado en ' || right(n.phone, 3))); end if;
  if n.birth_date <> c.birth_date then v_changes := v_changes || '{"birth_date": {"antes": "dato anterior", "despues": "dato corregido"}}'; end if;
  if n.promos <> c.promos then v_changes := v_changes || jsonb_build_object('promos', jsonb_build_object('antes', c.promos, 'despues', n.promos)); end if;
  if n.active <> c.active then v_changes := v_changes || jsonb_build_object('active', jsonb_build_object('antes', c.active, 'despues', n.active)); end if;
  if v_changes <> '{}' then
    insert into public.audit_log (actor_id, actor, actor_role, action, section, row_id, label, changes)
    values (auth.uid(), coalesce((select email from auth.users where id = auth.uid()), ''), 'admin', 'modificar', 'customers',
            c.id::text, 'Celular terminado en ' || right(n.phone, 3), v_changes);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- El panel lee los clientes por aquí para que cada consulta quede en la auditoría
create or replace function public.customers_list() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Sin permiso' using errcode = '42501'; end if;
  insert into public.audit_log (actor_id, actor, actor_role, action, section, label)
  values (auth.uid(), coalesce((select email from auth.users where id = auth.uid()), ''), 'admin', 'consultar', 'customers', 'Lista de clientes');
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'phone', c.phone,
    'birth_date', c.birth_date, 'promos', c.promos, 'active', c.active,
    'created_at', c.created_at, 'last_login_at', c.last_login_at) order by c.created_at desc) from public.customers c), '[]'::jsonb);
end $$;

-- Limpieza diaria: cuentas sin entrar en 24 meses, sesiones caducadas y datos temporales
create or replace function public.purge_old() returns void
language sql security definer set search_path = '' as $$
  delete from public.customers where last_login_at < now() - interval '24 months';
  delete from public.customer_sessions where expires_at < now();
  delete from public.rate_hits where at < now() - interval '1 day';
$$;
create extension if not exists pg_cron;
select cron.schedule('limpiar-datos', '15 8 * * *', 'select public.purge_old()');

revoke execute on function public.take_hit(text, int, int), public.pin_problem(text, date), public.customers_list(), public.purge_old(),
  public.customer_create(text, text, date, boolean, boolean, text), public.customer_login(text, text),
  public.customer_change_pin(text, text, text), public.customer_reset_pin(uuid),
  public.customer_update(uuid, text, date, boolean, boolean) from public, anon, authenticated;
grant execute on function public.take_hit(text, int, int), public.customer_login(text, text),
  public.customer_create(text, text, date, boolean, boolean, text) to service_role;
grant execute on function public.customer_change_pin(text, text, text) to anon, authenticated;
grant execute on function public.customers_list(), public.customer_reset_pin(uuid),
  public.customer_update(uuid, text, date, boolean, boolean) to authenticated;

revoke all on public.customers, public.rate_hits from anon, authenticated;
grant delete, select (id) on public.customers to authenticated;
alter table public.rate_hits enable row level security;

-- =====================================================================
--  CORTES REALIZADOS
--  Guarda el nombre del barbero y del servicio en ese momento: el historial
--  no cambia si luego se editan, se suben de precio o se eliminan.
-- =====================================================================
create table if not exists public.cuts (
  id bigint generated always as identity primary key,
  day date not null default public.today_local(),
  barber_id uuid not null,
  barber text not null,
  service_id uuid not null,
  service text not null,
  price numeric(10,2) not null check (price >= 0),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists cuts_day_idx on public.cuts (day, id);

create or replace function public.set_cut() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select title into new.barber from public.barbers where id = new.barber_id;
  select title into new.service from public.services where id = new.service_id;
  if new.barber is null or new.service is null then raise exception 'El barbero o el servicio no existe'; end if;
  -- Solo el administrador puede anotar cortes de días anteriores
  if new.day is null or not public.is_admin() then new.day := public.today_local(); end if;
  if new.day > public.today_local() then raise exception 'La fecha no puede ser futura'; end if;
  new.created_by := auth.uid();
  new.created_at := now();
  return new;
end $$;
revoke execute on function public.set_cut() from public, anon, authenticated;
drop trigger if exists set_cut on public.cuts;
create trigger set_cut before insert on public.cuts for each row execute function public.set_cut();
drop trigger if exists audit_row on public.cuts;
create trigger audit_row after insert or update or delete on public.cuts for each row execute function public.audit_row();

revoke all on public.cuts from anon, authenticated;
grant select, delete, insert (day, barber_id, service_id, price) on public.cuts to authenticated;
alter table public.cuts enable row level security;
drop policy if exists "admin gestiona" on public.cuts;
create policy "admin gestiona" on public.cuts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- El colaborador registra, y solo ve lo que él anotó hoy
drop policy if exists "colaborador crea" on public.cuts;
create policy "colaborador crea" on public.cuts for insert to authenticated
  with check ((select public.my_role()) = 'colaborador');
drop policy if exists "colaborador ve" on public.cuts;
create policy "colaborador ve" on public.cuts for select to authenticated
  using ((select public.my_role()) = 'colaborador' and created_by = (select auth.uid()) and day = (select public.today_local()));

-- =====================================================================
--  ÚLTIMO PASO: convertirte en administrador
--  1. Authentication > Users > Add user: tu correo y una contraseña fuerte.
--  2. Quita los guiones de abajo, pon tu correo y ejecuta solo esas líneas.
-- =====================================================================
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'TU-CORREO@ejemplo.com';
