import * as T from 'three';

// The captain can be loaded without constructing the entire ship and its planets.
const plane = new T.PlaneGeometry();
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 128;
const ctx = canvas.getContext('2d');
const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
gradient.addColorStop(0, '#020712df');
gradient.addColorStop(0.62, '#01031680');
gradient.addColorStop(1, '#03081700');
ctx.fillStyle = gradient;
ctx.fillRect(0, 0, 128, 128);
const map = new T.CanvasTexture(canvas);
map.colorSpace = T.SRGBColorSpace;
map.anisotropy = 4;
export const contact = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map });

export function shadow() {
  const m = new T.Mesh(plane, contact);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.021;
  m.scale.set(1.1, 0.76, 1);
  return m;
}
