import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Bends what lies behind an element at its edge, the way a thick piece of glass does.
 * Chromium (Android's web view too) can run an SVG displacement over the backdrop; anywhere else
 * the element keeps the plain blur from app.css. Use it on the few floating controls only: every
 * lens is redrawn as the page scrolls under it.
 */
const canBend = () =>
  typeof CSS !== 'undefined' && typeof ResizeObserver !== 'undefined' && /Chrom(e|ium)\//.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#x) blur(1px)') && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

const NS = 'http://www.w3.org/2000/svg';
let defs: SVGSVGElement | null = null;

function lens(w: number, h: number, radius: number, bezel: number): string | null {
  const id = `lens-${w}-${h}-${radius}-${bezel}`;
  if (document.getElementById(id)) return id;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const map = g.createImageData(w, h);
  const r = Math.min(radius, w / 2, h / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // How far in from the rounded edge, and which way is out.
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r);
      const qy = Math.abs(py) - (h / 2 - r);
      const corner = qx > 0 && qy > 0;
      const len = Math.hypot(qx, qy);
      const depth = corner ? r - len : r - Math.max(qx, qy);
      const nx = corner ? qx / len : qx > qy ? 1 : 0;
      const ny = corner ? qy / len : qx > qy ? 0 : 1;
      const t = Math.min(1, Math.max(0, 1 - depth / bezel));
      const bend = 1 - Math.sqrt(1 - t * t);
      const i = (y * w + x) * 4;
      map.data[i] = 128 - Math.sign(px) * nx * bend * 127;
      map.data[i + 1] = 128 - Math.sign(py) * ny * bend * 127;
      map.data[i + 2] = 128;
      map.data[i + 3] = 255;
    }
  }
  g.putImageData(map, 0, 0);
  if (!defs) {
    defs = document.createElementNS(NS, 'svg');
    defs.setAttribute('aria-hidden', 'true');
    defs.setAttribute('style', 'position:absolute;width:0;height:0');
    document.body.append(defs);
  }
  const filter = document.createElementNS(NS, 'filter');
  for (const [k, v] of Object.entries({ id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) filter.setAttribute(k, String(v));
  const image = document.createElementNS(NS, 'feImage');
  for (const [k, v] of Object.entries({ href: canvas.toDataURL(), x: 0, y: 0, width: w, height: h, result: 'map' })) image.setAttribute(k, String(v));
  const move = document.createElementNS(NS, 'feDisplacementMap');
  for (const [k, v] of Object.entries({ in: 'SourceGraphic', in2: 'map', scale: bezel * 2.4, xChannelSelector: 'R', yChannelSelector: 'G' })) move.setAttribute(k, String(v));
  filter.append(image, move);
  defs.append(filter);
  return id;
}

export function useLens<T extends HTMLElement>(bezel: number, blur: number): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !canBend()) return;
    const fit = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const id = lens(w, h, Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius)) || 0, bezel);
      if (id) el.style.backdropFilter = `blur(${blur}px) url(#${id}) saturate(1.25)`;
    };
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [bezel, blur]);
  return ref;
}
