// ECHO ATLAS: Rift Odyssey v1.2 LEAN — locked game data.
// Every number below is from the FINAL LOCK spec (archive fase-1-r2).
// Do not change a number here without updating the routes test first.

export const GAME_TITLE = 'ECHO ATLAS: Rift Odyssey';
export const GAME_VERSION = 'v1.2 LEAN';
export const TITLE_SPEC = 'ECHO ATLAS: 7 Worlds, 2 Bridges, 1 Silent Meridian';
export const LOGICAL_W = 900;
export const LOGICAL_H = 600;

export const START = { fuel: 100, energy: 36, hull: 100, time: 42 };
export const MAX = { fuel: 100, energy: 36, hull: 100 };
export const WIN_SURVEYS_NEEDED = 3;

// Worlds on the 900x600 logical atlas.
export const WORLDS = [
  { id: 'haven',   name: 'Haven',   kind: 'station', x: 95,  y: 300, r: 26, desc: 'Orbital station.' },
  { id: 'lumen',   name: 'Lumen',   kind: 'crystal', x: 290, y: 125, r: 30, resonance: 'alpha',
    desc: 'Spires of singing crystal rise out of a turquoise haze.' },
  { id: 'vesper',  name: 'Vesper',  kind: 'volcanic', x: 290, y: 475, r: 30, resonance: 'beta',
    desc: 'Lava rivers draw slow, repeating lines across black basalt.' },
  { id: 'halcyon', name: 'Halcyon', kind: 'ice',     x: 480, y: 300, r: 32, service: { fuel: 20 },
    desc: 'A frozen ocean under a bright ring. Ice-miners cache fuel here.' },
  { id: 'nereid',  name: 'Nereid',  kind: 'ocean',   x: 665, y: 125, r: 30, resonance: 'alpha', service: { fuel: 40 },
    desc: 'One endless sea. Its tides keep a rhythm nothing here explains.' },
  { id: 'orison',  name: 'Orison',  kind: 'desert',  x: 665, y: 475, r: 30, resonance: 'beta', service: { fuel: -6, energy: 12 },
    desc: 'Dunes of gold glass. Solar arrays here can recharge the ship.' },
  { id: 'veil',    name: 'The Veil', kind: 'anomaly', x: 830, y: 300, r: 34,
    desc: 'The source of the resonance network. It does not answer hails.' },
];
export const WORLD_BY_ID = Object.fromEntries(WORLDS.map((w) => [w.id, w]));
export const ORDINARY_IDS = ['lumen', 'vesper', 'halcyon', 'nereid', 'orison'];

// Routes: fuel cost, hull loss, time = ceil(fuel / 6). Two-way.
// dangerous legs offer Shielded Drift: same fuel, -6 hull, +2 time.
export const ROUTES = [
  { a: 'haven',   b: 'lumen',   fuel: 12, hull: 0 },
  { a: 'haven',   b: 'vesper',  fuel: 14, hull: 0 },
  { a: 'lumen',   b: 'halcyon', fuel: 18, hull: 0 },
  { a: 'vesper',  b: 'halcyon', fuel: 14, hull: 0 },
  { a: 'vesper',  b: 'nereid',  fuel: 20, hull: 12, dangerous: true },
  { a: 'halcyon', b: 'nereid',  fuel: 16, hull: 0 },
  { a: 'halcyon', b: 'orison',  fuel: 18, hull: 8,  dangerous: true },
  { a: 'nereid',  b: 'orison',  fuel: 12, hull: 0 },
  { a: 'orison',  b: 'veil',    fuel: 22, hull: 10, dangerous: true },
];
export const ROUTE_TIME = (fuel) => Math.ceil(fuel / 6);

// Echo Bridges: alpha Lumen<->Nereid, beta Vesper<->Orison.
export const BRIDGES = {
  alpha: { id: 'alpha', label: 'α', a: 'lumen',  b: 'nereid', needs: ['lumen', 'nereid'], fuel: 6, time: 1 },
  beta:  { id: 'beta',  label: 'β', a: 'vesper', b: 'orison', needs: ['vesper', 'orison'], fuel: 6, time: 1 },
};

// Action costs: { fuel, energy, hull, time } — negative = gain.
export const COST = {
  survey:        { fuel: 0, energy: -6, hull: 0, time: -1 },
  surveyVeil:    { fuel: 0, energy: -6, hull: 0, time: -1 },
  activate:      { fuel: 0, energy: -4, hull: 0, time: -1 },
  serviceHalcyon:{ fuel: 20, energy: 0, hull: 0, time: -1 },
  serviceNereid: { fuel: 40, energy: 0, hull: 0, time: -1 },
  serviceOrison: { fuel: -6, energy: 12, hull: 0, time: -1 },
};

export const DISCOVERIES = {
  lumen:   { title: 'Crystal Choir',  text: 'The crystal spires vibrate in pattern α — a chord held across light-years.' },
  vesper:  { title: 'Ember Archive',  text: 'Thermal pulses in the lava repeat in pattern β, like a record playing itself.' },
  halcyon: { title: 'Frozen Memory', text: 'Ice cores hold climate records a million years deep. The ring hums faintly.' },
  nereid:  { title: 'Tidal Harmonic', text: 'The whole ocean rises and falls in pattern α — the same chord as Lumen.' },
  orison:  { title: 'Glass Meridian', text: 'Glass dunes align along pattern β, a meridian drawn by something patient.' },
  veil:    { title: 'Meridian Heart', text: 'At the centre of the anomaly: the source of every resonance in the system.' },
};

export const MISSIONS = [
  { id: 'survey3', label: 'Survey 3 worlds' },
  { id: 'bridge',  label: 'Open & cross a bridge' },
  { id: 'veil',    label: 'Scan The Veil' },
  { id: 'return',  label: 'Return to Haven' },
];

// Six reference routes (archive §3): each step is
// { t:'travel', to, mode? } | { t:'survey' } | { t:'service' } |
// { t:'activate', bridge } | { t:'bridge', to }.
// NOTE on alpha: activation happens at Nereid right after its service,
// BEFORE the Orison survey — the archive's fuel-feasible order (the
// prompt's listing puts the Orison survey first, which strands the ship
// at -10 fuel; archive wins per handoff §1).
export const REFERENCE_ROUTES = {
  betaDirect: {
    label: 'β Direct', expect: { fuel: 24, energy: 8, hull: 68, time: 15, score: 920, won: true },
    steps: [
      { t: 'travel', to: 'vesper' }, { t: 'survey' },
      { t: 'travel', to: 'nereid' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'orison' }, { t: 'survey' }, { t: 'activate', bridge: 'beta' },
      { t: 'travel', to: 'veil' }, { t: 'survey' },
      { t: 'travel', to: 'orison' }, { t: 'bridge', to: 'vesper' },
      { t: 'travel', to: 'haven' },
    ],
  },
  alphaDirect: {
    label: 'α Direct', expect: { fuel: 14, energy: 2, hull: 80, time: 11, score: 914, won: true },
    steps: [
      { t: 'travel', to: 'lumen' }, { t: 'survey' },
      { t: 'travel', to: 'halcyon' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'nereid' }, { t: 'survey' }, { t: 'service' },
      { t: 'activate', bridge: 'alpha' },
      { t: 'travel', to: 'orison' }, { t: 'survey' },
      { t: 'travel', to: 'veil' }, { t: 'survey' },
      { t: 'travel', to: 'orison' }, { t: 'travel', to: 'nereid' },
      { t: 'bridge', to: 'lumen' }, { t: 'travel', to: 'haven' },
    ],
  },
  fullDirect: {
    label: 'Full Atlas Direct', expect: { fuel: 14, energy: 8, hull: 68, time: 6, score: 914, won: true },
    steps: [
      { t: 'travel', to: 'lumen' }, { t: 'survey' },
      { t: 'travel', to: 'halcyon' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'vesper' }, { t: 'survey' },
      { t: 'travel', to: 'nereid' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'orison' }, { t: 'survey' }, { t: 'service' },
      { t: 'activate', bridge: 'beta' },
      { t: 'travel', to: 'veil' }, { t: 'survey' },
      { t: 'travel', to: 'orison' }, { t: 'bridge', to: 'vesper' },
      { t: 'travel', to: 'haven' },
    ],
  },
  betaShielded: {
    label: 'β Shielded', expect: { fuel: 24, energy: 8, hull: 86, time: 9, score: 938, won: true },
    steps: [
      { t: 'travel', to: 'vesper' }, { t: 'survey' },
      { t: 'travel', to: 'nereid', mode: 'shielded' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'orison' }, { t: 'survey' }, { t: 'activate', bridge: 'beta' },
      { t: 'travel', to: 'veil', mode: 'shielded' }, { t: 'survey' },
      { t: 'travel', to: 'orison', mode: 'shielded' }, { t: 'bridge', to: 'vesper' },
      { t: 'travel', to: 'haven' },
    ],
  },
  alphaShielded: {
    label: 'α Shielded', expect: { fuel: 14, energy: 2, hull: 92, time: 7, score: 926, won: true },
    steps: [
      { t: 'travel', to: 'lumen' }, { t: 'survey' },
      { t: 'travel', to: 'halcyon' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'nereid' }, { t: 'survey' }, { t: 'service' },
      { t: 'activate', bridge: 'alpha' },
      { t: 'travel', to: 'orison' }, { t: 'survey' },
      { t: 'travel', to: 'veil', mode: 'shielded' }, { t: 'survey' },
      { t: 'travel', to: 'orison', mode: 'shielded' }, { t: 'travel', to: 'nereid' },
      { t: 'bridge', to: 'lumen' }, { t: 'travel', to: 'haven' },
    ],
  },
  fullShielded: {
    label: 'Full Atlas Shielded', expect: { fuel: 14, energy: 8, hull: 86, time: 0, score: 932, won: true },
    steps: [
      { t: 'travel', to: 'lumen' }, { t: 'survey' },
      { t: 'travel', to: 'halcyon' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'vesper' }, { t: 'survey' },
      { t: 'travel', to: 'nereid', mode: 'shielded' }, { t: 'survey' }, { t: 'service' },
      { t: 'travel', to: 'orison' }, { t: 'survey' }, { t: 'service' },
      { t: 'activate', bridge: 'beta' },
      { t: 'travel', to: 'veil', mode: 'shielded' }, { t: 'survey' },
      { t: 'travel', to: 'orison', mode: 'shielded' }, { t: 'bridge', to: 'vesper' },
      { t: 'travel', to: 'haven' },
    ],
  },
};
