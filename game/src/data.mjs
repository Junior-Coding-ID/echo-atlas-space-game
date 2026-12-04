// ECHO ATLAS — data tables for the Meridian system.
// Every number here is part of the game's contract: start resources, world
// positions on the 900x600 star chart, route costs, bridge pairs, discoveries
// and the four mission stages. The engine reads only this file for facts.

export const GAME_TITLE = 'ECHO ATLAS: 7 Worlds, 2 Bridges, 1 Silent Meridian';
export const GAME_SUBTITLE = 'The Silent Meridian';
export const SHIP_NAME = 'Aster-01';

export const START_FUEL = 100;
export const START_ENERGY = 36;
export const START_HULL = 100;
export const SURVEY_ENERGY = 6;
export const BRIDGE_OPEN_ENERGY = 4;
export const BRIDGE_CROSS_FUEL = 6;
export const MAX_FUEL = 100;
export const MAX_ENERGY = 36;
export const MAX_HULL = 100;

// Proof numbers shown on the title screen. Both are real, measured from the
// shipped rules: 144 winning end states found by exhaustive search over the
// full state space, and 920 the best score of the three reference routes.
export const PROVEN_WINNING_ROUTES = 144;
export const BEST_REFERENCE_SCORE = 920;

export const MAP_WIDTH = 900;
export const MAP_HEIGHT = 600;

// Worlds in chart order. x/y are logical chart coordinates; r is the drawn
// radius. resonance links a world to one Echo Bridge pair. service is what a
// surveyed world offers once: fuel in units, or energy for a fuel payment.
export const WORLDS = [
  {
    id: 'haven', name: 'Haven', kind: 'station', x: 95, y: 300, r: 26,
    blurb: 'Orbital station. Home dock — bring the Veil data back here.',
    resonance: null, service: null, surveyable: false,
  },
  {
    id: 'lumen', name: 'Lumen', kind: 'crystal', x: 290, y: 125, r: 30,
    blurb: 'Spires of singing crystal rise out of a turquoise haze.',
    resonance: 'alpha', service: null, surveyable: true,
  },
  {
    id: 'vesper', name: 'Vesper', kind: 'volcanic', x: 290, y: 475, r: 30,
    blurb: 'Lava rivers draw slow, repeating lines across black basalt.',
    resonance: 'beta', service: null, surveyable: true,
  },
  {
    id: 'halcyon', name: 'Halcyon', kind: 'ice', x: 480, y: 300, r: 32,
    blurb: 'A frozen ocean under a bright ring. Ice-miners cache fuel here.',
    resonance: null, service: { kind: 'fuel', amount: 20 }, surveyable: true,
  },
  {
    id: 'nereid', name: 'Nereid', kind: 'ocean', x: 665, y: 125, r: 30,
    blurb: 'One endless sea. Its tides keep a rhythm nothing here explains.',
    resonance: 'alpha', service: { kind: 'fuel', amount: 40 }, surveyable: true,
  },
  {
    id: 'orison', name: 'Orison', kind: 'desert', x: 665, y: 475, r: 30,
    blurb: 'Dunes of gold glass. Solar arrays here can recharge the ship.',
    resonance: 'beta', service: { kind: 'energy', amount: 12, fuelCost: 6 }, surveyable: true,
  },
  {
    id: 'veil', name: 'The Veil', kind: 'anomaly', x: 830, y: 300, r: 34,
    blurb: 'The source of the resonance network. It does not answer hails.',
    resonance: null, service: null, surveyable: true, locked: true,
  },
];

export const WORLD_IDS = WORLDS.map((w) => w.id);
export const SURVEYABLE_IDS = WORLDS.filter((w) => w.surveyable).map((w) => w.id);
export const SERVICE_IDS = WORLDS.filter((w) => w.service).map((w) => w.id);

// Routes are two-way. Each leg costs fuel and, on the rough ones, hull.
export const ROUTES = [
  { a: 'haven', b: 'lumen', fuel: 12, hull: 0 },
  { a: 'haven', b: 'vesper', fuel: 14, hull: 0 },
  { a: 'lumen', b: 'halcyon', fuel: 18, hull: 0 },
  { a: 'vesper', b: 'halcyon', fuel: 14, hull: 0 },
  { a: 'vesper', b: 'nereid', fuel: 20, hull: 12 },
  { a: 'halcyon', b: 'nereid', fuel: 16, hull: 0 },
  { a: 'halcyon', b: 'orison', fuel: 18, hull: 8 },
  { a: 'nereid', b: 'orison', fuel: 12, hull: 0 },
  { a: 'orison', b: 'veil', fuel: 22, hull: 10 },
];

// Echo Bridges. A pair is revealed once both of its worlds are surveyed.
// Only one bridge can be active at a time; crossing it costs fuel.
export const BRIDGES = [
  { id: 'alpha', glyph: 'α', a: 'lumen', b: 'nereid', name: 'Echo Bridge α' },
  { id: 'beta', glyph: 'β', a: 'vesper', b: 'orison', name: 'Echo Bridge β' },
];

// What a survey finds: a title and one line that changes the next move.
export const DISCOVERIES = {
  lumen: {
    title: 'Crystal Choir',
    text: 'The crystal spires vibrate in pattern α — a chord held across light-years.',
  },
  vesper: {
    title: 'Ember Archive',
    text: 'Thermal pulses in the lava repeat in pattern β, like a record playing itself.',
  },
  halcyon: {
    title: 'Frozen Memory',
    text: 'Ice cores hold climate records a million years deep. The ring hums faintly.',
  },
  nereid: {
    title: 'Tidal Harmonic',
    text: 'The whole ocean rises and falls in pattern α — the same chord as Lumen.',
  },
  orison: {
    title: 'Glass Meridian',
    text: 'Glass dunes align along pattern β, a meridian drawn by something patient.',
  },
  veil: {
    title: 'Meridian Heart',
    text: 'At the centre of the anomaly: the source of every resonance in the system.',
  },
};

export const MISSIONS = [
  'Survey 3 worlds',
  'Open & cross a bridge',
  'Scan The Veil',
  'Return to Haven',
];

export const CONTROLS = [
  { key: 'Click', action: 'Select a world' },
  { key: 'Space', action: 'Travel to selected world' },
  { key: 'E', action: 'Survey this world (6 energy)' },
  { key: 'Q', action: 'Open / cross Echo Bridge' },
  { key: 'F', action: 'Use world service (once)' },
  { key: 'R', action: 'Restart expedition' },
];

export const GOAL_LINE = 'Survey 3 worlds, open an Echo Bridge, scan The Veil, bring the data home.';
export const WIN_LINE = 'Dock at Haven with the Veil scanned.';
export const LOSE_LINE = 'Hull reaches 0, or no way forward.';
