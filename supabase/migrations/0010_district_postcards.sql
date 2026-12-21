-- İlçe kartpostalları: kedi anları (sightings.moment) ve görmenin ilçesi (sightings.district).
-- Supabase panelinde SQL Editor'e yapıştırıp çalıştırın (0001 … 0009'dan SONRA). Birden çok kez çalıştırmak zararsızdır.
-- Çalıştırılmazsa uygulama eskisi gibi çalışır: yakalarken "an" seçici gizlenir, kartpostallar kilitli görünür.
--
-- Ne ekler:
--   * district_anchors: İstanbul'un 39 ilçesi için "çapa" noktaları (src/data/istanbulDistricts.ts ile birebir aynı).
--     Bir görme en yakın çapanın ilçesine sayılır (sınır çokgeni yok; sınıra çok yakın kediler komşu ilçeye düşebilir).
--   * district_for(lat, lng): en yakın çapanın ilçesi. İstemcideki districtFor() ile aynı formül ve eşitlik kuralı.
--   * sightings.district: sunucu yazar (istemcinin gönderdiği değer yok sayılır), ızgaraya yuvarlanmış konumdan.
--     Eski görmeler de doldurulur.
--   * sightings.moment: yakalarken seçilen isteğe bağlı kedi anı (uyuyan, su içen, merdivende, ...). Görme başına
--     tek an; görmeler sonradan değiştirilemez (0005), bu yüzden an da sonradan eklenemez/değiştirilemez.
--
-- Kartpostal kuralları (her an farklı kedi, en az iki farklı gün) istemcide kullanıcının kendi görmelerinden
-- hesaplanır; hileye karşı dayanak sunucudadır: görme zamanı sunucu saati (0005), ilçe sunucuda hesaplanır,
-- aynı kedi 30 dakikada bir sayılır (0005), görmeler değiştirilemez.

-- ---------------------------------------------------------------
-- Çapalar
-- ---------------------------------------------------------------
create table if not exists public.district_anchors (
  district text not null check (district ~ '^[a-z]+$'),
  seq smallint not null,
  lat double precision not null,
  lng double precision not null,
  primary key (district, seq)
);
alter table public.district_anchors enable row level security;
drop policy if exists "district anchors readable" on public.district_anchors;
create policy "district anchors readable" on public.district_anchors for select using (true);

-- Yeniden çalıştırılınca güncel listeyle değiştirilir.
delete from public.district_anchors;
insert into public.district_anchors (district, seq, lat, lng) values
  ('adalar', 1, 40.858, 29.12),
  ('adalar', 2, 40.876, 29.093),
  ('adalar', 3, 40.91, 29.052),
  ('adalar', 4, 40.88, 29.066),
  ('arnavutkoy', 1, 41.185, 28.74),
  ('arnavutkoy', 2, 41.262, 28.742),
  ('arnavutkoy', 3, 41.15, 28.62),
  ('atasehir', 1, 40.984, 29.107),
  ('atasehir', 2, 40.99, 29.125),
  ('avcilar', 1, 40.979, 28.721),
  ('avcilar', 2, 41.005, 28.71),
  ('bagcilar', 1, 41.039, 28.856),
  ('bagcilar', 2, 41.05, 28.83),
  ('bahcelievler', 1, 40.999, 28.862),
  ('bahcelievler', 2, 41, 28.84),
  ('bakirkoy', 1, 40.978, 28.872),
  ('bakirkoy', 2, 40.982, 28.85),
  ('bakirkoy', 3, 40.958, 28.822),
  ('bakirkoy', 4, 40.975, 28.79),
  ('basaksehir', 1, 41.093, 28.802),
  ('basaksehir', 2, 41.12, 28.77),
  ('bayrampasa', 1, 41.046, 28.9),
  ('besiktas', 1, 41.043, 29.005),
  ('besiktas', 2, 41.047, 29.027),
  ('besiktas', 3, 41.067, 29.043),
  ('besiktas', 4, 41.077, 29.043),
  ('besiktas', 5, 41.08, 29.01),
  ('beykoz', 1, 41.134, 29.098),
  ('beykoz', 2, 41.083, 29.067),
  ('beykoz', 3, 41.1, 29.067),
  ('beykoz', 4, 41.115, 29.09),
  ('beykoz', 5, 41.2, 29.2),
  ('beykoz', 6, 41.12, 29.2),
  ('beylikduzu', 1, 40.982, 28.64),
  ('beylikduzu', 2, 41, 28.65),
  ('beyoglu', 1, 41.026, 28.974),
  ('beyoglu', 2, 41.037, 28.977),
  ('beyoglu', 3, 41.032, 28.983),
  ('beyoglu', 4, 41.042, 28.962),
  ('buyukcekmece', 1, 41.021, 28.585),
  ('buyukcekmece', 2, 41.05, 28.53),
  ('catalca', 1, 41.143, 28.461),
  ('catalca', 2, 41.25, 28.4),
  ('catalca', 3, 41.1, 28.35),
  ('cekmekoy', 1, 41.035, 29.18),
  ('cekmekoy', 2, 41.07, 29.22),
  ('esenler', 1, 41.043, 28.876),
  ('esenyurt', 1, 41.034, 28.68),
  ('esenyurt', 2, 41.06, 28.67),
  ('eyupsultan', 1, 41.048, 28.934),
  ('eyupsultan', 2, 41.16, 28.92),
  ('eyupsultan', 3, 41.18, 28.88),
  ('eyupsultan', 4, 41.08, 28.94),
  ('fatih', 1, 41.015, 28.95),
  ('fatih', 2, 41.006, 28.977),
  ('fatih', 3, 41.029, 28.949),
  ('fatih', 4, 41.017, 28.97),
  ('fatih', 5, 41, 28.935),
  ('gaziosmanpasa', 1, 41.063, 28.912),
  ('gungoren', 1, 41.023, 28.873),
  ('kadikoy', 1, 40.99, 29.028),
  ('kadikoy', 2, 40.983, 29.026),
  ('kadikoy', 3, 40.975, 29.045),
  ('kadikoy', 4, 40.965, 29.07),
  ('kadikoy', 5, 40.958, 29.09),
  ('kagithane', 1, 41.08, 28.973),
  ('kagithane', 2, 41.1, 28.97),
  ('kartal', 1, 40.906, 29.19),
  ('kartal', 2, 40.92, 29.22),
  ('kucukcekmece', 1, 41, 28.78),
  ('kucukcekmece', 2, 41.02, 28.76),
  ('kucukcekmece', 3, 41.04, 28.79),
  ('maltepe', 1, 40.935, 29.13),
  ('maltepe', 2, 40.95, 29.15),
  ('pendik', 1, 40.877, 29.235),
  ('pendik', 2, 40.9, 29.3),
  ('pendik', 3, 40.93, 29.28),
  ('sancaktepe', 1, 40.99, 29.23),
  ('sancaktepe', 2, 41.01, 29.25),
  ('sariyer', 1, 41.167, 29.05),
  ('sariyer', 2, 41.085, 29.056),
  ('sariyer', 3, 41.105, 29.054),
  ('sariyer', 4, 41.135, 29.058),
  ('sariyer', 5, 41.11, 29.02),
  ('sariyer', 6, 41.24, 29.03),
  ('sariyer', 7, 41.2, 28.98),
  ('silivri', 1, 41.074, 28.247),
  ('silivri', 2, 41.1, 28.1),
  ('silivri', 3, 41.15, 28.2),
  ('sultanbeyli', 1, 40.965, 29.262),
  ('sultangazi', 1, 41.107, 28.868),
  ('sile', 1, 41.176, 29.612),
  ('sile', 2, 41.12, 29.45),
  ('sile', 3, 41.08, 29.6),
  ('sisli', 1, 41.06, 28.987),
  ('sisli', 2, 41.068, 28.995),
  ('sisli', 3, 41.05, 28.99),
  ('tuzla', 1, 40.816, 29.3),
  ('tuzla', 2, 40.85, 29.33),
  ('tuzla', 3, 40.87, 29.38),
  ('umraniye', 1, 41.016, 29.124),
  ('umraniye', 2, 41.04, 29.11),
  ('uskudar', 1, 41.023, 29.015),
  ('uskudar', 2, 41.05, 29.05),
  ('uskudar', 3, 41.02, 29.045),
  ('uskudar', 4, 41.035, 29.03),
  ('uskudar', 5, 41.074, 29.058),
  ('zeytinburnu', 1, 40.994, 28.904),
  ('zeytinburnu', 2, 41.005, 28.91)
;

-- En yakın çapanın ilçesi. Uzaklık: enlem farkı² + (boylam farkı · cos 41°)². Eşitlikte ilçe kimliği (C sırası).
create or replace function public.district_for(p_lat double precision, p_lng double precision)
returns text language sql stable set search_path = public as $$
  select a.district
  from public.district_anchors a
  order by (p_lat - a.lat) * (p_lat - a.lat)
         + ((p_lng - a.lng) * 0.7547::double precision) * ((p_lng - a.lng) * 0.7547::double precision),
           a.district collate "C"
  limit 1
$$;

-- ---------------------------------------------------------------
-- Görme sütunları
-- ---------------------------------------------------------------
alter table public.sightings add column if not exists moment text;
alter table public.sightings drop constraint if exists sightings_moment_check;
alter table public.sightings add constraint sightings_moment_check
  check (moment is null or moment in ('sleeping','drinking','fed','stairs','window','friend','sunbathing','shop','water','car','doorstep','grooming'));
alter table public.sightings add column if not exists district text;
create index if not exists sightings_user_district on public.sightings (user_id, district);

-- İlçe her zaman sunucuda yazılır. Tetikleyiciler ada göre sırayla çalışır:
-- sightings_guard (0005) → sightings_snap (0001, hücreye yuvarlar) → sightings_snap_then_district (bu).
-- Böylece ilçe, istemcideki gibi yuvarlanmış konumdan hesaplanır.
create or replace function public.sightings_set_district()
returns trigger language plpgsql set search_path = public as $$
begin
  new.district := public.district_for(new.lat, new.lng);
  return new;
end $$;
drop trigger if exists sightings_snap_then_district on public.sightings;
create trigger sightings_snap_then_district before insert on public.sightings
  for each row execute function public.sightings_set_district();

-- Eski görmeler (koordinatları zaten yuvarlanmış).
update public.sightings set district = public.district_for(lat, lng) where district is null;

-- ---------------------------------------------------------------
-- İzinler (yeni Supabase projeleri public tablolarını otomatik açmaz; bkz. 0007_api_grants.sql)
-- ---------------------------------------------------------------
grant select on public.district_anchors to anon, authenticated;
revoke insert, update, delete on public.district_anchors from anon, authenticated;
revoke all on function public.district_for(double precision, double precision) from public;
grant execute on function public.district_for(double precision, double precision) to anon, authenticated;
-- Görmeler: okuma ve ekleme (moment dahil); değiştirme/silme yok (0005 ile aynı).
grant select, insert on public.sightings to authenticated;
revoke update on public.sightings from anon, authenticated;
