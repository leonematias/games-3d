import { quests } from './data.js';

// Stable casting and delivery. The renderer and the game share the exact same words.
const cast = {
  Ewa: ['alice', 'steadily'],
  Oren: ['daniel', 'quietly'],
  Hilde: ['lily', 'briskly'],
  Osric: ['daniel', 'confidently'],
  Seren: ['alice', 'warmly'],
  Iven: ['george', 'softly'],
  Mara: ['alice', 'playfully'],
  Aldous: ['george', 'wearily'],
  Rowan: ['daniel', 'earnestly'],
  Bess: ['lily', 'tenderly'],
  'Bell keeper': ['harry', 'quietly'],
};
function take(speaker, text, mood = cast[speaker][1]) {
  return { speaker, text, voice: cast[speaker][0], script: `[British accent] [${mood}] ${text}` };
}

export const lines = {
  seren: take('Seren', 'Good morning to you, sir. How can I help you?'),
  hilde: take('Hilde', 'Morning, sir. Try the weight of this blade. Forged it yesterday.'),
  osric: take('Osric', 'Welcome, sir. Shall I fit you for a coat of mail?'),
  iven: take('Iven', 'Come closer, knight. A little ward to see you safely home?'),
  mara: take('Mara', 'Morning, sir. What have you brought me this time?'),
  ewa_locked: take('Ewa', 'Fetch Bess’s boy home first. He knows the reef lights better than anyone.'),
  oren_locked: take('Oren', 'Speak with Ewa about the three lamps. We need a channel through the fog.'),
  ewa_hunt: take(
    'Ewa',
    'The lamps stand at the reef, the cloister and the choir. Clear the guards before you strike a light.',
  ),
  oren_hunt: take(
    'Oren',
    'Follow the causeway to the flooded choir. When the tide rises, step out of the breaking waves.',
  ),
  rowan_locked: take('Rowan', 'See to Aldous first. He’s been at the graves all night.'),
  bess_locked: take('Bess', 'Come back when the bell is found. There’s someone I need you to fetch.'),
  aldous_hunt: take('Aldous', 'Three captains in Briar Graves. Once they fall, look to the tomb.'),
  rowan_hunt: take('Rowan', 'Shatter both seals. The Glazier will come to defend my bell.'),
  bess_hunt: take(
    'Bess',
    'The Warden carries the key. Keep the gaolers off my boy while he opens the portal.',
  ),
  keeper_freed: take(
    'Bell keeper',
    'Tell my mother I’ll be home by dawn. I remember every note.',
    'relieved',
  ),
  keeper_home: take(
    'Bell keeper',
    'I thought I’d forget the tune, down there in the dark. It came back to me the moment I saw home.',
  ),
};

for (const { giver, story, end } of quests) {
  const id = giver.toLowerCase();
  lines[id + '_offer'] = take(giver, story);
  lines[id + '_end'] = take(giver, end, 'relieved');
}
