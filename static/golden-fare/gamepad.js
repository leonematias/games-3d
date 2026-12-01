// Keep the full steering lock at the outer stop and a gentle slope near center.
function steering(axis) {
  const travel = Math.min(1, Math.max(0, (Math.abs(axis) - .13) / .87));
  return Math.sign(axis) * travel * (.45 + .55 * travel);
}

function pedal(button) {
  const value = button?.value ?? 0;
  return value > .025 ? Math.min(value, 1) : 0;
}

const neutral = Object.freeze({gas:0, brake:0, steer:0, hand:false, confirm:false, alternate:false, express:false, nitro:false, back:false, horn:false, menu:false, active:false});

export function cabGamepad() {
  const slots = new Map();
  let selected = null, state = neutral, lockNewPads = false;
  function lock(slot) {
    slot.waitForRelease = true;
    slot.hornRequiresRelease = true;
    slot.actions = 1023; // Suppress buttons already held across a transition.
  }
  function suspend() {
    lockNewPads = true;
    for (const slot of slots.values()) lock(slot);
    state = neutral;
  }
  function disconnect(index) {
    if (slots.delete(index)) lockNewPads = true;
    if (selected === index) { selected = null; state = neutral; }
  }
  // The south button that started the shift must come up before it can skid.
  function consumeConfirm() {
    const slot = slots.get(selected);
    if (slot) {
      slot.confirmHeld = true;
      slot.sample.hand = false;
    }
  }
  function poll() {
    let pads;
    try { pads = navigator.getGamepads?.(); } catch { /* Restricted or unavailable API. */ }
    // Polling also covers removal on browsers that miss the disconnect event.
    for (const [index, slot] of slots) {
      const pad = pads?.[index];
      if (!pad?.connected || pad.mapping !== 'standard' || pad.id !== slot.id) disconnect(index);
    }
    let choice = null;
    for (let i = 0; i < (pads?.length ?? 0); i++) {
      const pad = pads[i];
      if (!pad?.connected || pad.mapping !== 'standard') continue;
      let slot = slots.get(i);
      if (!slot) {
        slot = {id:pad.id, actions:0, waitForRelease:false, confirmHeld:false, sample:{...neutral}};
        if (lockNewPads) lock(slot); // Reconnection can assign a new index.
        slots.set(i, slot);
      }
      const gas = pedal(pad.buttons[7]), brake = pedal(pad.buttons[6]), steer = steering(pad.axes[0] || 0);
      const hand = !!pad.buttons[0]?.pressed, horn = !!pad.buttons[10]?.pressed;
      if (!hand) slot.confirmHeld = false;
      const actions = Number(hand) | (Number(!!pad.buttons[2]?.pressed) << 1) | (Number(!!pad.buttons[9]?.pressed) << 2) | (Number(!!pad.buttons[1]?.pressed) << 3) | (Number(!!pad.buttons[3]?.pressed) << 4) | (Number(!!pad.buttons[5]?.pressed) << 5) | (Number(!!pad.buttons[4]?.pressed) << 6) | (Number(!!pad.buttons[14]?.pressed) << 7) | (Number(!!pad.buttons[15]?.pressed) << 8) | (Number(!!pad.buttons[8]?.pressed)<<9);
      const edges = actions & ~slot.actions;
      slot.actions = actions;
      if (!gas && !brake && !steer && !hand) slot.waitForRelease = false;
      if (!horn) slot.hornRequiresRelease = false;
      const sample = slot.sample;
      sample.gas = slot.waitForRelease ? 0 : gas;
      sample.brake = slot.waitForRelease ? 0 : brake;
      sample.steer = slot.waitForRelease ? 0 : steer;
      sample.hand = !slot.waitForRelease && !slot.confirmHeld && hand;
      sample.horn = !slot.hornRequiresRelease && horn;
      sample.back = !!(edges & 8);
      sample.confirm = !!(edges & 1);
      sample.nitro = !!(edges & 32);
      sample.express = !!(edges & 16);
      sample.alternate = !!(edges & 2);
      sample.map = !!(edges & 512);
      sample.route = !!(edges & 64);
      sample.offerOne = !!(edges & 128);
      sample.offerTwo = !!(edges & 256);
      sample.menu = !!(edges & 4);
      sample.active = !!(sample.gas || sample.brake || sample.steer || sample.hand || sample.horn || edges);
      if (sample.active && (choice === null || i === selected)) choice = i;
    }
    if (choice !== null) selected = choice;
    state = slots.get(selected)?.sample ?? neutral;
    return state;
  }
  return {poll, suspend, disconnect, consumeConfirm, get state() { return state; }, get connected() { return selected !== null; }};
}
