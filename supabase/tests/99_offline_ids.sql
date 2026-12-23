-- Çevrimdışı kuyruk: istemci kayıt kimliğini (id) kendisi verir; yarıda kalan yükleme yeniden denenince
-- ikinci kedi/görme oluşmaz ve görme zamanı istemciden alınmaz. Kendi kendini denetler; sonunda "tamam" yazar.
\set ON_ERROR_STOP 1
reset role;
create schema t; grant usage on schema t to authenticated;
create function t.expect(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
create function t.fails(label text, q text, want text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if position(want in sqlerrm) = 0 then raise exception 'BEKLENTI TUTMADI: % (hata: %)', label, sqlerrm; end if;
    raise notice 'ok: %', label; return;
  end;
  raise exception 'BEKLENTI TUTMADI: % (hata bekleniyordu)', label;
end $$;
insert into auth.users (id) values ('a1000000-0000-0000-0000-000000000000');
select set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000000', false);
set role authenticated;
insert into cats (id, name, area, lat, lng) values ('30000000-0000-0000-0000-000000000001', 'Vapur', 'Moda', 40.9836, 29.0257);
insert into sightings (id, cat_id, lat, lng, created_at) values ('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 40.9836, 29.0257, now() - interval '3 days');
select t.fails('aynı kimlikle ikinci kedi olmaz', $$insert into cats (id, name, area, lat, lng) values ('30000000-0000-0000-0000-000000000001', 'Vapur', 'Moda', 40.9836, 29.0257)$$, 'duplicate key');
select t.fails('aynı görme ikinci kez yazılmaz', $$insert into sightings (id, cat_id, lat, lng) values ('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 40.9836, 29.0257)$$, 'keddy:cooldown');
select t.expect('istemci kendi görmesini kimliğiyle bulur', (select count(*)::text from sightings where id = '30000000-0000-0000-0000-000000000001'), '1');
select t.expect('zamanı sunucu yazar', (select (created_at > now() - interval '1 minute')::text from sightings), 'true');
reset role;
\echo tamam
