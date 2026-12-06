export const sites = [
  {
    name: 'Reed Creek',
    feature: 'Flood marks',
    note: 'Reeds caught above your shoulder. The landing is sheltered, but the waterfront plots in row 4 flood.',
    effect: 'Fast unloading · low ground',
    shore: 'Follow the reeds to the high-water mark.',
  },
  {
    name: 'The High Bank',
    feature: 'Bluff crest',
    note: 'The crest stays dry. Each day a household must help carry cargo up the steep path.',
    effect: 'Dry ground · steep haul',
    shore: 'Climb the bluff and inspect the haul path.',
  },
  {
    name: 'Fishing Bend',
    feature: 'Canoe landing',
    note: 'Deep water reaches the bank. Families already draw their canoes onto the gravel here.',
    effect: 'Deep approach · shared access',
    shore: 'Walk to the canoe landing and meet the fishing household.',
  },
];
export const buildings = {
  landing: {
    name: 'Landing',
    wood: 3,
    note: 'Unload boats and embark families. Build along the water.',
  },
  house: { name: 'House', wood: 3, note: 'A thatched home shelters three households.' },
  store: {
    name: 'Raised storehouse',
    wood: 5,
    note: 'Keeps seed and grain dry. Short journeys help rescuers.',
  },
  farm: { name: 'Farm', wood: 2, note: 'Sow two measures of seed. Farmers bring in grain at harvest.' },
  fort: {
    name: 'Wooden fort',
    wood: 6,
    note: 'Earth bank, timber stockade and a bell to call people in.',
  },
  lane: { name: 'Lane', wood: 1, note: 'A cleared route speeds rescue and unloading.' },
};
export const scenes = {
  ocean: ['I', 'August 1535', 'The Atlantic crossing', 'Inés • first pilot'],
  survey: ['I', 'February 1536', 'Before the water rises', 'Inés • first pilot'],
  walk: ['I', 'February 1536', 'Read the riverbank', 'Inés • first pilot'],
  camp: ['II', '1536', 'Six households ashore', 'Inés • first pilot'],
  freshes: ['II', '1536', 'The rising water', 'Inés • first pilot'],
  attack: ['II', '1536', 'The bell at the gate', 'Inés • first pilot'],
  escape: ['II', '1541', 'The last boat upriver', 'Inés • first pilot'],
  downriver: ['III', '1580', 'From Asunción', 'Leonor • second pilot'],
  plaza: ['III', '11 June 1580', 'A cord across the plaza', 'Leonor • second pilot'],
  town: ['III', '1580', 'Ciudad de la Trinidad', 'Leonor • second pilot'],
  timber: ['III', '1580', 'A second landing', 'Leonor • second pilot'],
  outpost: ['III', '1580', 'The willow landing', 'Leonor • second pilot'],
  return: ['III', '1580', 'The timber boat', 'Leonor • second pilot'],
  season: ['III', '1580', 'A port through the season', 'Leonor • second pilot'],
  end: ['III', 'After the harvest', 'The two foundations', 'Leonor • second pilot'],
};
export const legs = {
  ocean: [
    [65, -43, 'The straggler', 'A sister ship is falling astern.'],
    [360, 16, 'Squall line', 'A band of dark water runs under the cloud.'],
    [560, -4, 'Estuary anchorage', 'The fleet can anchor here. Take the sounding boat.'],
  ],
  survey: [
    [100, -15, 'Reed Creek'],
    [230, 16, 'The High Bank'],
    [360, -14, 'Fishing Bend'],
  ],
  freshes: [
    [150, 9, 'Grain boat'],
    [305, -8, 'Home landing'],
  ],
  escape: [
    [125, -10, 'Last ferry'],
    [260, 12, 'Paraná reach'],
    [430, -7, 'Asunción'],
  ],
  downriver: [
    [160, 10, 'Paraguay reach'],
    [315, -13, 'Old sounding'],
    [490, 8, 'Trinidad shore'],
  ],
  timber: [
    [130, -12, 'Willow channel'],
    [280, 11, 'Timber landing'],
  ],
  return: [
    [145, 11, 'Flood channel'],
    [300, -8, 'Port of Trinidad'],
  ],
};
export const passages = {
  ocean:
    'We sailed from Sanlúcar with Mendoza’s fleet. My berth is beside the lead line. He wants a passage inland. I want a chart that gets us home.',
  survey:
    'The nao stays at anchor. Take the shallow boat upriver. Sound each approach, then walk the bank before you commit the six households.',
  camp: 'Our roofs, our boats and our dinner depend on the same twelve hands. Choose where each household works before you call the day.',
  freshes:
    'The storekeeper has laid a dry cloth over the last basket of seed. The grain boat is late. The water has reached yesterday’s footprints. Take the lighter out and bring the seed home.',
  attack:
    'Querandí families had brought fish and meat. When deliveries stopped, Mendoza sent an armed expedition. Now a coalition attacks the camp. There are people at the houses and a ferry offshore.',
  escape:
    'Five years later, the order comes to leave. Take the last passengers up the Paraná and Paraguay to Asunción. The pilot’s book goes aboard with them.',
  downriver:
    'Asunción, 1580. My name is Leonor. Inés left her book in our house. Garay’s families are going downriver to found a port. I have her soundings and a different river under my keel.',
  plaza:
    'Garay proclaims the city of Trinidad at the port of Buenos Aires. Carry the survey cord across the plaza. The line on the plan crosses paths people already use.',
  town: 'A plaza gives us an address. A house, a harvest and a working landing will give us a town. Leave room for the path to the fishing bank.',
  timber:
    'The last straight timbers are upriver. Sound both reaches and establish a supply landing. Another crew can run this route once you chart it.',
  outpost:
    'We have reached the willow stand. Pick a bank for the jetty and a dry plot for the timber yard. A shorter carry leaves room for a larger load.',
  return:
    'High water has altered the return channel. Load the timber and find a safe approach to your own landing.',
  season:
    'A loaded boat has come home. Put a household on the timber route, store a harvest, and keep every family housed for three watches of the season.',
};
export const history = [
  [
    '1535–1536',
    'From Sanlúcar to the Río de la Plata',
    'Mendoza’s expedition crossed from Spain. The first camp’s precise location is disputed. The three surveyed banks are plausible reconstructions.',
    'https://buenosaires.gob.ar/gcaba_historico/cultura/patrimonio/febrero',
  ],
  [
    '1536',
    'Food, coercion and armed resistance',
    'Expedition soldier Ulrich Schmidl recalled Querandí families bringing fish and meat, a Spanish punitive expedition, hunger and a later coalition attack. His account reflects a participant’s perspective.',
    'https://www.gutenberg.org/files/20401/20401-h/20401-h.htm',
  ],
  [
    '1541',
    'Abandonment',
    'The survivors left the first settlement for Asunción. Evacuation is the historical conclusion of the first pilot’s story.',
    'https://buenosaires.gob.ar/areas/hacienda/guia_hacienda/cap_1_esp.pdf',
  ],
  [
    '1580',
    'Garay’s city',
    'Garay’s expedition came down from Asunción. On June 11 he founded Trinidad at the port of Buenos Aires, in the area of today’s Plaza de Mayo. Many settlers had been born in the Americas.',
    'https://buenosaires.gob.ar/gcaba_historico/cultura/museos/museosaavedra/exposicion-permanente/sala-saavedra',
  ],
  [
    '1580–1582',
    'Land and labor',
    'The foundation and later allotment records show how colonial authorities claimed land and Indigenous labor. Existing paths and canoe access in the game dramatize the consequences on the ground.',
    'https://cervantesvirtual.com/obra-visor/fundacion-de-la-ciudad-de-buenos-aires-con-otros-documentos-de-aquella-epoca--0/html/ff8a2996-82b1-11df-acc7-002185ce6064_2.html',
  ],
];
