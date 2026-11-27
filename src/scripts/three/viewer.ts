import type { ModelKind } from '../../lib/product-schema';
import { pad2 } from '../../lib/format';
import { reducedMotion } from '../motion/lifecycle';
import { fitDistance } from './layout';
import { createRenderGate } from './render-gate';
import { swayAngle } from './sway';
import { models } from './models';
import type { ModelHandle } from './models/types';
import { tokenColor } from './tokens';

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

const loadParts = (kind: ModelKind) => Promise.all([
  import('three'),
  import('three/examples/jsm/controls/OrbitControls.js'),
  import('three/examples/jsm/environments/RoomEnvironment.js'),
  models[kind](),
]);

/** Download and parse everything a viewer needs, without drawing anything. */
export function preloadViewer(kind: ModelKind): Promise<unknown> {
  return webglAvailable() ? loadParts(kind) : Promise.resolve();
}

export async function mountViewer(el: HTMLElement): Promise<() => void> {
  const kind = el.dataset.viewer as ModelKind | undefined;
  const stage = el.querySelector<HTMLElement>('.viewer__stage');
  if (!kind || !stage || !webglAvailable()) return () => {};

  const [THREE, { OrbitControls }, { RoomEnvironment }, factory] = await loadParts(kind);
  const reduced = reducedMotion();
  const countEl = el.querySelector<HTMLElement>('[data-viewer-count]');
  const resetBtn = el.querySelector<HTMLButtonElement>('[data-viewer-reset]');

  let model: ModelHandle | null = null;
  const updateCaption = () => {
    if (!model) return;
    const c = model.count();
    if (countEl) countEl.textContent = c.current >= c.max ? `${pad2(c.current)} / ${pad2(c.max)} — ${c.fullLine}` : `${c.noun} ${pad2(c.current)} / ${pad2(c.max)}`;
    el.dataset.count = String(c.current);
    if (resetBtn) resetBtn.hidden = c.current === 0;
  };
  // build the model before touching the DOM so a failing factory leaves the photo untouched
  model = factory({ THREE, reduced, changed: updateCaption });
  const m = model;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  // 1.5x is indistinguishable on these soft materials and draws far fewer pixels than 2x
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  // a soft studio room for reflections, so metal and oiled wood read as materials, not flat colour
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight(tokenColor('--color-cream'), tokenColor('--color-accent-2-900'), 0.9));
  const key = new THREE.DirectionalLight(tokenColor('--color-accent-2-200'), 3);
  key.position.set(-14, 18, 22);
  key.castShadow = true;
  // shadows are redrawn only on frames where something moves (see the loop)
  key.shadow.autoUpdate = false;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
  scene.add(key);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.22 }));
  wall.receiveShadow = true;

  scene.add(m.root);
  const box = new THREE.Box3().setFromObject(m.root);
  const centre = box.getCenter(new THREE.Vector3());
  wall.position.z = box.min.z - 0.01;
  scene.add(wall);
  updateCaption();

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, {
    enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: 0.08,
    minAzimuthAngle: -Math.PI / 3, maxAzimuthAngle: Math.PI / 3,
    minPolarAngle: Math.PI / 2 - 0.35, maxPolarAngle: Math.PI / 2 + 0.25,
  });
  // OrbitControls sets touch-action:none; restore vertical page scrolling on touch
  renderer.domElement.style.touchAction = 'pan-y';

  let swayStart: number | null = null;
  const gate = createRenderGate({ idleAfterMs: 1500 });
  // dirty: something changed that must be drawn once, however long it waits (off screen, hidden tab)
  let dirty = true;
  const poke = () => { dirty = true; gate.poke(performance.now()); };
  controls.addEventListener('change', poke);

  const resize = () => {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // look straight at the model's centre so nothing reads as tilted or raised
    camera.position.set(centre.x, centre.y, centre.z + fitDistance(m.size.width, m.size.height, camera.fov, camera.aspect));
    controls.target.copy(centre);
    camera.updateProjectionMatrix();
    controls.update();
    key.shadow.needsUpdate = true;
    swayStart = null; // the camera is back at the front; a new sway starts from here
    poke();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down: { x: number; y: number } | null = null;
  let lastInput = performance.now();
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; lastInput = performance.now(); poke(); };
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(m.root, true)[0];
    if (hit) { m.pick(hit.point); poke(); }
  };
  const onReset = () => { m.reset(); updateCaption(); key.shadow.needsUpdate = true; poke(); };
  const onRestored = () => { key.shadow.needsUpdate = true; poke(); };
  renderer.domElement.addEventListener('webglcontextrestored', onRestored);
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);
  resetBtn?.addEventListener('click', onReset);

  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(el);

  // compile every shader before the first visible frame, so the fade-in runs on a warm GPU instead of stalling
  await renderer.compileAsync(scene, camera);

  const clock = new THREE.Clock();
  let raf = 0;
  let frames = 0;
  let shadowPasses = 0;
  const draw = (piecesMoved: boolean) => {
    dirty = false;
    if (piecesMoved) key.shadow.needsUpdate = true;
    if (key.shadow.needsUpdate) shadowPasses++;
    renderer.render(scene, camera);
    frames++;
  };
  // the idle sway orbits the camera a little instead of turning the model: the shadows depend only on the
  // light and the pieces, so they stay put and are not redrawn on every sway frame
  const swayAxis = new THREE.Vector3(0, 1, 0);
  const offset = new THREE.Vector3();
  let applied = 0;
  const swayTo = (angle: number) => {
    offset.copy(camera.position).sub(controls.target).applyAxisAngle(swayAxis, angle - applied);
    camera.position.copy(controls.target).add(offset);
    applied = angle;
  };
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();
    const swaying = !reduced && now - lastInput > 3000;
    // each sway starts at the rest angle and swings evenly to both sides
    if (swaying) { if (swayStart === null) { swayStart = t; applied = 0; } swayTo(swayAngle(t, swayStart)); }
    else swayStart = null;
    m.update(dt, t);
    controls.update();
    const piecesMoved = m.animating();
    if (dirty || gate.shouldRender(now, swaying || piecesMoved)) draw(piecesMoved);
  };
  key.shadow.needsUpdate = true;
  draw(true);
  loop();
  // reveal only once a frame is on screen
  requestAnimationFrame(() => { el.dataset.ready = ''; });
  if (import.meta.env.DEV || location.search.includes('debug3d')) (el as HTMLElement & { __viewerDebug?: unknown }).__viewerDebug = { frames: () => frames, shadowPasses: () => shadowPasses };

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    controls.dispose();
    resetBtn?.removeEventListener('click', onReset);
    m.dispose();
    wall.geometry.dispose();
    (wall.material as import('three').Material).dispose();
    envTex.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    delete el.dataset.ready;
  };
}
