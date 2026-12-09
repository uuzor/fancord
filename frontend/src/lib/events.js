export const events = [
  {
    id: "ev-neon-lisbon",
    clubId: "neon-drift",
    title: "Glasshouse Live",
    date: "2026-12-18T20:00:00Z",
    venue: "Coliseu dos Recreios",
    city: "Lisbon",
    tag: "Tour",
    tiers: [
      { id: "general", name: "General admission", price: 28, note: "Standing, ground floor", left: 240 },
      { id: "early", name: "Early entry", price: 42, note: "Doors 30 minutes early, cloakroom", left: 60 },
      { id: "backstage", name: "Backstage", price: 95, note: "Soundcheck, laminate, merch item", left: 8 },
    ],
  },
  {
    id: "ev-hana-tokyo",
    clubId: "hana-ito",
    title: "Koi No Yume, Night One",
    date: "2026-12-20T19:00:00Z",
    venue: "Liquidroom",
    city: "Tokyo",
    tag: "Tour",
    soldOut: true,
    tiers: [
      { id: "general", name: "General admission", price: 35, note: "Standing", left: 0 },
      { id: "seated", name: "Seated balcony", price: 55, note: "Reserved seat", left: 0 },
      { id: "meet", name: "Meet and greet", price: 120, note: "Photo and signed print", left: 0 },
    ],
  },
  {
    id: "ev-paper-mcr",
    clubId: "paper-lions",
    title: "Slow Parade Tour",
    date: "2027-01-16T19:30:00Z",
    venue: "Albert Hall",
    city: "Manchester",
    tag: "Tour",
    tiers: [
      { id: "general", name: "General admission", price: 24, note: "Standing", left: 120 },
      { id: "circle", name: "Circle seated", price: 38, note: "Reserved seat, balcony", left: 40 },
      { id: "soundcheck", name: "Soundcheck access", price: 70, note: "Early entry and Q&A", left: 12 },
    ],
  },
  {
    id: "ev-static-ldn",
    clubId: "static-bloom",
    title: "Sugar Rot, headline debut",
    date: "2027-01-23T19:00:00Z",
    venue: "Village Underground",
    city: "London",
    tag: "Tour",
    tiers: [
      { id: "general", name: "General admission", price: 18, note: "Standing", left: 180 },
      { id: "balcony", name: "Balcony", price: 30, note: "Limited, seated", left: 35 },
    ],
  },
  {
    id: "ev-midnight-la",
    clubId: "midnight-circuit",
    title: "Autobahn Nights AV",
    date: "2027-02-06T20:00:00Z",
    venue: "The Wiltern",
    city: "Los Angeles",
    tag: "Tour",
    tiers: [
      { id: "general", name: "General admission", price: 45, note: "Standing", left: 320 },
      { id: "seated", name: "Reserved seated", price: 75, note: "Orchestra rows", left: 80 },
      { id: "front", name: "Front row and rig tour", price: 160, note: "First two rows, pre-show walk", left: 16 },
    ],
  },
  {
    id: "ev-vault-seoul",
    clubId: "vault-9",
    title: "Playoffs, upper bracket final",
    date: "2027-01-09T18:00:00Z",
    venue: "Vault Arena",
    city: "Seoul",
    tag: "Playoffs",
    tiers: [
      { id: "general", name: "Upper stand", price: 22, note: "Reserved seat", left: 400 },
      { id: "floor", name: "Floor", price: 40, note: "Behind the desks", left: 120 },
      { id: "courtside", name: "Player lounge", price: 85, note: "Meet the roster after the series", left: 24 },
    ],
  },
  {
    id: "ev-lnr-dub",
    clubId: "late-night-radio",
    title: "Live at Vicar Street",
    date: "2027-02-19T20:00:00Z",
    venue: "Vicar Street",
    city: "Dublin",
    tag: "Live podcast",
    tiers: [
      { id: "general", name: "General admission", price: 26, note: "Seated, unreserved", left: 220 },
      { id: "front", name: "Front section", price: 40, note: "First six rows", left: 48 },
    ],
  },
  {
    id: "ev-aster-lisbon",
    clubId: "aster-fc",
    title: "Derby day: Aster vs Real Norte",
    date: "2027-01-03T17:30:00Z",
    venue: "Estádio do Aster",
    city: "Lisbon",
    tag: "Matchday",
    tiers: [
      { id: "north", name: "North stand", price: 30, note: "Home end, unreserved", left: 900 },
      { id: "center", name: "Centre stand", price: 52, note: "Reserved seat", left: 240 },
      { id: "hospitality", name: "Hospitality", price: 120, note: "Lounge, programme, half time food", left: 40 },
    ],
  },
  {
    id: "ev-kilo-atl",
    clubId: "kilo-theory",
    title: "Half Light Tour",
    date: "2027-03-12T20:00:00Z",
    venue: "The Tabernacle",
    city: "Atlanta",
    tag: "Tour",
    tiers: [
      { id: "general", name: "General admission", price: 32, note: "Standing", left: 260 },
      { id: "balcony", name: "Balcony", price: 48, note: "Reserved seat", left: 70 },
      { id: "meet", name: "Meet and greet", price: 95, note: "Early entry, signed vinyl", left: 10 },
    ],
  },
  {
    id: "ev-halo-nyc",
    clubId: "studio-halo",
    title: "The Quiet Hours, members screening",
    date: "2027-02-11T19:00:00Z",
    venue: "Metrograph",
    city: "New York",
    tag: "Screening",
    tiers: [
      { id: "general", name: "Screening seat", price: 15, note: "Includes Q&A", left: 90 },
      { id: "plus", name: "Screening and dinner", price: 28, note: "Seat plus the studio dinner after", left: 30 },
    ],
  },
  {
    id: "ev-orchid-ams",
    clubId: "orchid-room",
    title: "New Year's Eve, Orchid 046",
    date: "2026-12-31T22:00:00Z",
    venue: "Shelter",
    city: "Amsterdam",
    tag: "Club night",
    tiers: [
      { id: "general", name: "General admission", price: 22, note: "Standing, no phones", left: 150 },
      { id: "early", name: "Early entry", price: 38, note: "In before 23:30", left: 60 },
      { id: "booth", name: "Booth for four", price: 65, note: "Per person, reserved booth", left: 12 },
    ],
  },
  {
    id: "ev-ferra-paris",
    clubId: "ferra",
    title: "Sample sale and talk",
    date: "2027-01-30T14:00:00Z",
    venue: "Le Marais Studio",
    city: "Paris",
    tag: "Studio",
    tiers: [
      { id: "general", name: "Entry", price: 12, note: "Sale first, talk at 16:00", left: 60 },
      { id: "first", name: "First pick", price: 25, note: "In an hour early, one item held", left: 20 },
    ],
  },
];

export function getEvent(id) {
  return events.find((event) => event.id === id);
}

export function eventsForClub(clubId) {
  return events.filter((event) => event.clubId === clubId).sort((a, b) => a.date.localeCompare(b.date));
}

export function upcomingEvents() {
  return [...events].sort((a, b) => a.date.localeCompare(b.date));
}

export function priceFrom(event) {
  return Math.min(...event.tiers.map((tier) => tier.price));
}

export function ticketsLeft(event) {
  return event.tiers.reduce((total, tier) => total + tier.left, 0);
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

export function formatEventDate(iso) {
  return dateFormat.format(new Date(iso));
}

export function eventDay(iso) {
  return String(new Date(iso).getUTCDate());
}

export function eventMonth(iso) {
  return monthFormat.format(new Date(iso)).toUpperCase();
}

export function formatEventTime(iso) {
  return timeFormat.format(new Date(iso));
}