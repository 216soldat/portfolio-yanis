// Terminal de paiement en 3D : le même que sur l'accueil (formes3d.js).
// L'image fixe reste affichée tant que la 3D n'a pas vraiment dessiné, et revient si elle tombe.
// Glisser pour le tourner, toucher (ou poser la carte) pour payer.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { bip } from './son.js';
import { modeler, OCTETS, PAS } from './formes3d.js';

const ECRAN_REPOS = new THREE.Color(0.02, 0.035, 0.08);
const ECRAN_OK = new THREE.Color(0.05, 0.6, 0.25);

// rend la main au navigateur entre deux étapes lourdes
const souffler = () => new Promise((r) => setTimeout(r, 30));

// un morceau du modèle, avec ses couleurs par sommet
function piece(nom, reglages) {
  const { sommets, faces, n } = modeler(nom);
  const p = new Int16Array(sommets.buffer);
  const s8 = new Int8Array(sommets.buffer);
  const [pos, nor, tons] = [0, 0, 0].map(() => new Float32Array(n * 3));
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[i * 8 + k] / PAS; nor[i * 3 + k] = s8[i * OCTETS + 8 + k] / 127; }
    c.setRGB(...[12, 13, 14].map((k) => sommets[i * OCTETS + k] / 255), THREE.SRGBColorSpace).toArray(tons, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(tons, 3));
  g.setIndex(new THREE.BufferAttribute(faces, 1));
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, ...reglages }));
}

export async function initTerminal(el, auToucher) {
  let vue = null;
  let essais = 0;
  const lancer = async () => {
    const fin = new AbortController();
    try {
      vue = await monter(el, auToucher, fin, () => {
        vue = null;
        if (essais++ < 4) setTimeout(lancer, 500 + 900 * essais);
        setTimeout(() => { essais = 0; }, 20000);
      });
    } catch (e) { fin.abort(); vue = null; console.warn('terminal en image fixe', e); }
  };
  await lancer();
  return { payer: () => { if (vue) vue.payer(); else confirmer(el); } };
}

// réponse du terminal, avec ou sans la 3D
function confirmer(el) {
  const etat = el.parentElement.querySelector('.terminal-etat');
  el.classList.add('ok');
  etat.textContent = el.dataset.ok;
  bip(2);
  navigator.userActivation?.hasBeenActive && navigator.vibrate?.(40);
  setTimeout(() => {
    el.classList.remove('ok');
    etat.textContent = el.dataset.ecran;
  }, 2600);
}

async function monter(el, auToucher, fin, tombe) {
  const { signal } = fin;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  signal.addEventListener('abort', () => {
    renderer.setAnimationLoop(null);
    el.classList.remove('actif');
    canvas.remove();
    renderer.dispose();
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!signal.aborted) { fin.abort(); tombe(); } });
  addEventListener('pagehide', (e) => { if (e.persisted) renderer.forceContextLoss(); }, { signal });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.debug.checkShaderErrors = false; // cette vérification fige la page
  el.prepend(canvas);

  const scene = new THREE.Scene();
  await souffler();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  await souffler();
  if (signal.aborted) return null;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  cam.position.set(0, 0.32, 0.42);
  cam.lookAt(0, 0, 0);
  const cle = new THREE.DirectionalLight(0xffe2c4, 1.7);
  cle.position.set(0.4, 0.6, 0.5);
  const contre = new THREE.DirectionalLight(0x8fc0ff, 2);
  contre.position.set(-0.5, 0.2, -0.6);
  scene.add(cle, contre);

  const pivot = new THREE.Group();
  scene.add(pivot);
  const verre = piece('ecran', { vertexColors: false, color: 0x0a0f22, roughness: 0.18, emissiveIntensity: 1 });
  const ecran = verre.material;
  ecran.emissive.copy(ECRAN_REPOS);
  const signe = piece('coche', { emissive: 0xffffff, emissiveIntensity: 0, transparent: true, opacity: 0 });
  const coche = signe.material;
  {
    // le terminal est couché, écran vers le ciel ; le pivot le redresse vers la caméra
    const m = new THREE.Group();
    m.scale.setScalar(0.112);
    m.rotation.x = -Math.PI / 2;
    m.add(piece('boitier'), verre, signe);
    pivot.add(m);
    pivot.rotation.set(0.75, 0.45, 0);
  }

  // taille
  const ro = new ResizeObserver(() => {
    const { width, height } = el.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
    renderer.render(scene, cam); // changer la taille efface l'image : on redessine aussitôt
  });
  signal.addEventListener('abort', () => ro.disconnect());

  // glisser pour tourner (avec inertie)
  let vx = 0;
  let vy = 0;
  let tire = null;
  let deplace = 0;
  el.addEventListener('pointerdown', (e) => { tire = { x: e.clientX, y: e.clientY }; deplace = 0; el.setPointerCapture(e.pointerId); }, { signal });
  el.addEventListener('pointermove', (e) => {
    if (!tire) return;
    const dx = e.clientX - tire.x;
    const dy = e.clientY - tire.y;
    deplace += Math.abs(dx) + Math.abs(dy);
    vx = dx * 0.006;
    vy = dy * 0.004;
    tire = { x: e.clientX, y: e.clientY };
  }, { signal });
  el.addEventListener('pointercancel', () => { tire = null; }, { signal });
  el.addEventListener('pointerup', () => {
    if (!tire) return;
    tire = null;
    if (deplace < 6) auToucher();
  }, { signal });

  let okDepuis = -1;
  function payer() {
    okDepuis = performance.now();
    confirmer(el);
    setTimeout(() => { okDepuis = -1; }, 2600);
  }

  // prépare les matières sans figer la page, puis montre la 3D une fois la première image dessinée
  await renderer.compileAsync(scene, cam);
  if (signal.aborted) return null;
  ro.observe(el);

  let visible = true;
  const io = new IntersectionObserver((l) => { visible = l.at(-1).isIntersecting; }, { rootMargin: '120px' });
  io.observe(el);
  signal.addEventListener('abort', () => io.disconnect());

  let avant = 0;
  renderer.setAnimationLoop((quand) => {
    if (!visible || document.hidden || quand - avant < 12.4) return;
    avant = quand;
    const t = performance.now() / 1000;
    pivot.rotation.y += vx;
    pivot.rotation.x = THREE.MathUtils.clamp(pivot.rotation.x + vy, -0.2, 1.3);
    if (!tire) {
      vx *= 0.93; vy *= 0.9;
      pivot.rotation.y += (Math.sin(t * 0.6) * 0.5 - pivot.rotation.y) * 0.02;
      pivot.rotation.x += (0.75 - pivot.rotation.x) * 0.02;
    }
    pivot.position.y = Math.sin(t * 1.2) * 0.004;
    {
      const ok = okDepuis > 0 ? Math.min(1, (performance.now() - okDepuis) / 180) : 0;
      ecran.emissive.copy(ECRAN_REPOS).lerp(ECRAN_OK, ok);
      coche.opacity = ok;
      coche.emissiveIntensity = ok * 1.2;
      signe.visible = ok > 0;
    }
    renderer.render(scene, cam);
    if (canvas.width > 1 && !renderer.getContext().isContextLost()) el.classList.add('actif');
  });
  return { payer };
}
