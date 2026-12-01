import {
  AmbientLight,
  BoxGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
} from 'three';

/**
 * Creates the shared 3D AR object (a glowing 3D cube inside an orbital ring)
 * used by both Palm Tracking and MindAR Image Tracking modes.
 */
export function createARObject() {
  const group = new Group();

  const cubeGeometry = new BoxGeometry(0.18, 0.18, 0.18);
  const cubeMaterial = new MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.45,
    roughness: 0.22,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.28,
  });
  const cubeMesh = new Mesh(cubeGeometry, cubeMaterial);
  cubeMesh.position.set(0, 0, 0.12);

  const wireGeometry = new EdgesGeometry(cubeGeometry);
  const wireMaterial = new LineBasicMaterial({ color: 0xe0f2fe });
  cubeMesh.add(new LineSegments(wireGeometry, wireMaterial));

  const ringGeometry = new RingGeometry(0.18, 0.205, 48);
  const ringMaterial = new MeshBasicMaterial({
    color: 0xa855f7,
    side: DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const ringMesh = new Mesh(ringGeometry, ringMaterial);
  ringMesh.position.set(0, 0, 0.01);

  group.add(cubeMesh, ringMesh);

  return {
    group,
    update(elapsed) {
      cubeMesh.rotation.x = elapsed * 0.7;
      cubeMesh.rotation.y = elapsed * 1.1;
      cubeMesh.position.z = 0.12 + Math.sin(elapsed * 2) * 0.02;
      ringMesh.rotation.z = -elapsed * 0.5;
    },
    dispose() {
      cubeGeometry.dispose();
      cubeMaterial.dispose();
      wireGeometry.dispose();
      wireMaterial.dispose();
      ringGeometry.dispose();
      ringMaterial.dispose();
    },
  };
}

export function addSceneLights(scene) {
  const ambient = new AmbientLight(0xffffff, 0.95);
  const directional = new DirectionalLight(0xffffff, 1.4);
  directional.position.set(1, 2, 3);
  scene.add(ambient, directional);
}
