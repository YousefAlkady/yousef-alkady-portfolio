// The eye is one draw call: every text character is a GL point. The vertex shader works out how bright the eye is at that
// character's spot (procedural drawing, no image), the fragment shader stamps the matching glyph from a small atlas.

/** Dark to bright. Neighbouring glyphs are cross-faded, so brightness changes never pop. */
export const RAMP = " .:-~=+*x#%@";

export const VERT = `
precision highp float;
attribute vec2 a;              // character position, eye units (eye corners at x = -1 and 1, y up)
uniform vec2 uView, uGaze;     // half size of the canvas in eye units; where the iris is
uniform float uTime, uOpen, uPupil, uCat, uBurst, uSize;
varying float vLum; varying vec3 vCol;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
const mat2 TURN = mat2(1.6, 1.2, -1.2, 1.6);               // each layer is rotated, so the noise never looks like a grid
float fbm(vec2 p){ float n = noise(p)*.5; p = TURN*p; n += noise(p)*.3; p = TURN*p; return n + noise(p)*.2; }
float box(vec2 p, vec2 b, float s){ vec2 d = smoothstep(b+s, b-s, abs(p)); return d.x*d.y; }

void main(){
  vec2 p = a;
  float n = fbm(p*vec2(7.,16.)), grain = hash(floor(p*180.));
  float ax = clamp(abs(p.x), 0., 1.);

  // lids: the inner corner sits a little lower, the arch peaks left of centre; both lids lean with the gaze
  float tilt = p.x*.07;
  float arch = pow(max(1. - pow(ax, 2.1), 0.), .8);
  float lower = tilt - .33*arch + uGaze.y*.10*arch;
  float top = tilt + (.45 + uGaze.y*.32 - p.x*.05 + uGaze.x*p.x*.10)*arch;
  float upper = mix(lower + .015, top, uOpen);
  float inside = smoothstep(-.008, .012, p.y - lower) * smoothstep(-.008, .012, upper - p.y) * step(abs(p.x), 1.);

  // eyeball
  vec2 q = p - uGaze*vec2(.42, .24) - vec2(0., .035);
  q.x /= 1. - .16*uGaze.x*uGaze.x;                         // the iris narrows as the ball turns away
  float r = length(q); vec2 d = q/max(r, .001);          // direction, not angle: no seam on the left
  float R = mix(.40, .43, uCat);
  float veins = smoothstep(.075, .0, abs(fbm(p*vec2(3.4,6.5) - uGaze*vec2(1.3,.9) + 4.) - .5));
  float smoke = fbm(p*3.4 + vec2(uTime*.12, -uTime*.07));
  float sclera = (.98 - .42*pow(ax, 3.) - .55*veins*smoothstep(-.1, .55, ax)) * mix(1., .05 + 1.25*smoothstep(.3, .75, smoke), uCat);

  float fib = noise(d*8. + r*2.2 + 20.)*.55 + noise(d*17. - r*3. + 50.)*.45;
  float k = clamp((r - uPupil)/(R - uPupil), 0., 1.);
  float irisHuman = .10 + .72*smoothstep(.36, .60, fib + .16*(1. - abs(k - .45)*2.)) ;
  irisHuman *= 1. - .8*smoothstep(.80, 1., k);             // dark ring at the rim
  float irisCat = (.66 + .06*sin(p.y*70.) + .16*(1. - k)) * (1. - .85*smoothstep(.86, 1., r/R));
  float iris = mix(irisHuman, irisCat, uCat);
  float round_ = smoothstep(-.014, .014, r - uPupil);
  float slitW = .055*(1. - pow(min(abs(q.y)/.31, 1.), 1.7)) + uPupil*.10;
  float slit = 1. - smoothstep(.012, -.012, abs(q.x) - slitW)*step(abs(q.y), .31);
  iris *= mix(round_, slit, smoothstep(.15, .85, uCat));
  float inIris = smoothstep(.012, -.012, r - R);
  float ball = mix(sclera, iris, inIris);

  // shadow cast by the upper lid, then the window reflection: it belongs to the room, so it barely moves with the eye
  ball *= mix(.35, 1., smoothstep(0., .17, upper - p.y));
  vec2 w = p - vec2(-.13, .19) - uGaze*vec2(.17, .08);
  float glint = (box(w, vec2(.078,.066), .007)) * (1. - box(w, vec2(.006,.1), .004)) * (1. - box(w, vec2(.1,.005), .004));
  ball = mix(ball, 1.05, glint*mix(.95, .6, uCat));
  ball += .55*smoothstep(.022, .0, length(q - vec2(.11, .05)))*(1. - uCat);

  // skin: lash line, crease gap, a band under the brow and the lower lid, all breaking up into loose characters
  float over = p.y - max(upper, mix(lower, top, .8)), under = lower - p.y;
  float wide = smoothstep(1.12, .72, abs(p.x));
  float crease = .05 + .035*arch;
  float hood = p.y > upper ? smoothstep(crease, crease + .03, over) * smoothstep(crease + .22, crease + .05, over) : 0.;
  float lid = (p.y > upper) ? smoothstep(.0, .02, p.y - upper)*smoothstep(crease, .0, over)*(1. - uOpen)*.6 : 0.;
  float bag = p.y < lower ? smoothstep(.0, .02, under) * smoothstep(.27*arch + .05, .02, under) : 0.;
  float skin = (hood*(.35 + .55*n) + bag*(.42 + .4*n) + lid) * wide;
  skin *= smoothstep(.20, .42, skin + (grain - .5)*.28);
  float lum = mix(skin*mix(.86, .5, uCat), ball, inside);
  float hot = inside*mix(1. - inIris, 1., glint);          // white of the eye and the reflection run to cream

  // burst: characters lift off along a curl of noise and come home again; a few keep drifting in the cat form
  float h = hash(a*91.7 + 3.1), h2 = hash(a*37.3 + 9.2);
  vec2 dir = normalize(p + vec2(h - .5, h2 - .5)*1.6 + 1e-4);
  float loose = pow(h, 3.);
  vec2 off = dir*loose*uBurst*.95 + vec2(noise(p*3. + uTime*.6) - .5, noise(p*3. - uTime*.6 + 9.) - .5)*uBurst*.35;
  float dust = step(.985, h2)*uCat;
  float ph = fract(uTime*(.05 + .07*h) + h*7.);
  off += dust*dir*ph*.55;
  lum = mix(lum, .5*sin(ph*3.14159), dust*(1. - inside));
  lum *= 1. - .35*uBurst*loose;

  lum *= .93 + .07*sin(p.y*46. - uTime*2.4);               // faint screen roll
  vec2 at = abs((p + off)/uView);
  lum *= mix(1., smoothstep(1., .82, max(at.x, at.y)), min(uBurst*4. + dust, 1.)); // loose characters fade before the edge
  vLum = clamp(lum, 0., 1.);
  vec3 dark = vec3(.55,.03,.02), red = vec3(1.,.17,.08), cream = vec3(1.,.83,.55);
  vCol = mix(dark, red, smoothstep(.03, .38, vLum));
  vCol = mix(vCol, cream, hot*smoothstep(.42, .98, vLum));
  gl_Position = vec4((p + off)/uView, 0., 1.);
  gl_PointSize = vLum < .03 ? 0. : uSize;
}`;

export const FRAG = `
precision mediump float;
uniform sampler2D uAtlas; uniform float uCount;
varying float vLum; varying vec3 vCol;
float glyph(float i){ return texture2D(uAtlas, vec2((i + gl_PointCoord.x)/uCount, gl_PointCoord.y)).a; }
void main(){
  float g = vLum*(uCount - 1.), i = floor(g);
  float m = min(mix(glyph(i), glyph(min(i + 1., uCount - 1.)), g - i)*1.35, 1.);
  if (m < .02) discard;
  gl_FragColor = vec4(vCol*m, m);
}`;
