-- Yorum süzgeci, bildirme, gizleme (0017). Kendi kendini denetler; örnek cümleleri tests/textFilter.test.ts de kullanır.
\set ON_ERROR_STOP 1
reset role;
create or replace function pg_temp.expect(label text, got bigint, want bigint) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
create or replace function pg_temp.expect_text(label text, got text, want text) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'BEKLENTI TUTMADI: % (beklenen %, gelen %)', label, want, got; end if;
  raise notice 'ok: %', label;
end $$;
create or replace function pg_temp.expect_error(label text, q text, pattern text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    if sqlerrm not like '%' || pattern || '%' then
      raise exception 'BEKLENTI TUTMADI: % (beklenen hata "%", gelen "%")', label, pattern, sqlerrm;
    end if;
    raise notice 'ok (reddedildi): %', label;
    return;
  end;
  raise exception 'BEKLENTI TUTMADI: % (hata bekleniyordu)', label;
end $$;
create or replace function pg_temp.login(uid text, anon boolean) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid, false), set_config('request.jwt.claims', json_build_object('is_anonymous', anon)::text, false);
$$;

do $do$
declare r record;
begin
  for r in select s from (values
-- samples:bad_words
  ($s$mal kedi$s$),
  ($s$@molightmo mal$s$),
  ($s$orospu çocuğu$s$),
  ($s$SİKTİR git$s$),
  ($s$SIKTIR GIT$s$),
  ($s$s1kt1r$s$),
  ($s$s*ktir git$s$),
  ($s$a*k ya$s$),
  ($s$amk$s$),
  ($s$AMK!$s$),
  ($s$a.m.k$s$),
  ($s$a m k$s$),
  ($s$o r o s p u$s$),
  ($s$or**pu$s$),
  ($s$amına koyayım$s$),
  ($s$amina koyim$s$),
  ($s$amınakoyim$s$),
  ($s$aminakoduğumun kedisi$s$),
  ($s$şerefsizler$s$),
  ($s$Salak mısın$s$),
  ($s$saaalaaak$s$),
  ($s$geri zekalı$s$),
  ($s$gerizekâlı$s$),
  ($s$piç kurusu$s$),
  ($s$p1ç$s$),
  ($s$p1c$s$),
  ($s$g0t$s$),
  ($s$göt$s$),
  ($s$götün teki$s$),
  ($s$fuck this cat$s$),
  ($s$f u c k$s$),
  ($s$what a bitch$s$),
  ($s$stupid cat$s$),
  ($s$you idiot$s$),
  ($s$hassiktir$s$),
  ($s$ananı sikeyim$s$),
  ($s$yarrak$s$),
  ($s$yavşak herif$s$),
  ($s$aptal kedi$s$),
  ($s$it oğlu it$s$),
  ($s$sikerim$s$),
  ($s$ibneler$s$),
  ($s$amcık$s$),
  ($s$pezevenk$s$),
  ($s$mаl kedi$s$),
  ($s$ma​l kedi$s$),
  ($s$amk35$s$),
  ($s$siktiğimin kedisi$s$),
  ($s$sıktır git$s$)
-- end
  ) v(s) loop
    if coalesce(public.keddy_text_problem(r.s), 'ok') <> 'bad_words' then
      raise exception 'BEKLENTI TUTMADI: "%" → % (bad_words beklenir)', r.s, coalesce(public.keddy_text_problem(r.s), 'ok');
    end if;
  end loop;
  raise notice 'ok: örnekler bad_words';
end $do$;

do $do$
declare r record;
begin
  for r in select s from (values
-- samples:address
  ($s$Selami Ali Sokak No:4 önünde$s$),
  ($s$bülbül sk. no 12$s$),
  ($s$Moda Cad. 12/3$s$),
  ($s$41.0256, 29.0155$s$),
  ($s$41,02561 29,01551 burada$s$),
  ($s$https://maps.app.goo.gl/abc$s$),
  ($s$google.com/maps?q=1$s$),
  ($s$no: 7 Gül Sokağı$s$),
  ($s$Gül Sokağı 14.$s$)
-- end
  ) v(s) loop
    if coalesce(public.keddy_text_problem(r.s), 'ok') <> 'address' then
      raise exception 'BEKLENTI TUTMADI: "%" → % (address beklenir)', r.s, coalesce(public.keddy_text_problem(r.s), 'ok');
    end if;
  end loop;
  raise notice 'ok: örnekler address';
end $do$;

do $do$
declare r record;
begin
  for r in select s from (values
-- samples:contact
  ($s$0532 123 45 67$s$),
  ($s$beni ara 05321234567$s$),
  ($s$+90 532 123 45 67$s$),
  ($s$+90 (532) 123-45-67$s$),
  ($s$532.123.45.67$s$),
  ($s$0 5 3 2 1 2 3 4 5 6 7$s$),
  ($s$tel05321234567$s$),
  ($s$0532-1234567 yaz bana$s$),
  ($s$0212 123 45 67$s$),
  ($s$(0216) 345 67 89$s$),
  ($s$+49 151 23456789$s$),
  ($s$+1 (212) 555-0199$s$),
  ($s$00905321234567$s$),
  ($s$wa.me/905321234567$s$),
  ($s$https://api.whatsapp.com/send?phone=90$s$),
  ($s$TR33 0006 1005 1978 6457 8413 26$s$),
  ($s$ayse@example.com yaz$s$),
  ($s$５３２ １２３ ４５ ６７$s$)
-- end
  ) v(s) loop
    if coalesce(public.keddy_text_problem(r.s), 'ok') <> 'contact' then
      raise exception 'BEKLENTI TUTMADI: "%" → % (contact beklenir)', r.s, coalesce(public.keddy_text_problem(r.s), 'ok');
    end if;
  end loop;
  raise notice 'ok: örnekler contact';
end $do$;

do $do$
declare r record;
begin
  for r in select s from (values
-- samples:ok
  ($s$instagram: @kedisever$s$),
  ($s$instagram.com/kedi_sever34$s$),
  ($s$beni @ayse.moda diye bul$s$),
  ($s$tiktok @kedi2024$s$),
  ($s$instagram.com/kedi1234567890$s$),
  ($s$23.12.2026 14:30 gibi gördüm$s$),
  ($s$5.12.2026 9:30 buradaydı$s$),
  ($s$2 yavru, 5 aylık, 3 kilo$s$),
  ($s$1500 tl veteriner$s$),
  ($s$14:00 - 15:30 arası$s$),
  ($s$10-15 kedi var$s$),
  ($s$2024 2025 2026$s$),
  ($s$çok tatlı bir kedi$s$),
  ($s$Mama verdim, çok aç değildi$s$),
  ($s$yara kapanmış, iyileşiyor$s$),
  ($s$yara. kapandı$s$),
  ($s$Yarası var, yaram gibi$s$),
  ($s$sık sık buraya geliyor$s$),
  ($s$sıkıcı bir gün$s$),
  ($s$götürdüm veterinere$s$),
  ($s$kabı eksiktir$s$),
  ($s$klasiktir bu$s$),
  ($s$yalayarak temizleniyor$s$),
  ($s$uyarak yaklaştım$s$),
  ($s$şikayet yok$s$),
  ($s$çok şık kedi$s$),
  ($s$ÇOK SIK GELİYOR$s$),
  ($s$I got a nice pic at 3 am$s$),
  ($s$I am here$s$),
  ($s$amca besliyor$s$),
  ($s$Aman ne güzel$s$),
  ($s$namaz vakti$s$),
  ($s$maltız$s$),
  ($s$malum yerde$s$),
  ($s$sokakta 3 kedi var$s$),
  ($s$bu sokak çok güzel$s$),
  ($s$0C soğukta titriyor$s$),
  ($s$saat 14:00 gibi Salacak'ta$s$),
  ($s$Salacak sahilinde$s$),
  ($s$dolmuş durağında$s$),
  ($s$taşın üstünde uyuyor$s$),
  ($s$tasması var$s$),
  ($s$hamile, gebe olabilir$s$),
  ($s$bokunu gömüyor$s$),
  ($s$memeleri şişmiş, emziriyor$s$),
  ($s$!!! dikkat, patisi ezik$s$),
  ($s$Şükrü'yü gördüm *çok* tatlı$s$),
  ($s$aksak yürüyor$s$),
  ($s$pisi pisi$s$),
  ($s$Amina teyze besliyor$s$),
  ($s$müzik mükemmel$s$),
  ($s$sikke$s$),
  ($s$class assignment$s$),
  ($s$ocak ayında doğdu$s$),
  ($s$2 numara daha büyük$s$),
  ($s$A4 kağıdı 5 tl$s$),
  ($s$peacock gibi$s$),
  ($s$Sait Faik'in kedisi$s$),
  ($s$hayvan barınağı$s$),
  ($s$kancık bir kedi$s$)
-- end
  ) v(s) loop
    if coalesce(public.keddy_text_problem(r.s), 'ok') <> 'ok' then
      raise exception 'BEKLENTI TUTMADI: "%" → % (ok beklenir)', r.s, coalesce(public.keddy_text_problem(r.s), 'ok');
    end if;
  end loop;
  raise notice 'ok: örnekler ok';
end $do$;

insert into auth.users (id) values ('a1000000-0000-0000-0000-00000000000a'), ('b1000000-0000-0000-0000-00000000000b'), ('c1000000-0000-0000-0000-00000000000c'), ('d1000000-0000-0000-0000-00000000000d'), ('91000000-0000-0000-0000-000000000009');
insert into cats (id, name, area, lat, lng, first_discoverer) values
  ('5c000000-0000-0000-0000-00000000005c', 'Şükrü', 'Üsküdar', 41.0201, 29.0111, 'a1000000-0000-0000-0000-00000000000a'),
  ('5d000000-0000-0000-0000-00000000005d', 'Adresli', 'Bülbül Sokak No:4', 41.0201, 29.0111, 'a1000000-0000-0000-0000-00000000000a');
select pg_temp.expect('semt alanındaki açık adres silinir', (select count(*) from cats where area is null), 1);
select pg_temp.expect('koordinat hücre merkezine yuvarlanır', (select count(*) from cats where lat = 41.0201 or lng = 29.0111), 0);
select pg_temp.expect_error('küfürlü kedi ismi', $$insert into cats (name, area, lat, lng) values ('Amcık', 'Moda', 41, 29)$$, 'keddy:bad_name');

-- 0017'den önce yazılmış gibi: tetikleyici kapalıyken eklenir, sonra migration yeniden çalıştırılır.
alter table comments disable trigger comments_text_guard;
insert into comments (id, cat_id, user_id, body) values
  ('e1000000-0000-0000-0000-0000000000e1', '5c000000-0000-0000-0000-00000000005c', 'b1000000-0000-0000-0000-00000000000b', 'mal kedi'),
  ('e2000000-0000-0000-0000-0000000000e2', '5c000000-0000-0000-0000-00000000005c', 'b1000000-0000-0000-0000-00000000000b', 'çok tatlı');
alter table comments enable trigger comments_text_guard;
\ir ../migrations/0017_comment_filter.sql
select pg_temp.expect('eski kötü yorum gizlendi, iyisi kaldı', (select count(*) from comments where hidden), 1);

set role authenticated;
select pg_temp.login('a1000000-0000-0000-0000-00000000000a', false);
select pg_temp.expect('başkası gizli yorumu görmez', (select count(*) from comments_public), 1);
select pg_temp.expect('tablodan da görmez', (select count(*) from comments), 1);
select pg_temp.expect('gizli yorum popüler sayımına girmez', (select comments from popular_cats(7, 5) where cat_id = '5c000000-0000-0000-0000-00000000005c'), 1);
select pg_temp.expect_error('küfürlü yorum', $$insert into comments (cat_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'salak kedi')$$, 'keddy:bad_words');
select pg_temp.expect_error('adresli yorum', $$insert into comments (cat_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'Gül Sokak No 5')$$, 'keddy:address');
select pg_temp.expect_error('numaralı yorum', $$insert into comments (cat_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'ara beni 0532 123 45 67')$$, 'keddy:contact');
insert into comments (cat_id, body) values ('5c000000-0000-0000-0000-00000000005c', 'Bugün çok neşeliydi');
insert into comments (cat_id, tags) values ('5c000000-0000-0000-0000-00000000005c', array['fed_today']);
select pg_temp.expect('uygun ve yalnızca etiketli yorum eklenir', (select count(*) from comments_public), 3);
select pg_temp.expect_text('1. bildirim', report_comment('e2000000-0000-0000-0000-0000000000e2'), 'recorded');
select pg_temp.expect_error('aynı kişi iki kez', $$select report_comment('e2000000-0000-0000-0000-0000000000e2')$$, 'already_reported');
select pg_temp.expect_error('bildirim tablosu kapalı', 'select * from comment_reports', 'permission denied');
select pg_temp.login('b1000000-0000-0000-0000-00000000000b', false);
select pg_temp.expect('yazan kendi gizli yorumunu görür', (select count(*) from comments_public where hidden), 1);
select pg_temp.expect_error('kendi yorumunu bildiremez', $$select report_comment('e2000000-0000-0000-0000-0000000000e2')$$, 'not_yours');
select pg_temp.login('91000000-0000-0000-0000-000000000009', true);
select pg_temp.expect_error('misafir bildiremez', $$select report_comment('e2000000-0000-0000-0000-0000000000e2')$$, 'need_account');
select pg_temp.login('c1000000-0000-0000-0000-00000000000c', false);
select pg_temp.expect_text('2. bildirim', report_comment('e2000000-0000-0000-0000-0000000000e2'), 'recorded');
select pg_temp.login('d1000000-0000-0000-0000-00000000000d', false);
select pg_temp.expect_text('3. bildirimde gizlenir', report_comment('e2000000-0000-0000-0000-0000000000e2'), 'hidden');
select pg_temp.expect_error('gizli yorum yeniden bildirilemez', $$select report_comment('e2000000-0000-0000-0000-0000000000e2')$$, 'comment_gone');
reset role;
\echo tamam: 0017
