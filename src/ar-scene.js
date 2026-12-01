import {
  AmbientLight,
  Clock,
  DirectionalLight,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  TorusKnotGeometry,
} from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';

/**
 * Creates a compact 3D centerpiece anchored to the image target.
 * Replace or extend this group with your own GLTF/GLB model when ready.
 */
function createTargetContent() {
  const group = new Group();

  const coreGeometry = new TorusKnotGeometry(0.11, 0.032, 96, 20);
  const coreMaterial = new MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.45,
    roughness: 0.2,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.25,
  });
  const coreMesh = new Mesh(coreGeometry, coreMaterial);
  coreMesh.position.set(0, 0, 0.14);

  const ringGeometry = new RingGeometry(0.2, 0.225, 48);
  const ringMaterial = new MeshBasicMaterial({
    color: 0xa855f7,
    side: DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new Mesh(ringGeometry, ringMaterial);
  ringMesh.position.set(0, 0, 0.01);

  group.add(coreMesh, ringMesh);

  return {
    group,
    update(elapsed) {
      coreMesh.rotation.x = elapsed * 0.7;
      coreMesh.rotation.y = elapsed * 1.1;
      coreMesh.position.z = 0.14 + Math.sin(elapsed * 2) * 0.02;
      ringMesh.rotation.z = -elapsed * 0.5;
    },
  };
}

function addLights(scene) {
  const ambient = new AmbientLight(0xffffff, 0.9);
  const directional = new DirectionalLight(0xffffff, 1.4);
  directional.position.set(1, 2, 3);
  scene.add(ambient, directional);
}

export async function launchAR({ container, onTargetFound, onTargetLost }) {
  const mindarThree = new MindARThree({
    container,
    imageTargetSrc: '/targets.mind',
  });

  const { renderer, scene, camera } = mindarThree;
  addLights(scene);

  const anchor = mindarThree.addAnchor(0);
  const content = createTargetContent();
  anchor.group.add(content.group);

  anchor.onTargetFound = onTargetFound;
  anchor.onTargetLost = onTargetLost;

  await mindarThree.start();

  const clock = new Clock();
  renderer.setAnimationLoop(() => {
    content.update(clock.getElapsedTime());
    renderer.render(scene, camera);
  });

  return mindarThree;
}
