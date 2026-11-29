/*
 * Plima prototype: catalog data.
 *
 * Items WITHOUT a provider (provider: null) are SAMPLE listings. They show a
 * "Sample, provider needed" badge so it is obvious that a real partner still has
 * to be found. Items with provider "zatonboats" or "elaphite" are modelled on
 * real, anonymised offers (capacities, engines and "from" prices).
 * `pricePlaceholder: true` means the price and times are invented until confirmed.
 */
'use strict';

const T = (en, hr, de) => ({ en, hr, de });

const DELIVERY_POINTS = [
  { id: 'zaton', name: T('Zaton Bay', 'Zaton (zaljev)', 'Bucht von Zaton') },
  { id: 'gruz', name: T('Gruž port', 'Luka Gruž', 'Hafen Gruž') },
  { id: 'babinkuk', name: T('Babin Kuk', 'Babin Kuk', 'Babin Kuk') },
  { id: 'lapad', name: T('Lapad bay', 'Uvala Lapad', 'Bucht von Lapad') },
  { id: 'oldtown', name: T('Old Town harbour', 'Gradska luka', 'Hafen der Altstadt') },
  { id: 'cavtat', name: T('Cavtat', 'Cavtat', 'Cavtat') },
  { id: 'lopud', name: T('Lopud (Elaphites)', 'Lopud (Elafiti)', 'Lopud (Elaphiten)') },
  { id: 'sipan', name: T('Šipan (Elaphites)', 'Šipan (Elafiti)', 'Šipan (Elaphiten)') },
  { id: 'kolocep', name: T('Koločep (Elaphites)', 'Koločep (Elafiti)', 'Koločep (Elaphiten)') },
];

const CATEGORIES = [
  { id: 'boats', img: 'cruiser', name: T('Boat rental', 'Najam brodova', 'Bootsverleih'), blurb: T('From small boats to a fast catamaran', 'Od malih barki do brzog katamarana', 'Vom kleinen Boot bis zum schnellen Katamaran') },
  { id: 'tours', img: 'island', name: T('Excursions', 'Izleti', 'Ausflüge'), blurb: T('Island days, caves and sunsets', 'Otoci, špilje i zalasci sunca', 'Inseltage, Höhlen und Sonnenuntergänge') },
  { id: 'toys', img: 'jetski', name: T('Water toys', 'Vodene igračke', 'Wasserspielzeug'), blurb: T('Jet ski, SUP, kayak and tube', 'Jet ski, SUP, kajak i tube', 'Jetski, SUP, Kajak und Wasserring') },
  { id: 'equipment', img: 'snorkel', name: T('Equipment', 'Oprema', 'Ausrüstung'), blurb: T('Snorkel, fishing and cooler box', 'Snorkeling, ribolov i hladnjak', 'Schnorcheln, Angeln und Kühlbox') },
  { id: 'extras', img: 'picnic', name: T('Extras', 'Dodaci', 'Extras'), blurb: T('Skipper, picnic and transfers', 'Skiper, piknik i prijevoz', 'Skipper, Picknick und Transfers') },
];

const PROVIDERS = {
  zatonboats: { name: 'Zaton Boats' },
  elaphite: { name: 'Elaphite Tours' },
};

const ALL_POINTS = DELIVERY_POINTS.map((p) => p.id);
const BOAT_POINTS = ['zaton', 'gruz', 'babinkuk', 'oldtown', 'cavtat'];

/*
 * unit: how the price is counted: day | hour | person | flat
 * delivery: true = delivered to the guest's boat (asks for the boat name)
 * maxQty: > 1 shows a quantity field
 * departures: fixed departure time per meeting point (tours)
 * specs: { k: key, m | hp | kt | h | l | n | text }
 */
const ITEMS = [
  // ---------- Boat rental (provider: Zaton Boats) ----------
  {
    id: 'boat-retro', cat: 'boats', provider: 'zatonboats', img: 'retro', featured: true,
    unit: 'day', price: 250, from: true, capacity: 10, maxQty: 1, delivery: false, points: BOAT_POINTS,
    specs: [{ k: 'length', m: 9 }, { k: 'width', m: 2.5 }, { k: 'engine', hp: 50 }],
    includes: ['inc.safety', 'inc.briefing', 'inc.confirm'],
    name: T('Retro boat, 9 m', 'Retro brod, 9 m', 'Retro-Boot, 9 m'),
    desc: T('A classic boat with a sun canopy. Relaxed island hopping for families and small groups.',
      'Klasičan brod s tendom za sunce. Opušteno krstarenje otocima za obitelji i manje grupe.',
      'Ein klassisches Boot mit Sonnendach. Entspanntes Inselhüpfen für Familien und kleine Gruppen.'),
  },
  {
    id: 'boat-cruiser', cat: 'boats', provider: 'zatonboats', img: 'cruiser',
    unit: 'day', price: 290, from: true, capacity: 12, maxQty: 1, delivery: false, points: BOAT_POINTS,
    specs: [{ k: 'length', m: 8 }, { k: 'width', m: 2.5 }, { k: 'engine', hp: 110 }],
    includes: ['inc.safety', 'inc.briefing', 'inc.confirm'],
    name: T('Cabin boat, 8 m', 'Brod s kabinom, 8 m', 'Kajütboot, 8 m'),
    desc: T('Roomy and stable, with a strong engine for longer trips along the coast.',
      'Prostran i stabilan, s jakim motorom za dulja putovanja uz obalu.',
      'Geräumig und stabil, mit kräftigem Motor für längere Fahrten entlang der Küste.'),
  },
  {
    id: 'boat-speed5', cat: 'boats', provider: 'zatonboats', img: 'speedboat', featured: true,
    unit: 'day', price: 250, from: true, capacity: 5, maxQty: 1, delivery: false, points: BOAT_POINTS,
    specs: [{ k: 'length', m: 5 }, { k: 'width', m: 2.2 }, { k: 'engine', hp: 70 }, { k: 'licence', text: T('Skipper optional', 'Skiper po želji', 'Skipper optional') }],
    includes: ['inc.safety', 'inc.briefing', 'inc.confirm'],
    name: T('Speedboat, 5 m', 'Gliser, 5 m', 'Schnellboot, 5 m'),
    desc: T('Quick and easy to handle. Rent it with a skipper, or without one if you hold a valid boating licence.',
      'Brz i jednostavan za upravljanje. Najam sa skiperom ili bez njega ako imate važeću dozvolu za upravljanje brodom.',
      'Schnell und leicht zu steuern. Mit Skipper oder ohne, wenn Sie einen gültigen Bootsführerschein haben.'),
  },
  {
    id: 'boat-small', cat: 'boats', provider: 'zatonboats', img: 'small',
    unit: 'day', price: 150, from: true, capacity: 5, maxQty: 1, delivery: false, points: BOAT_POINTS,
    specs: [{ k: 'length', m: 5 }, { k: 'width', m: 1.5 }, { k: 'engine', hp: 5 }],
    includes: ['inc.safety', 'inc.briefing', 'inc.confirm'],
    name: T('Small boat, 5 m', 'Mala barka, 5 m', 'Kleines Boot, 5 m'),
    desc: T('A gentle, low-power boat for calm bays and short trips.',
      'Mirna barka slabijeg motora za mirne uvale i kraće izlete.',
      'Ein gemütliches Boot mit wenig Motorleistung für ruhige Buchten und kurze Ausflüge.'),
  },
  {
    id: 'boat-speed65', cat: 'boats', provider: 'zatonboats', img: 'speedboat2',
    unit: 'day', price: 390, from: true, capacity: 8, maxQty: 1, delivery: false, points: BOAT_POINTS,
    specs: [{ k: 'length', m: 6.5 }, { k: 'engine', hp: 225 }],
    includes: ['inc.safety', 'inc.briefing', 'inc.confirm'],
    name: T('Speedboat, 6.5 m', 'Gliser, 6,5 m', 'Schnellboot, 6,5 m'),
    desc: T('A powerful 225 HP speedboat for fast island trips.',
      'Snažan gliser od 225 KS za brze izlete do otoka.',
      'Ein starkes Schnellboot mit 225 PS für schnelle Inselausflüge.'),
  },
  {
    id: 'boat-cat', cat: 'boats', provider: 'zatonboats', img: 'catamaran',
    unit: 'day', price: 800, from: true, capacity: 12, maxQty: 1, delivery: false, points: BOAT_POINTS,
    specs: [{ k: 'length', m: 12 }, { k: 'width', m: 4.5 }, { k: 'speed', kt: 18 }],
    includes: ['inc.safety', 'inc.briefing', 'inc.confirm'],
    name: T('Fast catamaran, 12 m', 'Brzi katamaran, 12 m', 'Schneller Katamaran, 12 m'),
    desc: T('A spacious deck for groups and a stable ride at sea.',
      'Prostrana paluba za grupe i stabilna vožnja morem.',
      'Ein geräumiges Deck für Gruppen und eine ruhige Fahrt auf See.'),
  },

  // ---------- Excursions (provider: Elaphite Tours) ----------
  {
    id: 'tour-picnic', cat: 'tours', provider: 'elaphite', img: 'island', featured: true,
    unit: 'person', price: 40, from: false, capacity: 50, maxQty: 1, delivery: false,
    points: ['zaton', 'gruz', 'babinkuk'],
    departures: { zaton: '09:00', gruz: '09:40', babinkuk: '10:10' },
    season: { from: 4, to: 10 },
    specs: [{ k: 'duration', h: 9 }, { k: 'return', text: T('around 18:00', 'oko 18:00', 'gegen 18:00') }, { k: 'season', text: T('April to October', 'travanj do listopad', 'April bis Oktober') }],
    includes: ['inc.lunch', 'inc.drinks', 'inc.pickup', 'inc.kidsfree'],
    name: T('Three-island fish picnic', 'Riblji piknik na tri otoka', 'Fisch-Picknick auf drei Inseln'),
    desc: T('A full-day trip to Lopud, Šipan and Koločep with lunch on board and drinks all day.',
      'Cjelodnevni izlet do Lopuda, Šipana i Koločepa s ručkom na brodu i pićem tijekom cijelog dana.',
      'Ein Tagesausflug nach Lopud, Šipan und Koločep mit Mittagessen an Bord und Getränken den ganzen Tag.'),
  },
  {
    id: 'tour-cave', cat: 'tours', provider: 'elaphite', img: 'cave', pricePlaceholder: true,
    unit: 'person', price: 55, from: false, capacity: 12, maxQty: 1, delivery: false,
    points: ['oldtown', 'gruz'],
    departures: { oldtown: '10:00', gruz: '10:30' },
    specs: [{ k: 'duration', h: 4 }],
    includes: ['inc.safety', 'inc.pickup'],
    name: T('Blue Cave catamaran tour', 'Obilazak Plave špilje katamaranom', 'Katamaran-Tour zur Blauen Grotte'),
    desc: T('Caves, snorkelling and swimming stops along the coast on a catamaran.',
      'Špilje, snorkeling i kupanje uz obalu na katamaranu.',
      'Höhlen, Schnorchel- und Badestopps entlang der Küste auf einem Katamaran.'),
  },
  {
    id: 'tour-sunset', cat: 'tours', provider: 'elaphite', img: 'sunset', pricePlaceholder: true, featured: true,
    unit: 'person', price: 45, from: false, capacity: 12, maxQty: 1, delivery: false,
    points: ['oldtown', 'gruz', 'babinkuk'],
    departures: { oldtown: '18:30', gruz: '18:45', babinkuk: '18:15' },
    specs: [{ k: 'duration', h: 2.5 }],
    includes: ['inc.safety', 'inc.drinks'],
    name: T('Golden-hour sunset cruise', 'Krstarenje u zlatnom satu', 'Sonnenuntergangs-Fahrt'),
    desc: T('An evening cruise along the coast while the light turns golden.',
      'Večernje krstarenje uz obalu dok svjetlo postaje zlatno.',
      'Eine Abendfahrt entlang der Küste, wenn das Licht golden wird.'),
  },

  // ---------- Water toys (SAMPLE: provider needed) ----------
  {
    id: 'toy-jetski', cat: 'toys', provider: null, img: 'jetski', featured: true,
    unit: 'hour', price: 90, from: false, capacity: 0, maxQty: 1, delivery: true, points: ALL_POINTS,
    specs: [{ k: 'riders', n: 2 }, { k: 'licence', text: T('Licence or guide required', 'Potrebna dozvola ili vodič', 'Führerschein oder Guide nötig') }],
    includes: ['inc.lifejacket', 'inc.briefing', 'inc.delivery'],
    name: T('Jet ski', 'Jet ski', 'Jetski'),
    desc: T('For up to two riders. Delivered to your boat with a short safety briefing.',
      'Za do dvije osobe. Dostavlja se na vaš brod uz kratke sigurnosne upute.',
      'Für bis zu zwei Personen. Wird mit kurzer Sicherheitseinweisung zu Ihrem Boot gebracht.'),
  },
  {
    id: 'toy-sup', cat: 'toys', provider: null, img: 'sup', featured: true,
    unit: 'day', price: 20, from: false, capacity: 0, maxQty: 4, delivery: true, points: ALL_POINTS,
    specs: [{ k: 'riders', n: 1 }],
    includes: ['inc.lifejacket', 'inc.delivery'],
    name: T('Stand-up paddle board', 'SUP daska', 'Stand-up-Paddleboard'),
    desc: T('An inflatable board with paddle. Easy to learn, great in calm bays.',
      'Napuhavana daska s veslom. Lako se nauči, odlična za mirne uvale.',
      'Aufblasbares Board mit Paddel. Leicht zu lernen, ideal für ruhige Buchten.'),
  },
  {
    id: 'toy-kayak', cat: 'toys', provider: null, img: 'kayak',
    unit: 'day', price: 30, from: false, capacity: 0, maxQty: 4, delivery: true, points: ALL_POINTS,
    specs: [{ k: 'riders', n: 2 }],
    includes: ['inc.lifejacket', 'inc.delivery'],
    name: T('Sea kayak, double', 'Morski kajak, dvosjed', 'Seekajak, Doppelsitzer'),
    desc: T('A stable two-seater for exploring caves and coves.',
      'Stabilan dvosjed za istraživanje špilja i uvala.',
      'Ein stabiler Zweisitzer, um Höhlen und Buchten zu erkunden.'),
  },
  {
    id: 'toy-tube', cat: 'toys', provider: null, img: 'tube',
    unit: 'day', price: 40, from: false, capacity: 0, maxQty: 1, delivery: true, points: ALL_POINTS,
    specs: [{ k: 'riders', n: 3 }, { k: 'licence', text: T('Needs a boat that can tow', 'Treba brod koji može vući', 'Boot mit Zugkapazität nötig') }],
    includes: ['inc.lifejacket', 'inc.delivery'],
    name: T('Towable tube, 3 riders', 'Gumeni tube za vuču, 3 osobe', 'Wasserring zum Ziehen, 3 Personen'),
    desc: T('A fast, splashy ride behind your boat.',
      'Brza i zabavna vožnja iza vašeg broda.',
      'Eine schnelle, spritzige Fahrt hinter Ihrem Boot.'),
  },

  // ---------- Equipment (SAMPLE: provider needed) ----------
  {
    id: 'eq-snorkel', cat: 'equipment', provider: null, img: 'snorkel', featured: true,
    unit: 'day', price: 8, from: false, capacity: 0, maxQty: 8, delivery: true, points: ALL_POINTS,
    specs: [],
    includes: ['inc.parts', 'inc.delivery'],
    name: T('Snorkel set', 'Set za snorkeling', 'Schnorchelset'),
    desc: T('Mask, snorkel and fins in several sizes. Tell us the sizes in the note.',
      'Maska, disalica i peraje u više veličina. Veličine navedite u napomeni.',
      'Maske, Schnorchel und Flossen in mehreren Größen. Geben Sie die Größen im Hinweis an.'),
  },
  {
    id: 'eq-fishing', cat: 'equipment', provider: null, img: 'fishing',
    unit: 'day', price: 20, from: false, capacity: 0, maxQty: 4, delivery: true, points: ALL_POINTS,
    specs: [],
    includes: ['inc.fish', 'inc.delivery'],
    name: T('Fishing kit', 'Ribička oprema', 'Angelset'),
    desc: T('A simple rod and tackle set for fishing from the boat.',
      'Jednostavan set štapa i pribora za ribolov s broda.',
      'Ein einfaches Set aus Rute und Zubehör zum Angeln vom Boot aus.'),
  },
  {
    id: 'eq-cooler', cat: 'equipment', provider: null, img: 'cooler',
    unit: 'day', price: 12, from: false, capacity: 0, maxQty: 4, delivery: true, points: ALL_POINTS,
    specs: [{ k: 'volume', l: 40 }],
    includes: ['inc.ice', 'inc.delivery'],
    name: T('Cooler box with ice, 40 l', 'Hladnjak s ledom, 40 l', 'Kühlbox mit Eis, 40 l'),
    desc: T('Keeps drinks and food cold all day.',
      'Cijeli dan održava piće i hranu hladnima.',
      'Hält Getränke und Essen den ganzen Tag kühl.'),
  },

  // ---------- Extras (SAMPLE: provider needed) ----------
  {
    id: 'ex-skipper', cat: 'extras', provider: null, img: 'skipper',
    unit: 'day', price: 150, from: false, capacity: 0, maxQty: 1, delivery: true, points: BOAT_POINTS,
    specs: [],
    includes: ['inc.crew'],
    name: T('Skipper for the day', 'Skiper za jedan dan', 'Skipper für einen Tag'),
    desc: T('An experienced local skipper for your rented boat.',
      'Iskusan lokalni skiper za vaš iznajmljeni brod.',
      'Ein erfahrener lokaler Skipper für Ihr gemietetes Boot.'),
  },
  {
    id: 'ex-picnic', cat: 'extras', provider: null, img: 'picnic', featured: true,
    unit: 'flat', price: 65, from: false, capacity: 0, maxQty: 6, delivery: true, points: ALL_POINTS,
    specs: [],
    includes: ['inc.food', 'inc.delivery'],
    name: T('Picnic and provisions box (for 4)', 'Piknik i namirnice (za 4)', 'Picknick- und Proviantbox (für 4)'),
    desc: T('A ready-made box for four, delivered to your boat at the time you choose.',
      'Gotova kutija za četiri osobe, dostavljena na vaš brod u vrijeme koje odaberete.',
      'Eine fertige Box für vier Personen, geliefert zu Ihrem Boot zur gewünschten Zeit.'),
  },
  {
    id: 'ex-transfer', cat: 'extras', provider: null, img: 'transfer',
    unit: 'flat', price: 60, from: false, capacity: 0, maxQty: 4, delivery: true, points: ALL_POINTS,
    specs: [],
    includes: ['inc.safety'],
    name: T('Boat-to-shore transfer', 'Prijevoz brod–obala', 'Transfer Boot–Ufer'),
    desc: T('A small tender takes you from your anchored boat to the shore, one way.',
      'Mali brodić vas prevozi sa sidrenog broda do obale, u jednom smjeru.',
      'Ein kleines Beiboot bringt Sie von Ihrem vor Anker liegenden Boot ans Ufer, einfache Fahrt.'),
  },
];
