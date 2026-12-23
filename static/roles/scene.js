/* Memory roles: a card per role that explains its retrieval rule with the numbers of a real target frame, and a 3D
   scene of the recorded camera path with the target and memory cameras. Poses, choices and intermediate values come
   from data.js, which roles_data.py replays with the release selection code on the savanna loop run. three.js loads
   when the section comes near the viewport; without WebGL the static poster stays. */
import D from "./data.js";

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.160.0";
const root = document.getElementById("roles");
const $ = (s, r = root) => r.querySelector(s);
const $$ = (s, r = root) => [...r.querySelectorAll(s)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const OBS = D.observed, N = D.path.x.length - 1, D2R = Math.PI / 180, TAN_HALF_FOV = Math.tan(35 * D2R);
const OUT_END = N - OBS + 1, BACK_END = OUT_END + N;
const MOMENTS = ["out over new terrain", "back over terrain it generated", "back in the observed part"];
const NEXT = { anchor: ["revisit", "Revisits"], revisit: ["comp", "Complementary views"], comp: ["all", "All eight"] };
const COLOR = { target: 0xff6584, anchor: 0x5b93ff, revisit: 0x45c26b, comp: 0xff9a45 };
const fmt = (n) => n.toLocaleString("en-US");
const pct = (v) => `${Math.round(v * 100)}%`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pathIndex = (j) => {
  const k = j % (2 * N);
  return k <= N ? k : 2 * N - k;
};
function poseOf(j) {
  const i = pathIndex(j), p = D.path;
  return { x: p.x[i] / 100, y: p.y[i] / 100, z: p.z[i] / 100, pitch: p.pitch[i] / 10, yaw: p.yaw[i] / 10 };
}
/* Camera axes of the release code's pose convention: forward is the rotation's third column, image right is minus
   its first column, image up its second. */
function axes({ pitch, yaw }) {
  const p = pitch * D2R, y = yaw * D2R;
  return {
    forward: [Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p)],
    up: [Math.sin(y) * Math.sin(p), Math.cos(p), Math.cos(y) * Math.sin(p)],
    right: [-Math.cos(y), 0, Math.sin(y)],
  };
}
const frameName = (j) => (j < OBS ? `observed ${j + 1}` : `frame ${fmt(j - OBS + 1)}`);
const frameSrc = (j) => `static/roles/f${j}.jpg`;
const legOf = (step) => (step <= OUT_END ? "on the way out" : step <= BACK_END ? "on the way back" : "heading out again");
function origin(j, target) {
  const a = poseOf(j), b = poseOf(target), f = axes(b).forward;
  const d = [a.x - b.x, a.y - b.y, a.z - b.z], dist = Math.hypot(...d);
  const angle = Math.acos(Math.min(1, Math.max(-1, dot3(f, axes(a).forward)))) / D2R;
  let where = "at this exact pose";
  if (dist >= 0.05 || angle >= 1) {
    where = `${dist.toFixed(1)} blocks ${dot3(d, f) < 0 ? "behind" : "ahead"}`;
    if (angle >= 5) where += `, turned ${Math.round(angle)}°`;
  }
  if (j < OBS) return `recorded ${where}`;
  const leg = legOf(j - OBS + 1);
  return `generated ${where}${leg === legOf(target - OBS + 1) ? "" : ` ${leg}`}`;
}

/* Cards */
const FACTS = {
  anchor: [["Chosen", "once, before frame 1"], ["From", "the 600 observed frames"], ["Read at", "t ≥ 500"]],
  revisit: [["Chosen", "for every frame"], ["From", "earlier frames except the last 8"], ["Read at", "every step"]],
  comp: [["Chosen", "for every frame"], ["From", "earlier frames except revisits and the last 8"], ["Read at", "t < 500"]],
};
const head = (role, title, slots) =>
  `<header class="rc-head">${role === "all" ? '<span class="rc-glyphs"><i class="glyph anchor"></i><i class="glyph revisit"></i><i class="glyph comp"></i></span>' : `<i class="glyph ${role}"></i>`}<h3>${title}</h3><span class="rc-slots">${slots}</span></header>`;
const facts = (role) => `<dl class="rc-facts">${FACTS[role].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const steps = (items) => `<ol class="rc-steps">${items.map((s) => `<li>${s}</li>`).join("")}</ol>`;
const thumb = (j, role, note, title = "") =>
  `<figure class="rc-thumb" data-role="${role}" data-frame="${j}" tabindex="0"${title ? ` title="${title}"` : ""}>`
  + `<img src="${frameSrc(j)}" width="320" height="180" alt="${cap(frameName(j))}" loading="lazy" decoding="async">`
  + `<figcaption><b>${frameName(j)}</b>${note ? `<span>${note}</span>` : ""}</figcaption></figure>`;
const nowBox = (m, body) => `<div class="rc-now"><h4>Frame ${fmt(m.step)} · ${MOMENTS[moment]}</h4>${body}</div>`;

function anchorCard() {
  const A = D.anchors, [a0, a1] = A.frames, dist = A.dist[a1];
  const blocks = A.dpos.toFixed(1);
  const tilt = poseOf(a1).pitch - poseOf(a0).pitch;
  return head("anchor", "Anchors", "2 slots") + facts("anchor")
    + '<p class="rc-lead">Two real frames that stay in memory for all 3,000 generated frames. They hold the overall look of the scene, so they are read in the high-noise half of denoising, where the layout is settled.</p>'
    + steps([
      "Start from the first observed frame.",
      "Add the observed frame farthest from it in pose space: √(Δposition² + Δpitch² + Δyaw²), in blocks and degrees.",
    ])
    + `<div class="rc-now"><h4>This rollout · same for every frame</h4><p><b>${cap(frameName(a1))}</b> is the farthest, at ${dist}: ${blocks} blocks away, turned ${A.dyaw}° and looking ${A.dpitch}° ${tilt < 0 ? "up" : "down"}. Degrees outweigh blocks, so the second anchor is the view that faces most differently.</p>`
    + `<div class="rc-thumbs">${thumb(a0, "anchor", "start")}${thumb(a1, "anchor", `farthest · ${dist}`)}</div></div>`;
}

function revisitCard(m) {
  const R = m.revisit, [p1, p2] = R.picks, n = R.pre.length, pass = R.fov.filter((v) => v >= 0.6).length;
  let text = `${pass === n ? `All ${n}` : `${pass} of ${n}`} candidates see at least 60% of the view. <b>${cap(frameName(p1.frame))}</b>, ${origin(p1.frame, m.target)}, sees ${pct(p1.gain)} of it.`;
  if (p2) {
    text += p2.gain > 0
      ? ` <b>${cap(frameName(p2.frame))}</b> adds ${pct(p2.gain)}, for ${pct(R.coverage)} in all.`
      : ` <b>${cap(frameName(p2.frame))}</b> adds nothing new and takes the second slot on the tie-breaks.`;
  }
  return head("revisit", "Revisits", "2 slots") + facts("revisit")
    + '<p class="rc-lead">Earlier frames that already show what the target frame will show. They fix its content, so they are read at every denoising step.</p>'
    + steps([
      "Take the 32 earlier frames closest in pose to the target. The last 8 are skipped: the model already sees them in its local window.",
      "Fill the target's view with points out to 30 blocks. Keep the candidates that see at least 60% of them.",
      "Twice, pick the candidate that sees the most points not yet covered. Ties go to the larger view overlap, then the closer camera ray, then the more recent frame.",
    ])
    + nowBox(m, `<p>${text}</p><div class="rc-thumbs">${R.picks.map((p, i) => thumb(p.frame, "revisit", `${i ? "+" : "sees "}${pct(p.gain)}`)).join("")}</div>`);
}

function compCard(m) {
  const C = m.comp, pass = C.overlap.filter((v) => v >= 0.3).length;
  const kept = pass === C.short.length ? `and all ${pass} see at least 30% of a reference view` : `and ${pass} see at least 30% of a reference view`;
  return head("comp", "Complementary views", "4 slots") + facts("comp")
    + '<p class="rc-lead">Earlier frames that see the same area from other poses. They add detail the revisits miss, so they are read in the low-noise half of denoising, where detail is refined.</p>'
    + steps([
      "Probe the views of the target and the revisits with a grid of points out to 30 blocks. Shortlist the frames that see the most probes, and the most probes weighted by pose difference.",
      "Keep the frames that see at least 30% of the probes of one of these views.",
      "Starting from the target and the revisits, add the kept frame farthest in pose from everything chosen, up to 4 times. Pose distance is Δposition / 30 blocks plus the angle between view directions / 180°.",
    ])
    + nowBox(m, `<p>${fmt(C.short.length)} of ${fmt(C.pool)} earlier frames make the shortlist, ${kept}. In the order they are picked, with each pick's pose distance Δ to the nearest view already chosen:</p>`
      + `<div class="rc-thumbs four">${C.picks.map((p, i) => thumb(p.frame, "comp", `${i + 1} · Δ ${p.novelty.toFixed(2)}`, `Sees ${pct(p.overlap)} of a reference view`)).join("")}</div>`);
}

function allCard(m) {
  const byFrame = (a, b) => a - b;
  const group = (role, title, frames) =>
    `<div class="rc-group" data-role="${role}"><p><i class="glyph ${role}"></i>${title}</p><div class="rc-thumbs ${frames.length > 2 ? "four" : ""}">${frames.map((j) => thumb(j, role, "")).join("")}</div></div>`;
  return head("all", "All eight", "8 slots")
    + '<p class="rc-lead">The target frame reads all eight, but not at every denoising step. The 10 high-noise steps read the anchors and revisits, the 10 low-noise steps the complementary views and revisits: 5 frames per step on average.</p>'
    + nowBox(m, group("anchor", "Anchors · t ≥ 500", D.anchors.frames)
      + group("revisit", "Revisits · every step", m.revisit.picks.map((p) => p.frame).sort(byFrame))
      + group("comp", "Complementary views · t < 500", m.comp.picks.map((p) => p.frame).sort(byFrame))
      + `<button class="rc-link" type="button">Watch frame ${fmt(m.step)} in the loop player ↑</button>`);
}

const KEYS = {
  anchor: [["k-cone", "View direction of an observed frame, brighter when farther from observed 1"]],
  revisit: [["k-cover1", "Point of the target's view seen by the first revisit"], ["k-cover2", "Added by the second"], ["k-miss", "Not covered"], ["k-cand", "Other candidates"]],
  comp: [["k-probe", "Probe of the target's view seen by complementary views, brighter when seen by more"], ["k-miss", "Seen by none"], ["k-sight", "Sight line to the probes a view sees"], ["k-cand comp", "Other shortlisted frames"]],
  all: [["k-anchor", "Anchor"], ["k-revisit", "Revisit"], ["k-comp", "Complementary view"]],
};
const BASE_KEYS = [["k-target", "Target camera with its generated frame"], ["k-obs", "Observed path"], ["k-gen", "Generated path"]];

let stage = "anchor", moment = 0, view3d = null;
const card = $("#roles-card"), stageBox = $(".roles-stage"), poster = $(".roles-poster");

function select(nextStage = stage, nextMoment = moment) {
  stage = nextStage;
  moment = nextMoment;
  $$(".roles-tabs [role=tab]").forEach((tab) => {
    const on = tab.dataset.stage === stage;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
  });
  $$(".roles-moments button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.moment) === moment)));
  const m = D.moments[moment];
  card.dataset.role = stage;
  card.setAttribute("aria-labelledby", `roles-tab-${stage}`);
  card.innerHTML = { anchor: anchorCard, revisit: revisitCard, comp: compCard, all: allCard }[stage](m)
    + (NEXT[stage] ? `<button class="rc-next" type="button" data-go="${NEXT[stage][0]}">Next: ${NEXT[stage][1]} <span aria-hidden="true">→</span></button>` : "");
  $(".roles-key").innerHTML = [...BASE_KEYS, ...KEYS[stage]].map(([cls, text]) => `<li><i class="${cls}"></i>${text}</li>`).join("");
  if (view3d) view3d.show(stage, moment);
  else poster.src = `static/roles/poster-${stage}.jpg`;
}

$$(".roles-tabs [role=tab]").forEach((tab, i, tabs) => {
  tab.addEventListener("click", () => select(tab.dataset.stage));
  tab.addEventListener("keydown", (event) => {
    const k = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }[event.key];
    if (k === undefined) return;
    event.preventDefault();
    const next = tabs[(i + k + tabs.length) % tabs.length];
    next.focus();
    select(next.dataset.stage);
  });
});
$$(".roles-moments button").forEach((b) => b.addEventListener("click", () => select(stage, Number(b.dataset.moment))));
card.addEventListener("click", (event) => {
  const go = event.target.closest("[data-go]");
  if (go) {
    select(go.dataset.go);
    $(`#roles-tab-${go.dataset.go}`).focus({ preventScroll: true });
  }
  if (event.target.closest(".rc-link")) {
    document.dispatchEvent(new CustomEvent("loop:seek", { detail: { clip: D.clip, frame: D.moments[moment].step } }));
  }
});
const hoverThumb = (event) => {
  const figure = event.target.closest(".rc-thumb");
  if (view3d) view3d.hot(figure && event.type !== "pointerout" && event.type !== "focusout" ? Number(figure.dataset.frame) : null);
};
["pointerover", "pointerout", "focusin", "focusout"].forEach((type) => card.addEventListener(type, hoverThumb));
select();

/* 3D scene */
async function create3D() {
  let T, OrbitControls, Line2;
  try {
    [T, { OrbitControls }, { Line2 }] = await Promise.all([
      import(`${THREE_URL}/+esm`),
      import(`${THREE_URL}/examples/jsm/controls/OrbitControls.js/+esm`),
      import(`${THREE_URL}/examples/jsm/lines/Line2.js/+esm`),
    ]);
  } catch {
    return null;
  }
  const canvas = $("canvas", stageBox);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  const BG = 0x0b0d12;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(BG);
  const scene = new T.Scene();
  scene.fog = new T.Fog(BG, 40, 130);
  const camera = new T.PerspectiveCamera(36, 1, 0.05, 600);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.65, zoomSpeed: 0.8, minDistance: 1.5, maxDistance: 160, maxPolarAngle: 86 * D2R });
  controls.touches = { ONE: null, TWO: T.TOUCH.DOLLY_ROTATE };
  canvas.style.touchAction = "pan-y";
  // Plain wheel scrolls the page; ctrl or cmd + wheel (and trackpad pinch) zooms.
  stageBox.addEventListener("wheel", (event) => { if (!event.ctrlKey && !event.metaKey) event.stopPropagation(); }, { capture: true });

  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const lines = [], labels = [], layers = {};
  let needs = true;

  function fatLine(points, color, width, { dash = 0, opacity = 1 } = {}) {
    const line = new Line2();
    line.geometry.setPositions(points.flatMap((p) => [p.x, p.y, p.z]));
    const m = line.material;
    m.color.set(color);
    m.linewidth = width;
    m.fog = true;
    if (dash) {
      m.dashed = true;
      m.dashSize = dash;
      m.gapSize = dash * 0.75;
      line.computeLineDistances();
    }
    if (opacity < 1) Object.assign(m, { transparent: true, opacity, depthWrite: false });
    lines.push(line);
    return line;
  }

  const loader = new T.TextureLoader(), textures = new Map();
  function texture(j) {
    if (!textures.has(j)) {
      const t = loader.load(frameSrc(j), () => { needs = true; });
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      textures.set(j, t);
    }
    return textures.get(j);
  }

  const P = D.path;
  const pathPts = P.x.map((_, i) => V3(P.x[i] / 100, P.y[i] / 100, P.z[i] / 100));
  const groundY = Math.min(...P.y) / 100 - 1.62;
  const mid = new T.Box3().setFromPoints(pathPts).getCenter(new T.Vector3());
  const SPHERE = new T.SphereGeometry(1, 16, 12);

  function frustum(j, color, depth, width) {
    const pose = poseOf(j), ax = axes(pose);
    const apex = V3(pose.x, pose.y, pose.z), f = V3(...ax.forward), u = V3(...ax.up), r = V3(...ax.right);
    const hh = depth * TAN_HALF_FOV, hw = (hh * 16) / 9, c = apex.clone().addScaledVector(f, depth);
    const corner = (a, b) => c.clone().addScaledVector(u, a * hh).addScaledVector(r, b * hw);
    const tl = corner(1, -1), tr = corner(1, 1), br = corner(-1, 1), bl = corner(-1, -1);
    const group = new T.Group();
    const line = fatLine([tl, tr, br, bl, tl, apex, tr, apex, br, apex, bl], color, width);
    const plane = new T.PlaneGeometry(2 * hw, 2 * hh);
    const front = new T.Mesh(plane, new T.MeshBasicMaterial({ map: texture(j) }));
    const back = new T.Mesh(plane, new T.MeshBasicMaterial({ color, side: T.BackSide, transparent: true, opacity: 0.32, depthWrite: false }));
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r, u, f.clone().negate()));
    for (const mesh of [front, back]) {
      mesh.position.copy(c);
      mesh.quaternion.copy(q);
      mesh.userData.j = j;
    }
    const tip = new T.Mesh(SPHERE, new T.MeshBasicMaterial({ color }));
    tip.position.copy(apex);
    tip.scale.setScalar(0.04 + depth * 0.03);
    const drop = fatLine([apex, V3(apex.x, groundY, apex.z)], color, 1, { opacity: 0.25 });
    group.add(line, front, back, tip, drop);
    return { group, j, line, width, planes: [front, back], apex, corners: [tl, tr, br, bl] };
  }

  function viewCone(pose) {
    const ax = axes(pose), apex = V3(pose.x, pose.y, pose.z), f = V3(...ax.forward), u = V3(...ax.up), r = V3(...ax.right);
    const hh = TAN_HALF_FOV, hw = (hh * 16) / 9;
    const ray = (a, b) => apex.clone().add(f.clone().addScaledVector(u, a * hh).addScaledVector(r, b * hw).setLength(30));
    const tl = ray(1, -1), tr = ray(1, 1), br = ray(-1, 1), bl = ray(-1, -1);
    return fatLine([tl, tr, br, bl, tl, apex, tr, apex, br, apex, bl], COLOR.target, 1, { opacity: 0.3 });
  }

  const DOT = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.6, "rgba(255,255,255,1)");
    grad.addColorStop(0.8, "rgba(255,255,255,.3)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  function cloud(rel, origin3, colorOf, size) {
    const count = rel.length / 3, pos = new Float32Array(rel.length), col = new Float32Array(rel.length), c = new T.Color();
    for (let i = 0; i < count; i++) {
      pos[3 * i] = origin3.x + rel[3 * i] / 10;
      pos[3 * i + 1] = origin3.y + rel[3 * i + 1] / 10;
      pos[3 * i + 2] = origin3.z + rel[3 * i + 2] / 10;
      c.set(colorOf(i));
      col.set([c.r, c.g, c.b], 3 * i);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    return new T.Points(g, new T.PointsMaterial({ size, vertexColors: true, map: DOT, transparent: true, depthWrite: false, alphaTest: 0.05 }));
  }
  function markers(frames, color, size) {
    const mesh = new T.InstancedMesh(SPHERE, new T.MeshBasicMaterial({ color }), Math.max(1, frames.length));
    const m = new T.Matrix4();
    frames.forEach((j, i) => {
      const p = poseOf(j);
      mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(p.x, p.y, p.z));
    });
    mesh.count = frames.length;
    return mesh;
  }

  const labelBox = $(".roles-labels", stageBox);
  function label(html, pos, cls, j = null) {
    const el = document.createElement("span");
    el.className = `rl ${cls}`;
    el.innerHTML = html;
    el.hidden = true;
    labelBox.append(el);
    const item = { el, pos, j, w: 0, h: 0, on: false };
    labels.push(item);
    return item;
  }
  function layer(key) {
    const group = new T.Group();
    group.visible = false;
    scene.add(group);
    return (layers[key] = { group, labels: [], frustums: [] });
  }
  const glyph = (role) => `<i class="glyph ${role}"></i>`;
  function addFrustum(L, j, role, text = frameName(j), { depth = 0.95, width = 2.2, opacity = 1 } = {}) {
    const fr = frustum(j, COLOR[role], depth, width);
    if (opacity < 1) {
      fr.group.traverse((o) => {
        if (o.material) Object.assign(o.material, { transparent: true, opacity: o.material.opacity * opacity, depthWrite: false });
      });
    }
    L.group.add(fr.group);
    if (opacity === 1) {
      L.frustums.push(fr);
      L.labels.push(label(`${glyph(role)}${text}`, fr.apex.clone().add(V3(0, 0.2, 0)), role, j));
    }
    return fr;
  }

  // Ground, recorded path and its shadow.
  const base = new T.Group();
  scene.add(base);
  const minor = new T.GridHelper(160, 160, 0x171c25, 0x171c25), major = new T.GridHelper(160, 16, 0x2a313d, 0x2a313d);
  minor.position.set(Math.round(mid.x), groundY, Math.round(mid.z));
  major.position.set(Math.round(mid.x), groundY + 0.004, Math.round(mid.z));
  const glow = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d"), grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(64,82,120,.32)");
    grad.addColorStop(0.5, "rgba(48,60,90,.12)");
    grad.addColorStop(1, "rgba(48,60,90,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const floor = new T.Mesh(new T.PlaneGeometry(44, 44), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(mid.x, groundY - 0.01, mid.z);
    return floor;
  })();
  base.add(glow, minor, major);
  const genLine = fatLine(pathPts.slice(OBS - 1), 0x7c8496, 1.6, { dash: 0.26 });
  const obsLine = fatLine(pathPts.slice(0, OBS), 0xe9ecf2, 2.6);
  base.add(genLine, obsLine);
  const PATH_EMPHASIS = { anchor: [1, 0.32], revisit: [0.07, 0.1], comp: [0.07, 0.1], all: [0.55, 0.35] };
  const pathColor = { obs: new T.Color(0xe9ecf2), gen: new T.Color(0x7c8496), bg: new T.Color(BG) };

  // Anchors, shared by all target frames.
  const [a0, a1] = D.anchors.frames, maxDist = Math.max(...D.anchors.dist);
  const cones = layer("anchorCones");
  {
    const CONE = new T.ConeGeometry(1, 3, 10).rotateX(Math.PI / 2);
    const picks = [];
    for (let j = 0; j < OBS; j += 4) if (j !== a0 && j !== a1) picks.push(j);
    const mesh = new T.InstancedMesh(CONE, new T.MeshBasicMaterial(), picks.length);
    const low = new T.Color(0x26365c), high = new T.Color(0x7aaaff), c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion();
    picks.forEach((j, i) => {
      const p = poseOf(j), ax = axes(p), t = D.anchors.dist[j] / maxDist, f = V3(...ax.forward);
      q.setFromRotationMatrix(m.makeBasis(V3(...ax.right).negate(), V3(...ax.up), f));
      const k = 0.05 + 0.05 * t;
      mesh.setMatrixAt(i, m.compose(V3(p.x, p.y, p.z).addScaledVector(f, 0.18), q, V3(k, k, k)));
      mesh.setColorAt(i, c.copy(low).lerp(high, t ** 1.5));
    });
    cones.group.add(mesh);
    const p0 = poseOf(a0), p1 = poseOf(a1);
    cones.group.add(fatLine([V3(p0.x, p0.y, p0.z), V3(p1.x, p1.y, p1.z)], COLOR.anchor, 1.4, { dash: 0.22, opacity: 0.85 }));
    cones.labels.push(label(`pose distance ${D.anchors.dist[a1]}`, V3((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 + 0.12, (p0.z + p1.z) / 2), "note"));
  }
  const anchorFrustums = layer("anchorFrustums");
  addFrustum(anchorFrustums, a0, "anchor", `${frameName(a0)} · start`);
  addFrustum(anchorFrustums, a1, "anchor", `${frameName(a1)} · farthest`);

  // Per target frame: the target, then each stage's evidence.
  const popcount = (v) => (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1) + ((v >> 3) & 1);
  D.moments.forEach((m, k) => {
    const t = poseOf(m.target), tPos = V3(t.x, t.y, t.z);
    const target = layer(`target${k}`);
    const tf = frustum(m.target, COLOR.target, 1.3, 2.8);
    target.group.add(tf.group);
    target.frustums.push(tf);
    target.labels.push(label(`<i class="tdot"></i>target · frame ${fmt(m.step)}`, tf.apex.clone().add(V3(0, 0.3, 0)), "target", m.target));

    const R = m.revisit, rv = layer(`revisit${k}`), chosenR = R.picks.map((p) => p.frame);
    rv.group.add(viewCone(t));
    rv.group.add(cloud(R.points, tPos, (i) => [0x394150, COLOR.revisit, 0xb9f3c9][R.owner[i]], 0.42));
    rv.group.add(markers(R.pre.filter((j) => !chosenR.includes(j)), 0x2e7246, 0.055));
    R.picks.forEach((p, i) => addFrustum(rv, p.frame, "revisit", `${frameName(p.frame)} · ${i ? "+" : ""}${pct(p.gain)}`));

    const C = m.comp, cp = layer(`comp${k}`), chosenC = C.picks.map((p) => p.frame);
    cp.group.add(viewCone(t));
    cp.group.add(cloud(C.probes, tPos, (i) => [0x353d4b, 0x9a5524, 0xd9782f, COLOR.comp, 0xffc894][popcount(C.seen[i])], 0.4));
    cp.group.add(markers(C.short.filter((j) => !chosenC.includes(j)), 0x8a5428, 0.055));
    chosenR.forEach((j) => addFrustum(cp, j, "revisit", "", { opacity: 0.4, width: 1.4 }));
    C.picks.forEach((p, i) => {
      addFrustum(cp, p.frame, "comp", `${i + 1} · ${frameName(p.frame)}`);
      // Sight line to the centroid of the target's probes this view sees.
      const shared = V3(0, 0, 0);
      let n = 0;
      C.seen.forEach((bits, q) => {
        if ((bits >> i) & 1) {
          shared.x += C.probes[3 * q];
          shared.y += C.probes[3 * q + 1];
          shared.z += C.probes[3 * q + 2];
          n++;
        }
      });
      if (!n) return;
      shared.multiplyScalar(1 / (10 * n)).add(tPos);
      const pose = poseOf(p.frame);
      cp.group.add(fatLine([V3(pose.x, pose.y, pose.z), shared], COLOR.comp, 1.3, { dash: 0.4, opacity: 0.65 }));
      const end = new T.Mesh(SPHERE, new T.MeshBasicMaterial({ color: COLOR.comp }));
      end.position.copy(shared);
      end.scale.setScalar(0.12);
      cp.group.add(end);
    });

    const all = layer(`all${k}`);
    chosenR.forEach((j) => addFrustum(all, j, "revisit"));
    chosenC.forEach((j) => addFrustum(all, j, "comp"));
  });

  // Stage changes fade layers in and out: each material keeps its own opacity as the base a layer's alpha scales.
  let fading = [];
  function fadeTo(L, alpha, ms) {
    if (!L.materials) {
      L.materials = [];
      L.group.traverse((o) => {
        if (!o.material) return;
        o.material.userData.base ??= o.material.opacity;
        o.material.transparent = true;
        L.materials.push(o.material);
      });
      L.alpha = L.group.visible ? 1 : 0;
    }
    if (L.alpha === alpha && !fading.includes(L)) return;
    L.group.visible = L.group.visible || alpha > 0;
    L.fade = { from: L.alpha, to: alpha, t0: performance.now(), ms: reduceMotion ? 0 : ms };
    if (!fading.includes(L)) fading.push(L);
  }
  function stepFades(now) {
    if (!fading.length) return false;
    fading = fading.filter((L) => {
      const u = L.fade.ms ? Math.min(1, (now - L.fade.t0) / L.fade.ms) : 1;
      L.alpha = L.fade.from + (L.fade.to - L.fade.from) * u;
      for (const m of L.materials) m.opacity = m.userData.base * L.alpha;
      if (u < 1) return true;
      if (L.alpha === 0) L.group.visible = false;
      return false;
    });
    return true;
  }

  const visibleKeys = (s, k) => [`target${k}`, ...{ anchor: ["anchorCones", "anchorFrustums"], revisit: [`revisit${k}`], comp: [`comp${k}`], all: ["anchorFrustums", `all${k}`] }[s]];

  // Camera presets: the path and anchors seen across the path's long axis; revisits and complementary views from
  // behind and beside the target, so its view extends away from the viewer.
  const pathAz = (() => {
    let sxx = 0, szz = 0, sxz = 0;
    for (const p of pathPts) {
      const x = p.x - mid.x, z = p.z - mid.z;
      sxx += x * x;
      szz += z * z;
      sxz += x * z;
    }
    const axis = 0.5 * Math.atan2(2 * sxz, sxx - szz);
    return (Math.atan2(-Math.sin(axis), Math.cos(axis)) / D2R) + 180;
  })();
  const viewDir = (az, el) => V3(Math.cos(el * D2R) * Math.sin(az * D2R), Math.sin(el * D2R), Math.cos(el * D2R) * Math.cos(az * D2R));
  function fit(points, dir) {
    const center = new T.Box3().setFromPoints(points).getCenter(new T.Vector3());
    const back = dir.clone().normalize(), right = new T.Vector3().crossVectors(V3(0, 1, 0), back).normalize(), up = new T.Vector3().crossVectors(back, right);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of points) {
      const q = p.clone().sub(center), x = q.dot(right), y = q.dot(up);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    center.addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
    const tv = Math.tan((camera.fov * D2R) / 2) * 0.86, th = tv * camera.aspect;
    let d = 0;
    for (const p of points) {
      const q = p.clone().sub(center);
      d = Math.max(d, q.dot(back) + Math.abs(q.dot(right)) / th, q.dot(back) + Math.abs(q.dot(up)) / tv);
    }
    return { target: center, position: center.clone().addScaledVector(back, Math.max(d, 3)) };
  }
  function preset(s, k) {
    const m = D.moments[k], t = poseOf(m.target), pts = [];
    for (const key of visibleKeys(s, k)) for (const fr of layers[key].frustums) pts.push(fr.apex, ...fr.corners);
    if (s === "anchor") pts.push(...pathPts.slice(0, OBS));
    if (s === "all") pts.push(...pathPts);
    if (s === "revisit" || s === "comp") {
      const ax = axes(t), apex = V3(t.x, t.y, t.z), f = V3(...ax.forward), u = V3(...ax.up), r = V3(...ax.right);
      for (const [a, b] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
        pts.push(apex.clone().add(f.clone().addScaledVector(u, a * TAN_HALF_FOV).addScaledVector(r, (b * TAN_HALF_FOV * 16) / 9).setLength(9)));
      }
    }
    return fit(pts, s === "revisit" || s === "comp" ? viewDir(t.yaw + 180 + 34, 36) : viewDir(pathAz, 64));
  }

  // Camera moves interpolate around the target in spherical coordinates, so swings never pass through the scene.
  let tween = null;
  const sFrom = new T.Spherical(), sTo = new T.Spherical(), sNow = new T.Spherical();
  function flyTo({ target, position }, ms) {
    if (reduceMotion || !ms) {
      controls.target.copy(target);
      camera.position.copy(position);
      tween = null;
      needs = true;
      return;
    }
    sFrom.setFromVector3(camera.position.clone().sub(controls.target));
    sTo.setFromVector3(position.clone().sub(target));
    const dTheta = ((((sTo.theta - sFrom.theta + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    tween = { t0: performance.now(), ms, fromT: controls.target.clone(), toT: target.clone(), from: sFrom.clone(), to: sTo.clone(), dTheta };
  }
  function stepTween(now) {
    if (!tween) return false;
    const u = Math.min(1, (now - tween.t0) / tween.ms), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
    controls.target.lerpVectors(tween.fromT, tween.toT, e);
    sNow.radius = tween.from.radius * (tween.to.radius / tween.from.radius) ** e;
    sNow.phi = tween.from.phi + (tween.to.phi - tween.from.phi) * e;
    sNow.theta = tween.from.theta + tween.dTheta * e;
    camera.position.setFromSpherical(sNow).add(controls.target);
    if (u >= 1) tween = null;
    return true;
  }
  controls.addEventListener("start", () => { tween = null; });

  const proj = new T.Vector3(), tools = $(".roles-tools", stageBox);
  function placeLabels() {
    const w = stageBox.clientWidth, h = stageBox.clientHeight, boxes = [];
    const toolX = tools.offsetLeft - 6, toolY = tools.offsetTop + tools.offsetHeight + 6;
    for (const L of labels) {
      if (!L.on) continue;
      proj.copy(L.pos).project(camera);
      if (proj.z >= 1 || Math.abs(proj.x) > 1.05 || Math.abs(proj.y) > 1.05) {
        L.el.hidden = true;
        continue;
      }
      if (L.el.hidden) L.el.hidden = false;
      if (!L.w) {
        L.w = L.el.offsetWidth;
        L.h = L.el.offsetHeight;
      }
      let x = Math.min(w - L.w - 4, Math.max(4, ((proj.x + 1) / 2) * w - L.w / 2));
      let y = ((1 - proj.y) / 2) * h - L.h - 4;
      if (y < toolY && x + L.w > toolX) x = Math.max(4, toolX - L.w);
      const hit = (b) => x < b.x + b.w && x + L.w > b.x && y < b.y + b.h && y + L.h > b.y;
      for (let tries = 0; tries < 6 && boxes.some(hit); tries++) y -= L.h + 3;
      boxes.push({ x, y, w: L.w, h: L.h });
      L.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }
  }

  let hovered = null;
  function hot(j) {
    for (const L of Object.values(layers)) {
      for (const fr of L.frustums) fr.line.material.linewidth = L.alpha > 0 && fr.j === j ? fr.width * 2.2 : fr.width;
    }
    for (const L of labels) L.el.classList.toggle("hot", j !== null && L.j === j);
    $$(".rc-thumb", card).forEach((figure) => figure.classList.toggle("hot", Number(figure.dataset.frame) === j));
    needs = true;
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  let pointer = false;
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || event.buttons) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
    pointer = true;
  });
  canvas.addEventListener("pointerleave", () => {
    pointer = false;
    if (hovered !== null) hot((hovered = null));
    canvas.style.cursor = "";
  });
  function pick() {
    ray.setFromCamera(ndc, camera);
    const planes = Object.values(layers).filter((L) => L.fade?.to !== 0 && L.group.visible).flatMap((L) => L.frustums.flatMap((fr) => fr.planes));
    const hit = ray.intersectObjects(planes, false)[0], j = hit ? hit.object.userData.j : null;
    if (j !== hovered) {
      hot((hovered = j));
      canvas.style.cursor = j === null ? "" : "pointer";
    }
  }

  const DESCRIBE = {
    anchor: "the 600 observed camera poses shaded by pose distance from the first, and the two anchor cameras",
    revisit: "the points of the target's view colored by which revisit covers them, the 32 candidates and the two revisit cameras",
    comp: "the probe grid of the target's view colored by how many complementary views see it, the shortlisted frames and the four complementary cameras",
    all: "all eight memory cameras",
  };
  function show(s, k, ms = 1100) {
    const keys = new Set(visibleKeys(s, k));
    for (const [key, L] of Object.entries(layers)) {
      const on = keys.has(key);
      fadeTo(L, on ? 1 : 0, ms ? 450 : 0);
      for (const lb of L.labels) {
        lb.on = on;
        if (!on) lb.el.hidden = true;
      }
    }
    stepFades(performance.now());
    const [obs, gen] = PATH_EMPHASIS[s];
    obsLine.material.color.copy(pathColor.bg).lerp(pathColor.obs, obs);
    genLine.material.color.copy(pathColor.bg).lerp(pathColor.gen, gen);
    if (hovered !== null) hot((hovered = null));
    canvas.setAttribute("aria-label", `3D view of the recorded camera path with the target camera of frame ${fmt(D.moments[k].step)} and ${DESCRIBE[s]}.`);
    flyTo(preset(s, k), ms);
    needs = true;
  }
  function zoom(factor) {
    const offset = camera.position.clone().sub(controls.target).multiplyScalar(factor);
    flyTo({ target: controls.target.clone(), position: controls.target.clone().add(offset) }, 350);
  }
  $(".roles-tools [data-tool=reset]").addEventListener("click", () => flyTo(preset(stage, moment), 900));
  $(".roles-tools [data-tool=in]").addEventListener("click", () => zoom(0.75));
  $(".roles-tools [data-tool=out]").addEventListener("click", () => zoom(1.33));

  function resize() {
    const w = stageBox.clientWidth, h = stageBox.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const line of lines) line.material.resolution.set(w, h);
    for (const L of labels) L.w = 0;
    needs = true;
  }
  new ResizeObserver(resize).observe(stageBox);
  resize();

  let raf = 0, visible = false, intro = true;
  function frame(now) {
    raf = visible ? requestAnimationFrame(frame) : 0;
    const faded = stepFades(now);
    const moving = stepTween(now) || faded;
    const changed = controls.update();
    if (pointer && !tween) pick();
    if (moving || changed || needs) {
      renderer.render(scene, camera);
      placeLabels();
      needs = false;
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && intro) {
      intro = false;
      const p = preset(stage, moment), offset = p.position.clone().sub(p.target);
      offset.applyAxisAngle(V3(0, 1, 0), -50 * D2R).multiplyScalar(1.35);
      flyTo({ target: p.target, position: p.target.clone().add(offset) }, 0);
      flyTo(p, 1800);
    }
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }, { threshold: 0.15 }).observe(stageBox);

  show(stage, moment, 0);
  renderer.render(scene, camera);
  stageBox.classList.add("live");
  return { show, hot };
}

const hint = $(".roles-hint");
if (matchMedia("(pointer: coarse)").matches) hint.textContent = "Two fingers to orbit and zoom";
new IntersectionObserver(async ([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  view3d = await create3D();
  if (!view3d) stageBox.classList.add("static");
}, { rootMargin: "600px 0px" }).observe(stageBox);
