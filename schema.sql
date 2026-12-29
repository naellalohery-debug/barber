create table salon(id int primary key default 1 check(id=1), name text, tagline text, about text, address text, phone text, instagram text, whatsapp text, hero_url text, gallery text, cancel_hours int default 24);
create table services(id serial primary key, name text not null default 'Nouvelle prestation', description text default '', price numeric not null default 0, duration int not null default 30 check(duration>0), active boolean default true);
create table hours(id serial primary key, dow int not null default 1 check(dow between 0 and 6), opens time not null default '09:00', closes time not null default '18:00');
create table time_off(id serial primary key, starts_at timestamptz not null default now(), ends_at timestamptz not null default now()+interval '1 day', reason text);
create table appointments(id uuid primary key default gen_random_uuid(), service_id int references services, starts_at timestamptz not null, ends_at timestamptz not null, price numeric, first_name text not null, last_name text not null, phone text not null, note text, status text not null default 'booked' check(status in('booked','present','absent','cancelled')), created_at timestamptz default now(),
  constraint no_overlap exclude using gist (tstzrange(starts_at,ends_at) with &&) where (status<>'cancelled'));
create view clients with (security_invoker=true) as select phone, max(first_name) first_name, max(last_name) last_name, count(*) visits from appointments group by phone;
create table admins(user_id uuid primary key references auth.users);

create function fill_appointment() returns trigger language plpgsql as $$
declare s services; begin
  select * into s from services where id=new.service_id;
  new.ends_at := new.starts_at + make_interval(mins=>s.duration);
  if tg_op='INSERT' then new.price := s.price; end if;
  return new;
end $$;
create trigger fill before insert or update of starts_at, service_id on appointments for each row execute function fill_appointment();

create function is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from admins where user_id=auth.uid()) $$;

alter table admins enable row level security;
do $$ declare t text; begin
  foreach t in array array['salon','services','hours','time_off','appointments'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_all on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
  foreach t in array array['salon','services','hours'] loop
    execute format('create policy public_read on %I for select using (true)', t);
  end loop;
end $$;

create function get_slots(p_date date, p_service int) returns setof timestamptz language sql stable security definer set search_path=public as $$
  select x.t from services s
  join hours h on h.dow = extract(dow from p_date)
  cross join lateral generate_series(p_date + h.opens, (p_date + h.closes) - make_interval(mins=>s.duration), interval '15 min') g(l)
  cross join lateral (select g.l at time zone 'Europe/Zurich' as t, make_interval(mins=>s.duration) as d) x
  where s.id=p_service and s.active and x.t > now()+interval '1 hour' and p_date <= current_date+60
    and not exists(select 1 from appointments a where a.status<>'cancelled' and tstzrange(a.starts_at,a.ends_at) && tstzrange(x.t,x.t+x.d))
    and not exists(select 1 from time_off o where o.starts_at < x.t+x.d and o.ends_at > x.t)
  order by x.t
$$;

create function book(p_service int, p_start timestamptz, p_first text, p_last text, p_phone text, p_note text) returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid; tel text := regexp_replace(p_phone,'[^0-9+]','','g');
begin
  if length(trim(p_first))=0 or length(trim(p_last))=0 or length(tel)<9 or length(p_first||p_last||coalesce(p_note,''))>600 then raise exception 'Vérifiez vos informations.'; end if;
  if not exists(select 1 from get_slots((p_start at time zone 'Europe/Zurich')::date, p_service) g where g=p_start) then raise exception 'Ce créneau n’est plus disponible.'; end if;
  if (select count(*) from appointments where phone=tel and status='booked' and starts_at>now())>=3 then raise exception 'Trop de rendez-vous à venir pour ce numéro.'; end if;
  insert into appointments(service_id,starts_at,ends_at,first_name,last_name,phone,note) values(p_service,p_start,p_start,trim(p_first),trim(p_last),tel,p_note) returning id into new_id;
  return new_id;
exception when exclusion_violation then raise exception 'Ce créneau vient d’être pris.';
end $$;

create function cancel_booking(p_id uuid) returns boolean language plpgsql security definer set search_path=public as $$
begin
  update appointments set status='cancelled' where id=p_id and status='booked' and starts_at > now()+make_interval(hours=>(select cancel_hours from salon));
  return found;
end $$;

-- Données temporaires, modifiables dans l'admin
insert into salon values(1,'Atelier Léo','Une coupe nette, sans attendre.','Coiffeur indépendant, spécialiste du dégradé et de la barbe. Sur rendez-vous uniquement.','Rue du Marché 1, Suisse','+41 79 000 00 00','https://instagram.com/','41790000000','','',24);
insert into services(name,description,price,duration) values
('Coupe classique','Ciseaux et tondeuse, coiffage inclus.',35,30),('Dégradé / Fade','Fondu précis et contours.',40,45),('Coupe + barbe','La formule complète.',55,60),('Barbe','Taille et contours.',25,30),('Coupe enfant','Jusqu’à 12 ans.',25,30),('Prestation personnalisée','Précisez votre envie en remarque.',50,60);
insert into hours(dow,opens,closes) select d,o::time,c::time from generate_series(2,6) d, (values('09:00','12:00'),('13:00','18:30')) v(o,c);
