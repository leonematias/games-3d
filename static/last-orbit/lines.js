// Stable identifiers are shared by the cast renderer, captions and shot list.
const control=script=>({speaker:'Mission Control',voice:'george',script});
const pilot=script=>({speaker:'You · Kestrel',voice:'sarah',script});
const hale=script=>({speaker:'Engineer Hale · Distress recording',voice:'harry',script});

export const lines={
  intercept:control("[serious] Kestrel, we've picked up a distress signal from the Meridian. You're the closest ship to Saturn."),
  visual:pilot("[quietly] I see her. Eight thousand people on board, and nobody's answering."),
  loop:control("[measured] Six hours now, just the same message on repeat. [pause] Listen."),
  mayday:hale("[breathless] Mayday! This is Hale in cargo bay three. We've lost gravity. The lifeboats are locked."),
  warning:hale("[whispers] I can hear it through my boots. [terrified] It's on the other side of the floor."),
  rescue:control("[urgent] Kestrel, get those three gravity relays online. That'll release the boats."),
  clearance:pilot("[uneasy] Control, the dock just opened. Did you send my clearance?"),
  answer:control("[quietly] Negative, Kestrel. [pause] Somebody on board let you in.")
};
