// LANTERN TIDES — counted content of the nine-island archipelago.
// Every list here is real, playable content: 9 islands, 9 beacons, 18 named
// landmarks, 12 named islanders with stories, a 12-task chart chain,
// 18 tide relics, 20 feats, 6 upgrades, 3 vehicles, 3 difficulties.

export const GAME_TITLE =
  'LANTERN TIDES: sail, ride and walk the nine-island archipelago to relight 9 beacons — ' +
  '12 chart tasks, 3 vehicles, 18 tide relics, 20 feats, 3 difficulties + free-roam';

export const WORLD = { width: 3800, height: 2600, name: 'Kepulauan Sembilan Lentera' };

/** The 9 islands. rx/ry are the coastline radii; seed wobbles the shore. */
export const ISLANDS = [
  { id: 'layar',    name: 'Pulau Layar',      cx: 620,  cy: 1900, rx: 545, ry: 355, seed: 11, biome: 'harbour',   grass: '#58a34c', deep: '#3c7a38', sand: '#ecd9a0' },
  { id: 'rumbia',   name: 'Pulau Rumbia',     cx: 1480, cy: 2080, rx: 440, ry: 300, seed: 23, biome: 'mangrove',  grass: '#4c9455', deep: '#2f6b3e', sand: '#e2cf96' },
  { id: 'batuapi',  name: 'Pulau Batu Api',   cx: 2320, cy: 1920, rx: 500, ry: 365, seed: 37, biome: 'volcano',   grass: '#7d9a4a', deep: '#55682f', sand: '#d9c08a' },
  { id: 'pasir',    name: 'Pulau Pasir Putih',cx: 3140, cy: 2060, rx: 475, ry: 305, seed: 41, biome: 'market',    grass: '#63ad52', deep: '#41803c', sand: '#f4e6b4' },
  { id: 'cermin',   name: 'Pulau Cermin',     cx: 1920, cy: 1240, rx: 580, ry: 390, seed: 53, biome: 'temple',    grass: '#55a35e', deep: '#37784a', sand: '#ead9a4' },
  { id: 'angin',    name: 'Bukit Angin',      cx: 700,  cy: 1020, rx: 475, ry: 330, seed: 67, biome: 'windhill',  grass: '#6db356', deep: '#4a8a3e', sand: '#ecd9a0' },
  { id: 'karang',   name: 'Karang Sunyi',     cx: 3080, cy: 1040, rx: 515, ry: 350, seed: 71, biome: 'reef',      grass: '#5da653', deep: '#3f7d40', sand: '#f0dfae' },
  { id: 'hujan',    name: 'Pulau Hujan',      cx: 1260, cy: 430,  rx: 540, ry: 310, seed: 83, biome: 'rainforest',grass: '#3f9150', deep: '#27663a', sand: '#e0cd94' },
  { id: 'purnama',  name: 'Pulau Purnama',    cx: 2620, cy: 430,  rx: 580, ry: 330, seed: 97, biome: 'moon',      grass: '#5b9a63', deep: '#3a7050', sand: '#eee0b0' },
];

/** One beacon per island: relighting all 9 is the heart of the game. */
export const BEACONS = [
  { id: 'beacon-layar',   island: 'layar',   name: 'Mercu Layar',        x: 330,  y: 1720, colour: '#ffb347' },
  { id: 'beacon-rumbia',  island: 'rumbia',  name: 'Mercu Rumbia',       x: 1330, y: 1960, colour: '#7fe0a8' },
  { id: 'beacon-batuapi', island: 'batuapi', name: 'Mercu Batu Api',     x: 2320, y: 1760, colour: '#ff7a59' },
  { id: 'beacon-pasir',   island: 'pasir',   name: 'Mercu Pasir Putih',  x: 3360, y: 1960, colour: '#ffd166' },
  { id: 'beacon-cermin',  island: 'cermin',  name: 'Mercu Cermin',       x: 1920, y: 1060, colour: '#8fd8ff' },
  { id: 'beacon-angin',   island: 'angin',   name: 'Mercu Bukit Angin',  x: 700,  y: 860,  colour: '#c3f584' },
  { id: 'beacon-karang',  island: 'karang',  name: 'Mercu Karang Sunyi', x: 3320, y: 900,  colour: '#f9a8d4' },
  { id: 'beacon-hujan',   island: 'hujan',   name: 'Mercu Hujan',        x: 1080, y: 330,  colour: '#6ee7c8' },
  { id: 'beacon-purnama', island: 'purnama', name: 'Mercu Purnama',      x: 2620, y: 300,  colour: '#e9d5ff' },
];

/** 18 named landmarks: harbours, markets, wonders — all labelled on the map. */
export const LANDMARKS = [
  { id: 'harbour-layar', name: 'Dermaga Layar',        kind: 'harbour',   x: 880,  y: 2080, note: 'Perahu layar berlabuh di sini' },
  { id: 'village-layar', name: 'Kampung Layar',        kind: 'village',   x: 620,  y: 1900, note: 'Rumah para penjaga lentera' },
  { id: 'boardwalk',     name: 'Jembatan Bakau',       kind: 'boardwalk', x: 1480, y: 2060, note: 'Papan kayu di atas akar bakau' },
  { id: 'volcano',       name: 'Kawah Batu Api',       kind: 'volcano',   x: 2320, y: 1880, note: 'Asap tipis, batu hangat' },
  { id: 'market-pasir',  name: 'Pasar Pasir Putih',    kind: 'market',    x: 3140, y: 2060, note: 'Beli upgrade dengan kerang' },
  { id: 'harbour-pasir', name: 'Dermaga Pasir',        kind: 'harbour',   x: 2920, y: 2240, note: 'Jalur perahu ke Karang Sunyi' },
  { id: 'temple',        name: 'Candi Cermin',         kind: 'temple',    x: 1920, y: 1260, note: 'Kolam memantulkan sembilan mercu' },
  { id: 'observatory-c', name: 'Menara Bintang',       kind: 'telescope', x: 2160, y: 1120, note: 'Peta arus digambar di sini' },
  { id: 'windmills',     name: 'Kincir Angin Tiga',    kind: 'windmill',  x: 560,  y: 980,  note: 'Menggiling sagu dan garam' },
  { id: 'stable-angin',  name: 'Kandang Kuda Angin',   kind: 'stable',    x: 860,  y: 1120, note: 'Kuda tercepat di kepulauan' },
  { id: 'lighthouse',    name: 'Menara Karang',        kind: 'lighthouse',x: 2880, y: 1080, note: 'Cahaya lama sebelum mercu' },
  { id: 'reef-garden',   name: 'Taman Karang',         kind: 'reef',      x: 3080, y: 1300, note: 'Air jernih, karang berwarna' },
  { id: 'waterfall',     name: 'Air Terjun Hujan',     kind: 'waterfall', x: 1420, y: 380,  note: 'Suara hujan yang tak pernah berhenti' },
  { id: 'rain-village',  name: 'Kampung Hujan',        kind: 'village',   x: 1200, y: 520,  note: 'Atap daun, lentera bambu' },
  { id: 'moon-gate',     name: 'Gerbang Purnama',      kind: 'gate',      x: 2620, y: 520,  note: 'Bulan penuh tepat di tengahnya' },
  { id: 'moon-harbour',  name: 'Dermaga Purnama',      kind: 'harbour',   x: 2380, y: 640,  note: 'Dermaga terakhir sebelum mercu' },
  { id: 'tide-stones',   name: 'Batu Pasang Surut',    kind: 'stones',    x: 1700, y: 1620, note: 'Batu yang menghitung pasang' },
  { id: 'shell-cove',    name: 'Teluk Kerang',         kind: 'cove',      x: 420,  y: 2140, note: 'Kerang berkilau saat surut' },
];

/** Roads on land (speed bonus) joining villages, beacons and wonders. */
export const ROADS = [
  [[880, 2080], [700, 1980], [620, 1900], [460, 1810], [330, 1720]],
  [[620, 1900], [700, 1740], [760, 1620]],
  [[1480, 2240], [1480, 2060], [1400, 1990], [1330, 1960]],
  [[2320, 2180], [2320, 2010], [2320, 1880], [2320, 1760]],
  [[2920, 2240], [3060, 2140], [3140, 2060], [3260, 2000], [3360, 1960]],
  [[1920, 1520], [1920, 1380], [1920, 1260], [1920, 1150], [1920, 1060]],
  [[1920, 1260], [2050, 1180], [2160, 1120]],
  [[700, 1260], [700, 1120], [700, 980], [700, 860]],
  [[700, 980], [560, 980]],
  [[700, 1120], [860, 1120]],
  [[3080, 1300], [3080, 1160], [3000, 1100], [2880, 1080]],
  [[3080, 1160], [3200, 1020], [3320, 900]],
  [[1200, 660], [1200, 520], [1140, 420], [1080, 330]],
  [[1200, 520], [1330, 450], [1420, 380]],
  [[2380, 640], [2500, 580], [2620, 520], [2620, 410], [2620, 300]],
];

/** Buoyed sea routes between harbours (boat speed bonus along them). */
export const SEA_ROUTES = [
  [[940, 2140], [1200, 2240], [1480, 2300]],
  [[1540, 2300], [1900, 2280], [2320, 2240]],
  [[2380, 2240], [2660, 2280], [2920, 2280]],
  [[760, 1620], [760, 1400], [720, 1300]],
  [[860, 1000], [1250, 1080], [1560, 1180]],
  [[2260, 1120], [2620, 1120], [2900, 1160]],
  [[3000, 1960], [3040, 1640], [3060, 1380]],
  [[1500, 1000], [1380, 720], [1260, 700]],
  [[2160, 1020], [2300, 800], [2380, 680]],
  [[1080, 1620], [1400, 1520], [1700, 1480]],
];

/** 12 named islanders, each with a role, a home and lines of story. */
export const NPCS = [
  { id: 'sari',   name: 'Sari',   role: 'Penjaga Dermaga Layar', x: 840,  y: 2030, colour: '#e4572e', lines: ['Arus pagi ini baik, Penjaga. Perahu layar siap di dermaga.', 'Sembilan mercu padam sejak badai besar. Nyalakan lagi, ya?', 'Ikuti pelampung emas — jalur laut lebih cepat daripada air terbuka.'] },
  { id: 'bimo',   name: 'Bimo',   role: 'Pembuat Sepeda',        x: 660,  y: 1860, colour: '#2a9d8f', lines: ['Sepedaku ringan di jalan tanah. Tekan E untuk naik.', 'Roda ringan dari Pasar Pasir membuat tanjakan terasa datar.'] },
  { id: 'nenek',  name: 'Nenek Wulan', role: 'Penjaga Lentera Tua', x: 580, y: 1940, colour: '#9b5de5', lines: ['Dulu sembilan mercu menyala seperti kalung di leher laut.', 'Relik pasang tersembunyi di tempat yang indah. Dengarkan kilainya.'] },
  { id: 'darto',  name: 'Darto',  role: 'Nelayan Bakau',         x: 1460, y: 2100, colour: '#457b9d', lines: ['Akar bakau menyimpan ikan dan rahasia.', 'Saat hujan, layar berat. Saat berangin, perahu terbang.'] },
  { id: 'laras',  name: 'Laras',  role: 'Pengamat Kawah',        x: 2280, y: 1960, colour: '#d90429', lines: ['Batu Api hanya batuk kecil. Mercunya di atas kawah.', 'Kuda kuat di lereng, sepeda cepat di jalan rata.'] },
  { id: 'putri',  name: 'Putri',  role: 'Pedagang Pasar Pasir',  x: 3120, y: 2030, colour: '#f15bb5', lines: ['Kerangmu kutukar dengan layar lebar dan lentera besar!', 'Tekan U untuk melihat upgrade-ku, di mana pun kamu berada.'] },
  { id: 'rama',   name: 'Rama',   role: 'Penjaga Candi Cermin',  x: 1900, y: 1300, colour: '#00bbf9', lines: ['Kolam candi menunjukkan mercu mana yang sudah menyala.', 'Peta arus terakhir ada di Menara Bintang, timur laut candi.'] },
  { id: 'tania',  name: 'Tania',  role: 'Kartografer Bintang',   x: 2140, y: 1150, colour: '#fee440', lines: ['Aku menggambar arus dari bintang. Ambil fragmen petaku.', 'Klik peta untuk menandai rute sendiri. M membuka peta besar.'] },
  { id: 'joko',   name: 'Joko',   role: 'Perawat Kuda Angin',    x: 850,  y: 1090, colour: '#606c38', lines: ['Kuda Angin suka jalan lurus dan angin di surainya.', 'Tekan Shift untuk berlari — tapi stamina ada batasnya.'] },
  { id: 'mila',   name: 'Mila',   role: 'Penjaga Menara Karang', x: 2900, y: 1110, colour: '#fb8500', lines: ['Karang Sunyi sunyi karena mercunya padam paling dulu.', 'Hati-hati batu karang: perahu melambat kalau menabraknya.'] },
  { id: 'hujan-boy', name: 'Rintik', role: 'Anak Kampung Hujan', x: 1220, y: 500,  colour: '#43aa8b', lines: ['Di sini hujan tiap hari, tapi air terjunnya paling indah!', 'Kunang-kunang keluar saat malam. Lentera besarmu menolong.'] },
  { id: 'candra', name: 'Candra', role: 'Penjaga Gerbang Purnama', x: 2600, y: 550, colour: '#7209b7', lines: ['Mercu Purnama menyala terakhir, seperti bulan yang sabar.', 'Kalau sembilan mercu menyala, laut akan bercerita lagi.'] },
];

/**
 * The 12-task chart chain. kind: talk | light | goto | collect.
 * Targets point at NPCs / beacons / landmarks by id; reward is shells.
 */
export const TASKS = [
  { id: 't1',  kind: 'talk',    target: 'sari',          title: 'Temui Sari di Dermaga Layar',        hint: 'Jalan ke dermaga (E untuk bicara)', reward: 6 },
  { id: 't2',  kind: 'light',   target: 'beacon-layar',  title: 'Nyalakan Mercu Layar',               hint: 'Ikuti jalan ke barat laut, tahan E di mercu', reward: 10 },
  { id: 't3',  kind: 'goto',    target: 'boardwalk',     title: 'Berlayar ke Jembatan Bakau',         hint: 'Naik perahu di dermaga, ikuti pelampung emas', reward: 10 },
  { id: 't4',  kind: 'light',   target: 'beacon-rumbia', title: 'Nyalakan Mercu Rumbia',              hint: 'Jalan papan bakau menuju mercu hijau', reward: 12 },
  { id: 't5',  kind: 'talk',    target: 'laras',         title: 'Temui Laras di kaki Batu Api',       hint: 'Berlayar ke timur, dermaga di selatan kawah', reward: 8 },
  { id: 't6',  kind: 'light',   target: 'beacon-batuapi',title: 'Nyalakan Mercu Batu Api',            hint: 'Naik jalan kawah — kuda/sepeda membantu', reward: 14 },
  { id: 't7',  kind: 'talk',    target: 'putri',         title: 'Belanja di Pasar Pasir Putih',       hint: 'Temui Putri, lalu tekan U untuk upgrade', reward: 8 },
  { id: 't8',  kind: 'light',   target: 'beacon-pasir',  title: 'Nyalakan Mercu Pasir Putih',         hint: 'Mercu emas di ujung timur pasar', reward: 14 },
  { id: 't9',  kind: 'talk',    target: 'tania',         title: 'Ambil fragmen peta dari Tania',      hint: 'Menara Bintang di Pulau Cermin', reward: 10 },
  { id: 't10', kind: 'light',   target: 'beacon-cermin', title: 'Nyalakan Mercu Cermin',              hint: 'Di atas Candi Cermin, tengah kepulauan', reward: 16 },
  { id: 't11', kind: 'light',   target: 'beacon-angin',  title: 'Nyalakan Mercu Bukit Angin',         hint: 'Kincir angin menandai jalannya', reward: 16 },
  { id: 't12', kind: 'light',   target: 'beacon-purnama',title: 'Nyalakan Mercu Purnama — yang terakhir', hint: 'Lewati Gerbang Purnama saat bulan naik', reward: 30 },
];

/** 18 tide relics hidden at beautiful places; each is worth shells+score. */
export const RELICS = [
  { id: 'r1',  name: 'Kerang Berbisik',     x: 430,  y: 2130 }, { id: 'r2',  name: 'Koin Arus Kuno',      x: 980,  y: 1760 },
  { id: 'r3',  name: 'Mutiara Bakau',       x: 1620, y: 1980 }, { id: 'r4',  name: 'Batu Api Kecil',      x: 2450, y: 1820 },
  { id: 'r5',  name: 'Gelas Pasir Emas',    x: 3260, y: 2180 }, { id: 'r6',  name: 'Cermin Saku Rama',    x: 1800, y: 1180 },
  { id: 'r7',  name: 'Bulu Kincir',         x: 480,  y: 900 },  { id: 'r8',  name: 'Karang Merah Muda',   x: 3180, y: 1240 },
  { id: 'r9',  name: 'Tetes Hujan Abadi',   x: 1500, y: 330 },  { id: 'r10', name: 'Bulan Mini Perak',    x: 2760, y: 360 },
  { id: 'r11', name: 'Peta Kulit Ikan',     x: 1700, y: 1600 }, { id: 'r12', name: 'Lentera Nelayan',     x: 1180, y: 2260 },
  { id: 'r13', name: 'Sisik Naga Laut',     x: 2680, y: 2260 }, { id: 'r14', name: 'Anak Kunci Dermaga',  x: 880,  y: 1180 },
  { id: 'r15', name: 'Bintang Jatuh',       x: 2020, y: 980 },  { id: 'r16', name: 'Garam Bintang',       x: 640,  y: 760 },
  { id: 'r17', name: 'Topeng Hujan',        x: 980,  y: 560 },  { id: 'r18', name: 'Jangkar Kecil',       x: 2960, y: 760 },
];

/** 20 feats (achievements), checked against live counters. */
export const FEATS = [
  { id: 'first-steps',  name: 'Langkah Pertama',      desc: 'Jalan 500 m' },
  { id: 'first-sail',   name: 'Layar Terkembang',     desc: 'Naik perahu pertama kali' },
  { id: 'first-ride',   name: 'Roda Berputar',        desc: 'Naik sepeda pertama kali' },
  { id: 'first-horse',  name: 'Surai Angin',          desc: 'Naik kuda pertama kali' },
  { id: 'beacon-1',     name: 'Cahaya Pertama',       desc: 'Nyalakan 1 mercu' },
  { id: 'beacon-3',     name: 'Tiga Cahaya',          desc: 'Nyalakan 3 mercu' },
  { id: 'beacon-6',     name: 'Kalung Laut',          desc: 'Nyalakan 6 mercu' },
  { id: 'beacon-9',     name: 'Sembilan Lentera',     desc: 'Nyalakan semua 9 mercu' },
  { id: 'night-light',  name: 'Penjaga Malam',        desc: 'Nyalakan mercu saat malam' },
  { id: 'relic-1',      name: 'Pemburu Relik',        desc: 'Temukan 1 relik pasang' },
  { id: 'relic-9',      name: 'Setengah Peta',        desc: 'Temukan 9 relik' },
  { id: 'relic-18',     name: 'Arsip Pasang',         desc: 'Temukan semua 18 relik' },
  { id: 'talk-6',       name: 'Sahabat Kepulauan',    desc: 'Bicara dengan 6 warga' },
  { id: 'talk-12',      name: 'Semua Kenal Kamu',     desc: 'Bicara dengan 12 warga' },
  { id: 'task-6',       name: 'Setengah Arus',        desc: 'Selesaikan 6 tugas peta' },
  { id: 'task-12',      name: 'Peta Lengkap',         desc: 'Selesaikan 12 tugas peta' },
  { id: 'storm-sail',   name: 'Berlayar di Badai',    desc: 'Berlayar saat badai petir' },
  { id: 'upgrade-1',    name: 'Peralatan Baru',       desc: 'Beli 1 upgrade' },
  { id: 'upgrade-6',    name: 'Penjaga Lengkap',      desc: 'Miliki semua 6 upgrade' },
  { id: 'explorer',     name: 'Penjelajah Sembilan',  desc: 'Kunjungi 9 pulau' },
];

/** 6 upgrades bought with shells (U panel, Putri's market stall). */
export const UPGRADES = [
  { id: 'wide-sail',    name: 'Layar Lebar',    cost: 18, desc: 'Perahu +35% cepat' },
  { id: 'light-wheels', name: 'Roda Ringan',    cost: 14, desc: 'Sepeda +35% cepat' },
  { id: 'wind-saddle',  name: 'Pelana Angin',   cost: 16, desc: 'Kuda +30% cepat, stamina awet' },
  { id: 'big-lantern',  name: 'Lentera Besar',  cost: 12, desc: 'Cahaya malam 2x lebar' },
  { id: 'chart-satchel',name: 'Tas Peta Arus',  cost: 15, desc: 'Relik terdekat ditandai di minimap' },
  { id: 'sand-shoes',   name: 'Sepatu Pasir',   cost: 10, desc: 'Jalan+renang +30%, stamina awet' },
];

/** The 3 vehicles you can mount with E (plus your own two feet). */
export const VEHICLES = {
  boat:  { id: 'boat',  name: 'Perahu Layar', speed: 395, terrain: 'water', verb: 'berlayar' },
  bike:  { id: 'bike',  name: 'Sepeda Bimo',  speed: 345, terrain: 'land',  verb: 'mengayuh' },
  horse: { id: 'horse', name: 'Kuda Angin',   speed: 435, terrain: 'land',  verb: 'berkuda' },
};

/** Parked vehicle instances waiting at harbours, villages and stables. */
export const PARKED_VEHICLES = [
  { kind: 'boat',  x: 925,  y: 2225, angle: 0.3 },  { kind: 'bike',  x: 690,  y: 1870, angle: -0.6 },
  { kind: 'boat',  x: 1490, y: 2415, angle: -1.2 }, { kind: 'boat',  x: 2315, y: 2285, angle: -1.5 },
  { kind: 'boat',  x: 2900, y: 2270, angle: -1.4 }, { kind: 'bike',  x: 3090, y: 2090, angle: 0.9 },
  { kind: 'horse', x: 835,  y: 1145, angle: 2.6 },  { kind: 'horse', x: 2260, y: 2010, angle: -1.8 },
  { kind: 'boat',  x: 1900, y: 1665, angle: 1.5 },  { kind: 'boat',  x: 3060, y: 1400, angle: -1.6 },
  { kind: 'boat',  x: 1240, y: 720,  angle: 1.4 },  { kind: 'boat',  x: 2360, y: 725,  angle: -0.7 },
  { kind: 'bike',  x: 1860, y: 1330, angle: 0.3 },  { kind: 'horse', x: 2560, y: 570,  angle: -2.2 },
];

/** 3 difficulties + free-roam: storm rate, stamina, score multiplier. */
export const DIFFICULTIES = [
  { id: 'santai',     name: 'SANTAI',     desc: 'Badai jarang, stamina awet, skor x1',   stormChance: 0.08, staminaDrain: 0.55, scoreMul: 1 },
  { id: 'penjelajah', name: 'PENJELAJAH', desc: 'Cuaca berubah, skor x1.5',              stormChance: 0.18, staminaDrain: 1,    scoreMul: 1.5 },
  { id: 'badai',      name: 'BADAI',      desc: 'Badai sering, stamina boros, skor x2.5', stormChance: 0.34, staminaDrain: 1.6,  scoreMul: 2.5 },
];

/** Weather cycle: wind helps sails, rain slows feet, storms test you. */
export const WEATHERS = [
  { id: 'cerah',  name: 'Cerah',       icon: '✦', sailMul: 1,    walkMul: 1 },
  { id: 'angin',  name: 'Berangin',    icon: '≋', sailMul: 1.35, walkMul: 1 },
  { id: 'hujan',  name: 'Hujan',       icon: '☂', sailMul: 0.9,  walkMul: 0.85 },
  { id: 'badai',  name: 'Badai Petir', icon: '⚡', sailMul: 0.7,  walkMul: 0.8 },
];

export const SCORE_FORMULA =
  'SKOR = mercu×1000 + tugas×350 + relik×150 + feat×100 + kerang×10 − menit×5 (× kesulitan)';
