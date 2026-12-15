// A town crossing starts a fresh expedition. Saves already inside a sanctuary
// finish that visit there. Checkpoints and cleared sentries live in the visit.
import { length, path, spur } from './trails.js';
import { questActive } from './data.js';

const site = (name, model, action, hint, rule = '') => ({ name, model, action, hint, rule });
const lands = [
  null,
  [
    [
      'The disturbed graves',
      site(
        'The open ossuary',
        'Ruins/Coffin',
        'Read the bone trail',
        'Notches on the lid mark the bowmen’s burial path.',
        'bone',
      ),
      site(
        'The silk orchard',
        'Ruins/RootArch',
        'Follow the silk trail',
        'Fresh silk catches on the headstones. The first trail you finish grants its ward.',
        'silk',
      ),
      site(
        'Gravedigger’s cairn',
        'Ruins/GraveCross',
        'Uncover the stair',
        'Both trails lead beneath the cairn. Break the rear guard to enter.',
      ),
    ],
    [
      'The captains’ watch',
      site(
        'The bone trenches',
        'Ruins/TombPillar',
        'Take the bone standard',
        'Use the burial stones as cover against the bone archers.',
        'gallery',
      ),
      site(
        'Silkwood hollow',
        'Ruins/RootBrokenRuin',
        'Cut the egg sacs',
        'The broodmother calls hatchlings. Strike her first.',
        'caller',
      ),
      site(
        'The watchfire',
        'Camp/SkullFlag',
        'Raise the stolen standards',
        'The captains rally at the barrow. Their forward watch holds this pass.',
      ),
    ],
    [
      'The apothecary’s satchel',
      site(
        'The ransacked cart',
        'Camp/SupplyWagon',
        'Search the cart',
        'A torn blue strap points toward a robber’s camp.',
      ),
      site(
        'The robber’s hide',
        'Ruins/RootArch',
        'Catch the grave robber',
        'The robber flees when wounded. Follow his tracks.',
        'thief',
      ),
      site(
        'The buried satchel',
        'Ruins/Coffin',
        'Recover the draughts',
        'Open the satchel and choose supplies before the final fight.',
        'reward',
      ),
    ],
  ],
  [
    [
      'The divided cloister',
      site(
        'Mirror gallery',
        'Ruins/CarvedArch',
        'Turn the first mirror',
        'Put a mirror pier between you and a frost caster to screen its shot.',
        'gallery',
      ),
      site(
        'The bell tower',
        'Ruins/TempleBell',
        'Break the ice wall',
        'Stand by the blue ice and draw the golem’s slam into it. Its fallen maul can finish the job.',
        'lure',
      ),
      site(
        'The crosswalk',
        'Camp/FrozenBanner',
        'Open the crosswalk',
        'Both wings meet at the nave. The first broken seal opens a return arch.',
        'crosswalk',
      ),
    ],
    [
      'The glazier’s workshop',
      site(
        'Silvering room',
        'Camp/IceLantern',
        'Align the silver lens',
        'Fight from the shelter of the mirror piers.',
        'gallery',
      ),
      site(
        'The casting floor',
        'Camp/FrozenSoldier',
        'Quench the crucible',
        'Interrupt the overseer before its next summons.',
        'caller',
      ),
      site(
        'The rime lock',
        'Ruins/CarvedArch',
        'Release the rime lock',
        'Take the unlocked passage to the Dawn Bell.',
      ),
    ],
    [
      'The lost glassblower',
      site(
        'The cold kiln',
        'Camp/PitchBrazier',
        'Relight the kiln',
        'Track a stolen case of restorative glass.',
      ),
      site(
        'Shardsmith’s bench',
        'Camp/AnvilStump',
        'Recover the glass case',
        'A sentinel guards its stolen glass.',
        'lure',
      ),
      site(
        'The annealing chamber',
        'Camp/IceLantern',
        'Unseal the glass',
        'Choose a life or mana draught.',
        'reward',
      ),
    ],
  ],
  [
    [
      'The gaol guardroom',
      site(
        'Muster yard',
        'Camp/BattleFlag',
        'Seize the duty roll',
        'The officer can call relief troops. Silence the whistle.',
        'caller',
      ),
      site(
        'The turnkey’s post',
        'Camp/QuarryBridgeWinch',
        'Claim the cell key',
        'The turnkey has the cell key. Track him if he retreats.',
        'thief',
      ),
      site(
        'The gatehouse',
        'Fort/GuardTower',
        'Unlock the inner gate',
        'Choose a route for the keeper at the next gate.',
      ),
    ],
    [
      'The escape route',
      site(
        'The furnace passage',
        'Rocks/LavaVent',
        'Vent the furnaces',
        'Fewer warders patrol here. Watch for the glowing vents.',
        'vent',
      ),
      site(
        'The prison yard',
        'Camp/SkullFlag',
        'Silence the watch',
        'The yard offers room to move. Its gaoler summons reinforcements.',
        'caller',
      ),
      site(
        'The sally port',
        'Camp/TimberGantry',
        'Mark the escape route',
        'The keeper will use the route you cleared.',
        'escape',
      ),
    ],
    [
      'The infirmary stores',
      site(
        'Burnt surgery',
        'Camp/SupplyWagon',
        'Search the surgery',
        'Find the stores ledger among the ashes.',
      ),
      site(
        'Cinder vault',
        'Rocks/LavaVent',
        'Release the vault lock',
        'The heat flashes before the vents burst.',
        'vent',
      ),
      site(
        'Dispensary',
        'Camp/PitchBrazier',
        'Take field supplies',
        'Choose draughts from the surviving shelves.',
        'reward',
      ),
    ],
  ],
  [
    [
      'The tidal approaches',
      site(
        'Reef soundings',
        'Waterfront/SeaMarker',
        'Raise the reef markers',
        'Sound the reef passage to uncover the stepping stones.',
        'reef',
      ),
      site(
        'Drowned vestry',
        'Ruins/BrokenColumn',
        'Polish the lantern',
        'This light exposes the lantern wraiths.',
        'wraith',
      ),
      site(
        'The abbey causeway',
        'Waterfront/DockPier',
        'Lower the drawspan',
        'Release the choir winch and open the crossing.',
        'causeway',
      ),
    ],
    [
      'The drowned choir',
      site(
        'West belfry',
        'Ruins/TempleBell',
        'Muffle the west bell',
        'On the Prior’s oath, silence this tower to remove the outer breakers.',
        'west',
      ),
      site(
        'East belfry',
        'Ruins/TombPillar',
        'Muffle the east bell',
        'On the Prior’s oath, silence this tower to remove the inner breakers.',
        'east',
      ),
      site(
        'The tide door',
        'Waterfront/ShipAnchor',
        'Open the tide door',
        'The drowned wardens hold the last approach.',
      ),
    ],
    [
      'The wreckers’ cache',
      site(
        'The wreck field',
        'Waterfront/ShipAnchor',
        'Trace the salvage rope',
        'The wreckers have hidden a medicine chest.',
      ),
      site(
        'Smugglers’ quay',
        'Waterfront/DockCargo',
        'Take the salvage hook',
        'Their lookout can call in tideborn reinforcements.',
        'caller',
      ),
      site(
        'The stranded cargo',
        'Camp/SupplyWagon',
        'Salvage the medicine',
        'Choose life or mana supplies for the choir.',
        'reward',
      ),
    ],
  ],
];

const relays = [
  null,
  [
    site(
      'The disturbed barrow',
      'Ruins/GravestoneBroken',
      'Read the disturbed graves',
      'Read the tracks and choose which captain to pursue first.',
      'clue',
    ),
    site(
      'The burial horn',
      'Camp/BattleFlag',
      'Sound the burial horn',
      'The stolen standards draw the surviving captains to their lord.',
      'rally',
    ),
    site(
      'The fence’s hideout',
      'Camp/SupplyWagon',
      'Take the satchel clasp',
      'Cut off the fence on the return track.',
      'thief',
    ),
  ],
  [
    site(
      'The rose mirror',
      'Ruins/CarvedArch',
      'Align the rose mirror',
      'Read the engraved sunburst and direct the beam into the dawn window.',
      'mirror',
    ),
    site(
      'The moon lens',
      'Camp/IceLantern',
      'Aim the moon lens',
      'A crescent is carved into the lens stand. Direct its light into the night window.',
      'mirror',
    ),
    site(
      'Glasswright’s ledger',
      'Camp/SupplyWagon',
      'Claim the glasswright’s mark',
      'The missing mark fits the lock on the case.',
    ),
  ],
  [
    site(
      'The locked cells',
      'Fort/MonasteryGate',
      'Try the turnkey’s key',
      'Free the scouts. They mark the route to the keeper.',
    ),
    site(
      'Refuge post',
      'Camp/HangingBanner',
      'Signal the keeper',
      'Hang the signal where the keeper can see his escape route.',
    ),
    site(
      'The surgeon’s seal',
      'Camp/AnvilStump',
      'Take the surgeon’s seal',
      'The seal opens the medicine chest.',
    ),
  ],
  [
    site(
      'The tide wheel',
      'Camp/QuarryBridgeWinch',
      'Turn the tide wheel',
      'Wind the chain to draw the drowned crossing above the tide.',
    ),
    site(
      'The bell ropes',
      'Ruins/TempleBell',
      'Release the bell ropes',
      'Free the rope from the tide door. The belfries can be silenced in either order.',
    ),
    site('The salvage crane', 'Camp/TimberGantry', 'Hoist the medicine', 'Lift the cargo from the surf.'),
  ],
];
export function startExpedition(s, zone) {
  const ferries = zone === 4 ? s.abbeyLights || 0 : 0;
  // Ewa's light still fills the vestry when Oren sends you back. The lit
  // passage is open even though each visit brings a fresh population of foes.
  return { district: 0, seals: [0, 0, 0], kills: [], ward: '', escape: '', bells: 0, ferries };
}
export const expedition = (s) => (s.zone ? s.visit?.expedition : null);
export const inDistrict = (s) => expedition(s)?.district >= 0;
export const districtName = (s) =>
  questActive(s)
    ? lands[s.zone][expedition(s).district][0]
    : ['Outer patrols', 'Inner patrols', 'Supply outpost'][expedition(s).district];
export function fieldSites(s, active) {
  const f = expedition(s),
    index = f.district,
    def = lands[s.zone][index];
  return [...def.slice(1), relays[s.zone][index]].map((it, n) => {
    if (active && s.zone === 4 && index === 1 && s.q[3] === 1 && n < 2) {
      it = {
        ...it,
        action: n ? 'Tune the east bell' : 'Tune the west bell',
        hint: 'Tune both bells to guide the beacon tenders through the flooded choir.',
        rule: 'choir',
      };
    }
    if (active && s.zone === 4 && index === 0 && s.q[4] === 1 && n < 3) {
      it = {
        ...it,
        action: ['Follow the raised markers', 'Sweep the lit vestry', 'Secure the open causeway'][n],
        hint:
          n === 1
            ? 'Ewa’s lantern is still burning. This wing can be bypassed or cleared for supplies.'
            : 'The crossing is open. Drive the new tide patrol away from the passage.',
      };
    }
    const z = -length(s.zone) * [0.28, 0.72, 0.91, index === 0 && s.zone === 1 ? 0.12 : 0.3][n];
    const x = path(s.zone, z) + (n < 2 ? spur(s.zone, z) : 0);
    return {
      ...it,
      ...(active
        ? {}
        : {
            name: ['West patrol', 'East patrol', 'Pass watch', 'Relay post'][n],
            model: 'Camp/BattleFlag',
            action: 'Secure the trail',
            hint: 'Clear the patrols to open the next trail.',
            rule: index === 2 && n === 2 ? 'reward' : '',
          }),
      x,
      z,
      fieldSite: n,
      bit: 1 << n,
    };
  });
}

export function available(s, n, active) {
  const f = expedition(s),
    bits = f.seals[f.district];
  if (bits & (1 << n)) return false;
  const clue = active && s.zone === 1 && f.district === 0;
  const routeChosen = active && s.zone === 3 && f.district === 1;
  const optionalTowers = active && s.zone === 4 && s.q[4] === 1 && f.district === 1;
  const openVestry = active && s.zone === 4 && s.q[4] === 1 && f.district === 0 && s.abbeyLights & 2;
  const wingsDone = routeChosen
    ? !!f.escape
    : optionalTowers || (openVestry ? !!(bits & 1) : (bits & 3) === 3);
  if (n === 3) return clue || wingsDone;
  if (n === 2) return wingsDone && !!(bits & 8);
  return (!clue || !!(bits & 8)) && !(routeChosen && f.escape);
}

// Patrols enter in files. A reserve group only joins after the preceding file
// falls, so a long encounter never buries the player under stacked attack tells.
export function fieldRoster(s, regular, active) {
  const f = expedition(s),
    sites = fieldSites(s, active);
  const families = [...new Map(regular.filter((e) => !e.boss).map((e) => [e.rig, e])).values()];
  const rows = [];
  for (const a of sites) {
    if (f.seals[f.district] & a.bit) continue;
    const squadSize = a.rule === 'vent' ? 3 : 4;
    let waves = f.district === 2 ? 4 : 3;
    if (a.fieldSite === 3 && s.zone !== 2) waves = 2;
    if (f.district === 2 && s.zone === 2 && a.fieldSite === 3) waves = 3;
    if (f.district === 2 && s.zone === 4) waves = 1;
    for (let w = 0; w < waves; w++)
      for (let j = 0; j < squadSize; j++) {
        const leader = w === 0 && j === 0;
        const kinds = a.rule === 'gallery' ? families.filter((e) => e.ranged) : families;
        let type = kinds[(w * 3 + j + a.fieldSite + f.district) % kinds.length];
        if (leader && a.rule === 'lure') type = families.find((e) => e.kind === 'slam') ?? type;
        if (leader && a.rule === 'caller') type = families.find((e) => e.ranged) ?? type;
        const id = 200 + f.district * 128 + a.fieldSite * 32 + w * 6 + j;
        if (f.kills.includes(id)) continue;
        const z = a.z + [2.8, -2.8, 0.6, -3.3][w] + (j % 2 ? 1.1 : -1.2);
        const x = path(s.zone, z) + (a.fieldSite < 2 ? spur(s.zone, z) : 0) + [-1.8, 1.8, -0.5, 0.6][j];
        const hp = Math.round(type.max * [1.2, 0.93, 0.79, 0.82][s.zone - 1] * (leader ? 1.55 : 1));
        rows.push({
          ...type,
          captain: false,
          id,
          x,
          z,
          hp,
          max: hp,
          field: a.fieldSite,
          wave: w,
          leader,
          rule: a.rule,
          xp: 2,
          dmg: type.dmg * 0.66,
          name:
            leader && !f.ward && ['bone', 'silk'].includes(a.rule)
              ? a.rule === 'bone'
                ? 'Captain of Bone'
                : 'Captain of Silk'
              : leader && a.rule === 'thief'
                ? s.zone === 1
                  ? 'Grave robber'
                  : 'Fleeing turnkey'
                : leader && a.rule === 'caller'
                  ? 'Watch caller'
                  : type.rig.replaceAll('-', ' '),
        });
      }
  }
  // Small patrols range along the connectors, leaving room to skirt them on a
  // fork. Their patrol captain carries field supplies, independent of the oath.
  [0.085, 0.455, 0.555, 0.825].forEach((depth, post) => {
    for (let j = 0; j < (f.district === 2 && s.zone === 4 ? 2 : f.district === 2 ? 4 : 3); j++) {
      const type = families[(post * 2 + j + f.district) % families.length];
      const id = 700 + f.district * 32 + post * 4 + j;
      if (f.kills.includes(id)) continue;
      const z = -length(s.zone) * depth + j * 1.1;
      const x = path(s.zone, z) + (j % 2 ? -1.4 : 1.5);
      const hp = Math.round(type.max * (s.zone === 1 ? 1.45 : 0.86));
      rows.push({
        ...type,
        id,
        x,
        z,
        max: hp,
        hp,
        captain: false,
        field: 4,
        patrol: post,
        home: { x, z },
        leader: j === 0,
        xp: 2,
        dmg: type.dmg * 0.63,
        name: type.rig.replaceAll('-', ' '),
      });
    }
  });
  return rows;
}
