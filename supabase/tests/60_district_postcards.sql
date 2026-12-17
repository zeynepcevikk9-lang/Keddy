-- Otomatik denetim (0010): ilçe çapaları, district_for, sightings.district tetikleyicisi, kedi anları ve izinler.
-- Her adım beklenen sonucu kendisi kontrol eder; bir uyuşmazlıkta betik HATA ile durur.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema t;
create function t.login(who text, guest boolean default false) returns void language sql as $$
  select set_config('request.jwt.claim.sub', who, false), set_config('request.jwt.claims', json_build_object('is_anonymous', guest)::text, false);
$$;
create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if;
  raise warning 'ok  %', label;
end $$;
create function t.fails(label text, stmt text, msg text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm like '%' || msg || '%' then raise warning 'ok  % (%)', label, sqlerrm; return; end if;
    raise exception 'FAIL %: wrong error "%" (want %)', label, sqlerrm, msg;
  end;
  raise exception 'FAIL %: no error (want %)', label, msg;
end $$;
grant usage on schema t to anon, authenticated;
grant execute on all functions in schema t to anon, authenticated;

-- ---------- Çapalar ----------
select t.eq('39 ilçe', (select count(distinct district) from district_anchors), 39::bigint);
select t.eq('her çapa kendi ilçesine düşer', (select count(*) from district_anchors a where district_for(a.lat, a.lng) <> a.district), 0::bigint);

-- İstemcideki districtFor() ile aynı sonuç (src/data/istanbulDistricts.ts'den üretilmiş noktalar).
create temp table expected (lat double precision, lng double precision, district text);
insert into expected values
  (41.094675, 28.5885, 'arnavutkoy'),
  (41.085225, 29.6937, 'sile'),
  (41.105475, 29.1771, 'beykoz'),
  (40.877325, 29.5137, 'tuzla'),
  (41.117625, 29.4237, 'sile'),
  (41.132475, 28.6407, 'arnavutkoy'),
  (41.156775, 28.4067, 'catalca'),
  (41.060925, 28.4733, 'buyukcekmece'),
  (40.893525, 29.3607, 'tuzla'),
  (41.191875, 29.4507, 'sile'),
  (40.850325, 28.8531, 'bakirkoy'),
  (41.128425, 28.6857, 'arnavutkoy'),
  (40.925925, 28.6893, 'avcilar'),
  (41.213475, 29.4939, 'sile'),
  (40.988025, 28.7865, 'kucukcekmece'),
  (41.168925, 28.3761, 'catalca'),
  (40.870575, 28.6083, 'beylikduzu'),
  (40.969125, 28.9071, 'zeytinburnu'),
  (41.237775, 28.8477, 'eyupsultan'),
  (41.139225, 28.4607, 'catalca'),
  (40.996125, 29.4975, 'sile'),
  (41.168925, 28.5921, 'arnavutkoy'),
  (41.040675, 29.4543, 'sile'),
  (41.114925, 28.2771, 'silivri'),
  (41.064975, 28.2483, 'silivri'),
  (41.110875, 28.7397, 'basaksehir'),
  (41.114925, 28.5075, 'catalca'),
  (40.971825, 28.7415, 'avcilar'),
  (40.988025, 29.6109, 'sile'),
  (40.993425, 28.1367, 'silivri'),
  (40.913775, 28.3131, 'silivri'),
  (41.100075, 28.1079, 'silivri'),
  (40.928625, 28.5489, 'beylikduzu'),
  (40.988025, 28.4481, 'buyukcekmece'),
  (41.160825, 28.8675, 'eyupsultan'),
  (41.042025, 29.4561, 'sile'),
  (41.075775, 29.2185, 'cekmekoy'),
  (40.809825, 28.9863, 'adalar'),
  (41.001525, 28.9179, 'zeytinburnu'),
  (41.098725, 28.5669, 'buyukcekmece'),
  (41.019075, 29.6271, 'sile'),
  (40.890825, 28.9305, 'adalar'),
  (41.208075, 29.0745, 'sariyer'),
  (40.805775, 29.1231, 'adalar'),
  (41.091975, 28.7379, 'basaksehir'),
  (41.162175, 29.1969, 'beykoz'),
  (40.927275, 29.3679, 'tuzla'),
  (41.248575, 28.8891, 'eyupsultan'),
  (40.885425, 29.0097, 'adalar'),
  (41.102775, 29.4795, 'sile'),
  (41.056875, 29.2095, 'cekmekoy'),
  (40.838175, 29.5947, 'tuzla'),
  (40.839525, 28.4895, 'beylikduzu'),
  (41.004225, 29.3877, 'sultanbeyli'),
  (40.939425, 29.4777, 'tuzla'),
  (40.905675, 29.3877, 'tuzla'),
  (40.983975, 28.7883, 'bakirkoy'),
  (40.804425, 28.6155, 'beylikduzu'),
  (41.118975, 29.4219, 'sile'),
  (41.156775, 29.6955, 'sile'),
  (41.066325, 29.4759, 'sile'),
  (40.938075, 28.1097, 'silivri'),
  (40.913775, 28.9449, 'adalar'),
  (41.090625, 29.1969, 'cekmekoy'),
  (41.102775, 28.8801, 'sultangazi'),
  (41.094675, 29.5695, 'sile'),
  (41.106825, 28.3095, 'catalca'),
  (41.056875, 28.4409, 'buyukcekmece'),
  (41.104125, 28.8081, 'basaksehir'),
  (40.944825, 29.1969, 'kartal'),
  (40.959675, 28.7019, 'avcilar'),
  (40.911075, 28.6299, 'beylikduzu'),
  (40.853025, 28.9683, 'adalar'),
  (41.236425, 29.2203, 'beykoz'),
  (41.032575, 29.4219, 'sile'),
  (41.159475, 28.6119, 'arnavutkoy'),
  (41.015025, 28.8657, 'gungoren'),
  (40.861125, 29.5191, 'tuzla'),
  (40.955625, 28.1133, 'silivri'),
  (41.074425, 28.7235, 'esenyurt'),
  (40.843575, 28.3095, 'silivri'),
  (40.854375, 28.2969, 'silivri'),
  (41.145975, 29.2365, 'beykoz'),
  (41.116275, 28.6677, 'arnavutkoy'),
  (40.898925, 28.8531, 'bakirkoy'),
  (41.216175, 28.6011, 'arnavutkoy'),
  (40.842225, 29.5173, 'tuzla'),
  (40.959675, 29.6739, 'sile'),
  (40.901625, 28.4985, 'beylikduzu'),
  (41.062275, 29.6577, 'sile'),
  (40.913775, 29.2707, 'pendik'),
  (40.936725, 29.4111, 'tuzla'),
  (40.929975, 28.9395, 'zeytinburnu'),
  (41.127075, 28.9413, 'kagithane'),
  (41.112225, 29.1933, 'beykoz'),
  (40.921875, 28.3185, 'silivri'),
  (41.145975, 28.1493, 'silivri'),
  (40.858425, 28.8891, 'bakirkoy'),
  (41.008275, 28.6839, 'avcilar'),
  (41.114925, 29.1033, 'beykoz'),
  (41.059575, 28.6533, 'esenyurt'),
  (40.994775, 28.7937, 'kucukcekmece'),
  (41.066325, 28.6011, 'buyukcekmece'),
  (41.220225, 29.5893, 'sile'),
  (41.077125, 28.7433, 'basaksehir'),
  (41.198625, 28.5327, 'catalca'),
  (40.819275, 28.7451, 'bakirkoy'),
  (40.979925, 29.6001, 'sile'),
  (41.239125, 28.1511, 'silivri'),
  (40.986675, 28.7055, 'avcilar'),
  (40.877325, 29.5371, 'tuzla'),
  (40.932675, 29.6271, 'sile'),
  (41.123025, 29.6847, 'sile'),
  (41.152725, 28.8477, 'eyupsultan'),
  (41.101425, 29.5317, 'sile'),
  (40.938075, 29.3535, 'pendik'),
  (41.069025, 29.1015, 'beykoz'),
  (41.051475, 28.2375, 'silivri'),
  (41.209425, 29.2923, 'beykoz'),
  (40.811175, 29.1501, 'adalar'),
  (40.929975, 29.4165, 'tuzla'),
  (41.128425, 29.6217, 'sile'),
  (41.036625, 29.5191, 'sile'),
  (40.890825, 28.2969, 'silivri'),
  (40.901625, 29.5533, 'tuzla'),
  (41.159475, 28.5309, 'catalca'),
  (40.944825, 29.4741, 'tuzla'),
  (41.148675, 29.2149, 'beykoz'),
  (41.116275, 28.4175, 'catalca'),
  (41.172975, 29.4165, 'sile'),
  (41.144625, 28.4607, 'catalca'),
  (40.869225, 28.2357, 'silivri'),
  (40.909725, 28.6515, 'beylikduzu'),
  (41.015025, 28.8909, 'gungoren'),
  (40.828725, 28.6209, 'beylikduzu'),
  (41.081175, 29.5497, 'sile'),
  (40.884075, 28.1673, 'silivri'),
  (40.913775, 29.3499, 'pendik'),
  (41.024475, 29.1195, 'umraniye'),
  (41.056875, 28.2843, 'silivri'),
  (41.163525, 28.7991, 'basaksehir'),
  (41.087925, 29.0979, 'beykoz'),
  (40.943475, 28.2879, 'silivri'),
  (41.063625, 28.9845, 'sisli'),
  (41.148675, 28.7775, 'basaksehir'),
  (40.819275, 29.6865, 'tuzla'),
  (41.158125, 29.3787, 'sile'),
  (40.905675, 28.4157, 'buyukcekmece'),
  (41.101425, 29.5857, 'sile'),
  (40.982625, 28.8567, 'bakirkoy'),
  (41.236425, 29.1789, 'beykoz'),
  (41.015025, 29.1969, 'cekmekoy'),
  (41.037975, 28.9053, 'bayrampasa'),
  (41.114925, 29.2473, 'beykoz'),
  (40.929975, 28.5183, 'buyukcekmece'),
  (40.821975, 28.3581, 'buyukcekmece'),
  (41.183775, 28.8909, 'eyupsultan'),
  (40.946175, 28.1061, 'silivri'),
  (40.846275, 29.6685, 'tuzla'),
  (41.162175, 29.0385, 'sariyer'),
  (41.239125, 29.3679, 'beykoz'),
  (41.124375, 29.4327, 'sile'),
  (41.241825, 29.1375, 'beykoz'),
  (41.101425, 28.3131, 'catalca'),
  (41.156775, 28.6695, 'arnavutkoy'),
  (41.100075, 28.8927, 'sultangazi'),
  (41.208075, 28.8423, 'eyupsultan'),
  (40.815225, 29.1735, 'adalar'),
  (40.854375, 28.3455, 'silivri'),
  (41.247225, 28.7451, 'arnavutkoy'),
  (41.000175, 28.1871, 'silivri'),
  (41.216175, 28.8027, 'arnavutkoy'),
  (41.083875, 29.6703, 'sile'),
  (41.154075, 29.3427, 'sile'),
  (40.970475, 28.4535, 'buyukcekmece'),
  (41.125725, 28.1907, 'silivri'),
  (40.811175, 29.4489, 'tuzla'),
  (40.986675, 29.4777, 'sile'),
  (41.093325, 28.5201, 'buyukcekmece'),
  (40.867875, 28.2357, 'silivri'),
  (41.066325, 29.0097, 'sisli'),
  (41.097375, 28.2267, 'silivri'),
  (40.924575, 28.5183, 'beylikduzu'),
  (40.840875, 28.3905, 'buyukcekmece'),
  (40.847625, 28.5543, 'beylikduzu'),
  (41.179725, 28.2681, 'silivri'),
  (41.017725, 29.5659, 'sile'),
  (40.824675, 29.2275, 'pendik'),
  (41.105475, 28.7577, 'basaksehir'),
  (40.805775, 28.3167, 'silivri'),
  (40.889475, 29.2149, 'pendik'),
  (41.168925, 29.1465, 'beykoz'),
  (40.897575, 28.8711, 'bakirkoy'),
  (40.904325, 29.3391, 'pendik'),
  (40.807125, 28.5309, 'beylikduzu'),
  (40.940775, 28.7127, 'avcilar'),
  (40.990725, 28.7829, 'kucukcekmece'),
  (40.834125, 28.1709, 'silivri'),
  (41.205375, 28.2303, 'silivri'),
  (41.035275, 29.6001, 'sile'),
  (41.162175, 28.4031, 'catalca'),
  (40.828725, 28.4607, 'beylikduzu'),
  (41.214825, 29.3535, 'beykoz'),
  (40.959675, 29.6379, 'sile'),
  (40.935375, 28.2465, 'silivri'),
  (40.961025, 29.1375, 'maltepe'),
  (41.020425, 28.8225, 'bahcelievler'),
  (41.013675, 29.1357, 'umraniye'),
  (41.040675, 28.1511, 'silivri'),
  (41.052825, 29.5065, 'sile'),
  (41.140575, 29.4921, 'sile'),
  (40.963725, 28.8657, 'bakirkoy'),
  (40.863825, 28.9683, 'adalar'),
  (40.942125, 28.8549, 'bakirkoy'),
  (41.162175, 28.8747, 'eyupsultan'),
  (40.981275, 29.4129, 'pendik'),
  (41.233725, 28.8783, 'eyupsultan'),
  (40.974525, 28.7883, 'bakirkoy'),
  (41.170275, 28.9935, 'sariyer'),
  (41.212125, 29.6415, 'sile'),
  (41.232375, 28.2987, 'catalca'),
  (41.067675, 29.2401, 'cekmekoy'),
  (40.931325, 28.8477, 'bakirkoy'),
  (40.859775, 29.4453, 'tuzla'),
  (40.923225, 28.2087, 'silivri'),
  (40.863825, 29.4273, 'tuzla'),
  (40.875975, 28.1115, 'silivri'),
  (41.139225, 28.5777, 'arnavutkoy'),
  (41.204025, 28.4427, 'catalca'),
  (41.231025, 28.7055, 'arnavutkoy'),
  (40.900275, 28.7865, 'bakirkoy'),
  (40.892175, 28.7307, 'avcilar'),
  (41.123025, 28.8621, 'sultangazi'),
  (41.133825, 29.1663, 'beykoz'),
  (41.114925, 29.5839, 'sile'),
  (41.143275, 28.6083, 'arnavutkoy'),
  (41.133825, 28.2591, 'silivri'),
  (41.070375, 28.5147, 'buyukcekmece'),
  (40.998825, 28.1493, 'silivri'),
  (41.232375, 28.9179, 'sariyer'),
  (41.159475, 29.4075, 'sile'),
  (41.005575, 29.2869, 'sancaktepe'),
  (41.060925, 28.1655, 'silivri'),
  (41.222925, 28.3527, 'catalca'),
  (40.803075, 28.7019, 'avcilar'),
  (40.973175, 28.2753, 'silivri'),
  (40.966425, 28.8495, 'bakirkoy'),
  (41.056875, 29.3625, 'sile'),
  (41.040675, 28.1079, 'silivri'),
  (41.178375, 28.1295, 'silivri'),
  (40.858425, 29.1159, 'adalar'),
  (40.874625, 29.0907, 'adalar'),
  (40.907025, 29.0493, 'adalar'),
  (40.878675, 29.0709, 'adalar'),
  (41.185125, 28.7433, 'arnavutkoy'),
  (41.262075, 28.7451, 'arnavutkoy'),
  (41.147325, 28.6227, 'arnavutkoy'),
  (40.983975, 29.1069, 'atasehir'),
  (40.988025, 29.1285, 'atasehir'),
  (40.981275, 28.7199, 'avcilar'),
  (41.005575, 28.7073, 'avcilar'),
  (41.039325, 28.8567, 'bagcilar'),
  (41.050125, 28.8261, 'bagcilar'),
  (40.997475, 28.8603, 'bahcelievler'),
  (41.002875, 28.8369, 'bahcelievler'),
  (40.975875, 28.8729, 'bakirkoy'),
  (40.983975, 28.8531, 'bakirkoy'),
  (40.958325, 28.8243, 'bakirkoy'),
  (40.973175, 28.7937, 'bakirkoy'),
  (41.090625, 28.8027, 'basaksehir'),
  (41.121675, 28.7667, 'basaksehir'),
  (41.046075, 28.8999, 'bayrampasa'),
  (41.046075, 29.0061, 'besiktas'),
  (41.044725, 29.0295, 'besiktas'),
  (41.064975, 29.0475, 'besiktas'),
  (41.078475, 29.0457, 'besiktas'),
  (41.081175, 29.0061, 'besiktas'),
  (41.136525, 29.1033, 'beykoz'),
  (41.085225, 29.0655, 'beykoz'),
  (41.097375, 29.0637, 'beykoz'),
  (41.112225, 29.0889, 'beykoz'),
  (41.202675, 29.1987, 'beykoz'),
  (41.121675, 29.1969, 'beykoz'),
  (40.979925, 28.6407, 'beylikduzu'),
  (41.000175, 28.6497, 'beylikduzu'),
  (41.025825, 28.9737, 'beyoglu'),
  (41.035275, 28.9755, 'beyoglu'),
  (41.035275, 28.9845, 'beyoglu'),
  (41.040675, 28.9593, 'beyoglu'),
  (41.021775, 28.5885, 'buyukcekmece'),
  (41.050125, 28.5327, 'buyukcekmece'),
  (41.139225, 28.4589, 'catalca'),
  (41.249925, 28.4049, 'catalca'),
  (41.102775, 28.3527, 'catalca'),
  (41.032575, 29.1807, 'cekmekoy'),
  (41.070375, 29.2203, 'cekmekoy'),
  (41.046075, 28.8801, 'esenler'),
  (41.036625, 28.6749, 'esenyurt'),
  (41.063625, 28.6659, 'esenyurt'),
  (41.048775, 28.9359, 'eyupsultan'),
  (41.162175, 28.9215, 'eyupsultan'),
  (41.178375, 28.8783, 'eyupsultan'),
  (41.083875, 28.9413, 'eyupsultan'),
  (41.016375, 28.9521, 'fatih'),
  (41.004225, 28.9755, 'fatih'),
  (41.029875, 28.9539, 'fatih'),
  (41.017725, 28.9683, 'fatih'),
  (40.998825, 28.9377, 'fatih'),
  (41.066325, 28.9143, 'gaziosmanpasa'),
  (41.023125, 28.8693, 'gungoren'),
  (40.993425, 29.0295, 'kadikoy'),
  (40.982625, 29.0259, 'kadikoy'),
  (40.971825, 29.0457, 'kadikoy'),
  (40.967775, 29.0745, 'kadikoy'),
  (40.955625, 29.0925, 'kadikoy'),
  (41.081175, 28.9683, 'kagithane'),
  (41.098725, 28.9701, 'kagithane'),
  (40.907025, 29.1897, 'kartal'),
  (40.916475, 29.2203, 'kartal'),
  (41.000175, 28.7793, 'kucukcekmece'),
  (41.017725, 28.7595, 'kucukcekmece'),
  (41.043375, 28.7865, 'kucukcekmece'),
  (40.936725, 29.1339, 'maltepe'),
  (40.947525, 29.1519, 'maltepe'),
  (40.880025, 29.2365, 'pendik'),
  (40.901625, 29.2977, 'pendik'),
  (40.928625, 29.2797, 'pendik'),
  (40.989375, 29.2293, 'sancaktepe'),
  (41.012325, 29.2473, 'sancaktepe'),
  (41.170275, 29.0475, 'sariyer'),
  (41.087925, 29.0583, 'sariyer'),
  (41.105475, 29.0565, 'sariyer'),
  (41.135175, 29.0619, 'sariyer'),
  (41.112225, 29.0187, 'sariyer'),
  (41.237775, 29.0259, 'sariyer'),
  (41.197275, 28.9773, 'sariyer'),
  (41.075775, 28.2447, 'silivri'),
  (41.101425, 28.0989, 'silivri'),
  (41.151375, 28.1979, 'silivri'),
  (40.966425, 29.2635, 'sultanbeyli'),
  (41.109525, 28.8657, 'sultangazi'),
  (41.177025, 29.6127, 'sile'),
  (41.117625, 29.4453, 'sile'),
  (41.083875, 29.6019, 'sile'),
  (41.062275, 28.9863, 'sisli'),
  (41.070375, 28.9989, 'sisli'),
  (41.052825, 28.9917, 'sisli'),
  (40.816575, 29.3031, 'tuzla'),
  (40.851675, 29.3319, 'tuzla'),
  (40.873275, 29.3751, 'tuzla'),
  (41.012325, 29.1231, 'umraniye'),
  (41.039325, 29.1051, 'umraniye'),
  (41.023125, 29.0133, 'uskudar'),
  (41.047425, 29.0529, 'uskudar'),
  (41.019075, 29.0475, 'uskudar'),
  (41.032575, 29.0295, 'uskudar'),
  (41.073075, 29.0547, 'uskudar'),
  (40.993425, 28.9053, 'zeytinburnu'),
  (41.001525, 28.9071, 'zeytinburnu')
;
select t.eq('istemciyle aynı ilçe (' || (select count(*) from expected) || ' nokta)',
  (select string_agg(lat || ',' || lng || ' ' || district || '≠' || district_for(lat, lng), '; ') from expected where district_for(lat, lng) <> district), null::text);

-- Bilinen yerler
select t.eq('Galata Kulesi → Beyoğlu', district_for(41.0256, 28.9741), 'beyoglu');
select t.eq('Kız Kulesi kıyısı → Üsküdar', district_for(41.0233, 29.0125), 'uskudar');
select t.eq('Moda → Kadıköy', district_for(40.9836, 29.0257), 'kadikoy');
select t.eq('Sultanahmet → Fatih', district_for(41.0058, 28.9768), 'fatih');
select t.eq('Rumeli Hisarı → Sarıyer', district_for(41.0847, 29.0563), 'sariyer');
select t.eq('Anadolu Hisarı → Beykoz', district_for(41.0826, 29.0665), 'beykoz');
select t.eq('Ortaköy → Beşiktaş', district_for(41.0473, 29.027), 'besiktas');
select t.eq('Büyükada → Adalar', district_for(40.8577, 29.1197), 'adalar');

-- ---------- Görmeler ----------
insert into auth.users (id) values ('a0000000-0000-0000-0000-00000000000a'), ('b0000000-0000-0000-0000-00000000000b');
set role authenticated;
select t.login('a0000000-0000-0000-0000-00000000000a');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000c1', 'Pamuk', 'Galata', 41.0256, 28.9741);
-- istemci başka bir ilçe gönderse de sunucu kendi hesabını yazar
insert into sightings (cat_id, lat, lng, moment, district) values ('00000000-0000-0000-0000-0000000000c1', 41.0256, 28.9741, 'sleeping', 'adalar');
select t.eq('ilçe sunucuda yazılır', (select district from sightings where cat_id = '00000000-0000-0000-0000-0000000000c1'), 'beyoglu');
select t.eq('an kaydedilir', (select moment from sightings where cat_id = '00000000-0000-0000-0000-0000000000c1'), 'sleeping');
select t.eq('ilçe yuvarlanmış konumdan', (select bool_and(district = district_for(lat, lng)) from sightings), true);
select t.fails('an sonradan değiştirilemez', $$update sightings set moment = 'stairs'$$, 'permission denied');
select t.fails('30 dk içinde aynı kedi (anla da) sayılmaz',
  $$insert into sightings (cat_id, lat, lng, moment) values ('00000000-0000-0000-0000-0000000000c1', 41.0256, 28.9741, 'window')$$, 'keddy:cooldown');
insert into cats (id, name, area, lat, lng) values ('00000000-0000-0000-0000-0000000000c2', 'Duman', 'Moda', 40.9836, 29.0257);
select t.fails('bilinmeyen an olmaz',
  $$insert into sightings (cat_id, lat, lng, moment) values ('00000000-0000-0000-0000-0000000000c2', 40.9836, 29.0257, 'flying')$$, 'sightings_moment_check');
insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c2', 40.9836, 29.0257);
select t.eq('an isteğe bağlı', (select moment is null and district = 'kadikoy' from sightings where cat_id = '00000000-0000-0000-0000-0000000000c2'), true);
select t.fails('çapalar değiştirilemez', $$delete from district_anchors$$, 'permission denied');
select t.fails('çapa eklenemez', $$insert into district_anchors values ('x', 1, 41, 29)$$, 'permission denied');

-- B, A'nın anlarını göremez (RLS)
select t.login('b0000000-0000-0000-0000-00000000000b');
select t.eq('B başkasının görmelerini okuyamaz', (select count(*) from sightings), 0::bigint);

-- Misafir de an seçebilir (kartpostal hesapsız da açılır)
reset role;
insert into auth.users (id) values ('90000000-0000-0000-0000-000000000009');
set role authenticated;
select t.login('90000000-0000-0000-0000-000000000009', true);
insert into sightings (cat_id, lat, lng, moment) values ('00000000-0000-0000-0000-0000000000c2', 40.9836, 29.0257, 'water');
select t.eq('misafir an kaydeder', (select moment from sightings), 'water');

-- Ziyaretçi (anon): çapaları okur, district_for çağırır, görme ekleyemez
reset role;
set role anon;
select t.eq('anon çapaları okur', (select count(*) > 100 from district_anchors), true);
select t.eq('anon district_for çağırır', district_for(41.0256, 28.9741), 'beyoglu');
-- Yeni projelerde izin yok (permission denied); eski projelerde izin var ama RLS reddeder.
do $$ begin
  insert into sightings (cat_id, lat, lng) values ('00000000-0000-0000-0000-0000000000c2', 40.9836, 29.0257);
  raise exception 'FAIL anon görme ekleyebildi';
exception when insufficient_privilege then raise warning 'ok  anon görme ekleyemez (%)', sqlerrm;
end $$;
reset role;
select 'tamam: 0010 ilçe kartpostalları' as sonuc;
