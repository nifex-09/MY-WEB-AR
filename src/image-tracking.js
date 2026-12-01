import { Clock } from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import { addSceneLights, createARObject } from './ar-content.js';

/**
 * Starts MindAR planar image tracking against /targets.mind + Three.js.
 */
export async function launchImageTracking({ container, onTargetFound, onTargetLost }) {
  const mindarThree = new MindARThree({
    container,
    imageTargetSrc: '/targets.mind',
  });

  const { renderer, scene, camera } = mindarThree;
  addSceneLights(scene);

  const anchor = mindarThree.addAnchor(0);
  const content = createARObject();
  anchor.group.add(content.group);

  anchor.onTargetFound = onTargetFound;
  anchor.onTargetLost = onTargetLost;

  await mindarThree.start();

  const clock = new Clock();
  renderer.setAnimationLoop(() => {
    content.update(clock.getElapsedTime());
    renderer.render(scene, camera);
  });

  return {
    switchCamera() {
      mindarThree.switchCamera();
    },
    stop() {
      renderer.setAnimationLoop(null);
      try {
        if (mindarThree.video?.srcObject) {
          mindarThree.stop();
        }
      } catch (err) {
        console.warn('MindAR stop cleanup:', err);
      }
      content.dispose();
      renderer.dispose();
      container.innerHTML = '';
      document.querySelectorAll('.mindar-ui-overlay').forEach((el) => el.remove());
    },
  };
}
