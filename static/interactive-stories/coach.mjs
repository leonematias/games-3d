import story from './story.json' with {type:'json'};

export function paragraphs({box, door, beats}) {
  return story.map(line=>line.replace('{box}',box).replace('{door}',door).replace('{beats}',beats));
}

const cues = {
  // Reviewed and edited GPT Audio drafts, mixed with the original cues.
  down:'Down rhymes with town.',
  dark:'Dark rhymes with park.',
  found:'Found rhymes with sound.',
  power:'Start with pow. Power.',
  cell:'Cell rhymes with bell.',
  open:'Start with the long O sound in hope. Open.',
  dock:'Dock rhymes with rock.',
  other:'Other rhymes with mother.',
  slow:'Slow rhymes with go.',
  ice:'Ice rhymes with nice.',
  orbit:'Two beats. Or, bit. Orbit.',
  cracks:'Start with cr, like in crab. Cracks.',
  veins:'Veins rhymes with trains.',
  probe:'Probe rhymes with robe.',
  europa:'Three beats. You, row, puh. Europa.',
  frozen:'Listen for froze. Frozen.',
  station:'The last part sounds like shun. Station.',
  copper:'Copper rhymes with hopper.',
  silver:'Two beats. Sil, ver. Silver.',
  enough:'The last part rhymes with tough. Enough.',
  charge:'Charge rhymes with large.',
  silent:'The first beat sounds like sigh. Silent.',
  west:'West rhymes with best.',
  east:'East rhymes with feast.',
  two:'The W is silent. Two rhymes with blue.',
  three:'Start with th as in thin. Three.',
  four:'Four rhymes with more.',
  beats:'Beats rhymes with seats.',
  visor:'Visor rhymes with riser.',
  heard:'Heard rhymes with bird.'
};

// Only words printed on this page and authored practice cues can be spoken.
export function coach(page, {practice}) {
  const words=page.toLowerCase().match(/[a-z]+/g);
  const suggestions=[];
  for(const i of practice) {
    if(!Number.isInteger(i)) continue;
    const word=words[i];
    if(!Object.hasOwn(cues,word) || suggestions.some(t=>t.word===word)) continue;
    suggestions.push({i,word,tip:'Let’s try “'+word+'”. '+cues[word]});
  }
  const clue=t=>Number(['copper','silver','east','west','two','three','four'].includes(t.word));
  return suggestions.sort((x,y)=>clue(y)-clue(x)).slice(0,2);
}
