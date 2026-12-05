// ECHO ATLAS v1.2 LEAN — deterministic screenshot driver (?shot=N).
// Stages a real gameplay state by running LEGAL actions through the same
// act() pipeline the player uses — never by writing state by hand.
// Animations are skipped (instant) except shot 3, frozen mid-bridge.
export function runShot(n, game, act) {
  const step = (action, opts) => act(action, opts || { instant: true });
  game.mode = 'play';
  game.audio.unlock();

  if (n === 1) {
    // HERO: atlas, ship, 7 worlds, 4 resources, bridge ACTIVE, log, missions.
    // β Shielded up to the bridge activation at Orison.
    step({ t: 'travel', to: 'vesper' });
    step({ t: 'survey' });
    step({ t: 'travel', to: 'nereid', mode: 'shielded' });
    step({ t: 'survey' });
    step({ t: 'service' });
    step({ t: 'travel', to: 'orison' });
    step({ t: 'survey' });
    step({ t: 'activate', bridge: 'beta' });
    game.selectWorld('orison');
    game.lastDiscoveryAt = 0;
  } else if (n === 2) {
    // DISCOVERY: close-up of Lumen mid-scan, Crystal Choir card visible.
    step({ t: 'travel', to: 'lumen' });
    act({ t: 'survey' }, { freezeAt: 0.55 });
    game.holdSurveyFx = true;
    game.mode = 'survey';
  } else if (n === 3) {
    // BRIDGE: ship mid-tunnel on a bridge that was really activated.
    step({ t: 'travel', to: 'vesper' });
    step({ t: 'survey' });
    step({ t: 'travel', to: 'nereid', mode: 'shielded' });
    step({ t: 'survey' });
    step({ t: 'service' });
    step({ t: 'travel', to: 'orison' });
    step({ t: 'survey' });
    step({ t: 'activate', bridge: 'beta' });
    step({ t: 'travel', to: 'veil', mode: 'shielded' });
    step({ t: 'survey' });
    step({ t: 'travel', to: 'orison', mode: 'shielded' });
    act({ t: 'bridge', to: 'vesper' }, { freezeAt: 0.5 });
    game.mode = 'bridge';
  } else if (n === 4) {
    // VICTORY: full β Shielded run to completion — docking + score 938.
    step({ t: 'travel', to: 'vesper' });
    step({ t: 'survey' });
    step({ t: 'travel', to: 'nereid', mode: 'shielded' });
    step({ t: 'survey' });
    step({ t: 'service' });
    step({ t: 'travel', to: 'orison' });
    step({ t: 'survey' });
    step({ t: 'activate', bridge: 'beta' });
    step({ t: 'travel', to: 'veil', mode: 'shielded' });
    step({ t: 'survey' });
    step({ t: 'travel', to: 'orison', mode: 'shielded' });
    step({ t: 'bridge', to: 'vesper' });
    step({ t: 'travel', to: 'haven' });
  }
}
