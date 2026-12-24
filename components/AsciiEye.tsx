"use client";
import { useEffect, useRef, useState } from "react";
import { EyeMotion } from "@/lib/eyeMotion";
import { FRAG, RAMP, VERT } from "@/lib/eyeShader";

/** A living eye drawn with text characters. It follows the pointer, wanders on its own when left alone,
 *  and breaks apart into a slit-pupil eye when pressed. Runs only while on screen. */
export default function AsciiEye() {
  const btn = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const press = useRef<() => void>(() => {});
  const [cat, setCat] = useState(false);
  const [watching, setWatching] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cv = canvas.current!, el = btn.current!;
    const gl = cv.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) { setFailed(true); return; }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setFailed(true); return; }
    gl.useProgram(prog);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const U = { view: u("uView"), gaze: u("uGaze"), time: u("uTime"), open: u("uOpen"), pupil: u("uPupil"), cat: u("uCat"), burst: u("uBurst"), size: u("uSize") };

    // glyph atlas: one square per character
    const S = 64, sheet = document.createElement("canvas");
    sheet.width = S * RAMP.length; sheet.height = S;
    const g = sheet.getContext("2d")!;
    g.font = `bold ${S * 0.98}px ui-monospace, Consolas, Menlo, monospace`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
    [...RAMP].forEach((c, i) => g.fillText(c, (i + 0.5) * S, S * 0.54));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1f(u("uCount"), RAMP.length);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const loc = gl.getAttribLocation(prog, "a");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const eye = new EyeMotion();
    let count = 0, raf = 0, last = 0, seen = false;

    const draw = () => {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.gaze, ...eye.gaze);
      gl.uniform1f(U.time, eye.time); gl.uniform1f(U.open, eye.open); gl.uniform1f(U.pupil, eye.pupilSize);
      gl.uniform1f(U.cat, eye.cat); gl.uniform1f(U.burst, eye.burst);
      gl.drawArrays(gl.POINTS, 0, count);
    };
    const resize = () => {
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
      const vy = Math.max(0.8, (1.16 * h) / w), vx = (vy * w) / h; // whole eye always fits
      const cw = Math.max(2.6, Math.min(5, w / 300)), ch = cw * 1.5;  // character cell in CSS px
      const pts: number[] = [];
      for (let y = ch / 2; y < h; y += ch) for (let x = cw / 2; x < w; x += cw) {
        const px = (x / w * 2 - 1) * vx, py = (1 - y / h * 2) * vy;
        if (Math.abs(px) < 1.2 && Math.abs(py) < 0.8) pts.push(px, py);
      }
      count = pts.length / 2;
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
      gl.uniform2f(U.view, vx, vy); gl.uniform1f(U.size, ch * 1.12 * dpr);
      draw();
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      eye.update((now - last) / 1000); last = now;
      setCat(eye.isCat); setWatching(eye.watching); // React skips the render when the value is unchanged
      draw();
    };
    const run = () => {
      cancelAnimationFrame(raf); raf = 0;
      if (reduced.matches) { eye.settle(); draw(); }
      else if (seen) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    const move = (e: PointerEvent) => {
      if (!raf) return;
      const r = el.getBoundingClientRect(), c = (v: number) => Math.max(-1, Math.min(1, v));
      eye.look(c((e.clientX - r.left - r.width / 2) / (r.width * 0.42)), c(-(e.clientY - r.top - r.height / 2) / (r.height * 0.55)) * 0.8);
    };
    press.current = () => {
      if (reduced.matches) { eye.settle(eye.isCat ? 0 : 1); setCat(eye.isCat); draw(); }
      else eye.morph();
    };

    const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; run(); }); // several can arrive at once: the newest wins
    const ro = new ResizeObserver(resize);
    io.observe(el); ro.observe(cv);
    window.addEventListener("pointermove", move, { passive: true });
    reduced.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      window.removeEventListener("pointermove", move);
      reduced.removeEventListener("change", run);
    };
  }, []);

  if (failed) return null;
  return (
    <button ref={btn} type="button" className="eye" onClick={() => press.current()} data-cursor="it sees you"
      aria-label="Animated eye drawn with text characters. Press to change its form.">
      <canvas ref={canvas} aria-hidden="true" />
      <span className="eye-hud mono" aria-hidden="true">
        <span>{cat ? "02 / slit" : "01 / human"}</span>
        <span>{watching ? "watching you" : "on its own"}</span>
        <span>drawn in text, live</span>
        <span>press to change</span>
      </span>
    </button>
  );
}
