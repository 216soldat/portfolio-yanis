// Terminal de paiement en 3D (modèle exporté de Blender : /models/terminal.glb).
// Glisser pour le tourner, toucher (ou poser la carte) pour payer.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { bip } from './son.js';

const ECRAN_REPOS = new THREE.Color(0.12, 0.16, 0.22);
const ECRAN_OK = new THREE.Color(0.05, 0.6, 0.25);

function webglDispo() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export function initTerminal(el, auToucher) {
  const etat = el.parentElement.querySelector('.terminal-etat');
  if (!webglDispo()) return null;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  cam.position.set(0, 0.32, 0.42);
  cam.lookAt(0, 0, 0);
  const cle = new THREE.DirectionalLight(0xffd9b0, 2.2);
  cle.position.set(0.4, 0.6, 0.5);
  const contre = new THREE.DirectionalLight(0x8fb0ff, 1.4);
  contre.position.set(-0.5, 0.2, -0.6);
  scene.add(cle, contre);

  const pivot = new THREE.Group();
  scene.add(pivot);
  let ecran = null;
  let coche = null;

  new GLTFLoader().load('/models/terminal.glb', (gltf) => {
    const m = gltf.scene;
    m.traverse((o) => {
      if (!o.isMesh) return;
      const nom = o.material.name || '';
      if (nom.includes('Ecran')) { ecran = o.material; ecran.emissive.copy(ECRAN_REPOS); ecran.emissiveIntensity = 1.6; }
      if (nom.includes('Coche')) { coche = o.material; coche.emissiveIntensity = 0; coche.transparent = true; coche.opacity = 0; }
    });
    // centre le modèle ; Blender (Z vers le haut) → glTF (Y vers le haut) : l'écran regarde le ciel
    const boite = new THREE.Box3().setFromObject(m);
    m.position.sub(boite.getCenter(new THREE.Vector3()));
    pivot.add(m);
    pivot.rotation.set(0.75, 0.45, 0);
    el.classList.add('actif');
  });

  // taille
  const ro = new ResizeObserver(() => {
    const { width, height } = el.getBoundingClientRect();
    renderer.setSize(width, height, false);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
  });
  ro.observe(el);

  // glisser pour tourner (avec inertie)
  let vx = 0;
  let vy = 0;
  let tire = null;
  let deplace = 0;
  el.addEventListener('pointerdown', (e) => { tire = { x: e.clientX, y: e.clientY }; deplace = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!tire) return;
    const dx = e.clientX - tire.x;
    const dy = e.clientY - tire.y;
    deplace += Math.abs(dx) + Math.abs(dy);
    vx = dx * 0.006;
    vy = dy * 0.004;
    tire = { x: e.clientX, y: e.clientY };
  });
  el.addEventListener('pointercancel', () => { tire = null; });
  el.addEventListener('pointerup', () => {
    if (!tire) return;
    tire = null;
    if (deplace < 6) auToucher();
  });

  let okDepuis = -1;
  function payer() {
    if (!ecran) return;
    okDepuis = performance.now();
    el.classList.add('ok');
    etat.textContent = el.dataset.ok;
    bip(2);
    navigator.userActivation?.hasBeenActive && navigator.vibrate?.(40);
    setTimeout(() => {
      el.classList.remove('ok');
      etat.textContent = el.dataset.ecran;
      okDepuis = -1;
    }, 2600);
  }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);

  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const t = performance.now() / 1000;
    pivot.rotation.y += vx;
    pivot.rotation.x = THREE.MathUtils.clamp(pivot.rotation.x + vy, -0.2, 1.3);
    if (!tire) {
      vx *= 0.93; vy *= 0.9;
      pivot.rotation.y += (Math.sin(t * 0.6) * 0.5 - pivot.rotation.y) * 0.02;
      pivot.rotation.x += (0.75 - pivot.rotation.x) * 0.02;
    }
    pivot.position.y = Math.sin(t * 1.2) * 0.004;
    if (ecran && coche) {
      const ok = okDepuis > 0 ? Math.min(1, (performance.now() - okDepuis) / 180) : 0;
      ecran.emissive.copy(ECRAN_REPOS).lerp(ECRAN_OK, ok);
      coche.opacity = ok;
      coche.emissiveIntensity = ok * 6;
    }
    renderer.render(scene, cam);
  });
  return { payer };
}
