import * as THREE from "three";
import { scroll } from "./scrollStore";

/** Prepares the hidden galaxy for the GPU a piece at a time (one texture or one shader pass per tick), so its first
 *  frame doesn't stop the page. Works between scrolls, or straight away once the drive-off starts. Returns a stop function. */
export function warmScene(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, root: () => THREE.Object3D | null) {
  const seen = new WeakSet<object>();
  let moved = 0;
  const onScroll = () => { moved = performance.now(); };
  const tick = () => {
    const g = root();
    if (!g || scroll.hub > 0 || (scroll.near <= 0 && performance.now() - moved < 250)) return;
    const mats: THREE.Material[] = [];
    g.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) mats.push(...[m].flat()); });
    const fresh = mats.filter((m) => !seen.has(m));
    if (fresh.length) {
      const was = g.visible;
      g.visible = true; // hidden lights would compile the wrong shader variant
      gl.compileAsync(scene, camera).catch(() => {});
      g.visible = was;
      fresh.forEach((m) => seen.add(m));
      return;
    }
    for (const m of mats) for (const t of [...Object.values(m), ...Object.values((m as THREE.ShaderMaterial).uniforms ?? {}).map((u) => u.value)]) {
      if (!(t instanceof THREE.Texture) || seen.has(t) || !t.image) continue;
      seen.add(t);
      return gl.initTexture(t);
    }
  };
  addEventListener("scroll", onScroll, { passive: true });
  const id = setInterval(tick, 60);
  return () => { clearInterval(id); removeEventListener("scroll", onScroll); };
}
