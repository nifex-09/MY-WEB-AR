import './style.css';
import * as THREE from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';

const container = document.querySelector('#ar-container');
const startOverlay = document.querySelector('#start-overlay');
const startBtn = document.querySelector('#start-btn');
const errorMsg = document.querySelector('#error-msg');
const hud = document.querySelector('#hud');
const statusPill = document.querySelector('#status-pill');
const switchCameraBtn = document.querySelector('#switch-camera-btn');

let mindarThree = null;
let isRunning = false;

/**
 * Creates a sample 3D object anchored to the image target.
 * Replace or extend this group with your own GLTF/GLB model when ready.
 */
function createTargetContent() {
  const group = new THREE.Group();

  const coreGeometry = new THREE.TorusKnotGeometry(0.22, 0.065, 128, 24);
  const coreMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.45,
    roughness: 0.2,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.25,
  });
  const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
  coreMesh.position.set(0, 0, 0.28);

  const ringGeometry = new THREE.RingGeometry(0.42, 0.46, 64);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
  ringMesh.position.set(0, 0, 0.02);

  group.add(coreMesh, ringMesh);

  return {
    group,
    update(elapsed) {
      coreMesh.rotation.x = elapsed * 0.7;
      coreMesh.rotation.y = elapsed * 1.1;
      coreMesh.position.z = 0.28 + Math.sin(elapsed * 2) * 0.04;
      ringMesh.rotation.z = -elapsed * 0.5;
    },
  };
}

function addLights(scene) {
  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  const directional = new THREE.DirectionalLight(0xffffff, 1.4);
  directional.position.set(1, 2, 3);
  scene.add(ambient, directional);
}

async function startAR() {
  if (isRunning) return;

  startBtn.disabled = true;
  startBtn.textContent = 'Starting camera…';
  errorMsg.classList.add('hidden');

  try {
    mindarThree = new MindARThree({
      container,
      imageTargetSrc: '/targets.mind',
    });

    const { renderer, scene, camera } = mindarThree;
    addLights(scene);

    const anchor = mindarThree.addAnchor(0);
    const content = createTargetContent();
    anchor.group.add(content.group);

    anchor.onTargetFound = () => {
      statusPill.textContent = 'Target detected';
      statusPill.classList.add('found');
    };

    anchor.onTargetLost = () => {
      statusPill.textContent = 'Scanning for target…';
      statusPill.classList.remove('found');
    };

    await mindarThree.start();
    isRunning = true;

    startOverlay.classList.add('hidden');
    hud.classList.remove('hidden');

    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      content.update(clock.getElapsedTime());
      renderer.render(scene, camera);
    });
  } catch (err) {
    console.error('Failed to start MindAR:', err);
    errorMsg.textContent =
      'Could not access camera. Please allow camera permissions over HTTPS and try again.';
    errorMsg.classList.remove('hidden');
    startBtn.disabled = false;
    startBtn.textContent = 'Start AR';
  }
}

startBtn.addEventListener('click', startAR);

switchCameraBtn.addEventListener('click', () => {
  if (mindarThree && isRunning) {
    mindarThree.switchCamera();
  }
});
