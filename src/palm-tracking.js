import { Clock, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { addSceneLights, createARObject } from './ar-content.js';

const WASM_BASE_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const FOV_DEG = 45;
const TAN_HALF_FOV = Math.tan((FOV_DEG * Math.PI) / 360);

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out`)), ms)
    ),
  ]);
}

async function createHandLandmarker() {
  const vision = await FilesetResolver.forVisionTasks(WASM_BASE_URL);
  const baseConfig = {
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  };

  try {
    return await withTimeout(
      HandLandmarker.createFromOptions(vision, {
        ...baseConfig,
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
      }),
      12000,
      'GPU HandLandmarker'
    );
  } catch (gpuErr) {
    console.warn('Falling back to CPU HandLandmarker:', gpuErr);
    return HandLandmarker.createFromOptions(vision, {
      ...baseConfig,
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'CPU' },
    });
  }
}

/**
 * Starts real-time palm/hand tracking using MediaPipe HandLandmarker + Three.js.
 * Opens the camera immediately on user tap, then loads the hand model in the background.
 */
export async function launchPalmTracking({
  container,
  onCameraReady,
  onModelReady,
  onModelError,
  onTargetFound,
  onTargetLost,
}) {
  let active = true;
  let facingMode = 'environment';
  let stream = null;
  let rafId = 0;
  let handLandmarker = null;
  let handDetected = false;
  let lastVideoTime = -1;

  const video = document.createElement('video');
  video.setAttribute('autoplay', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.muted = true;
  video.style.position = 'absolute';
  video.style.zIndex = '0';
  container.appendChild(video);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.domElement.style.position = 'absolute';
  renderer.domElement.style.left = '0';
  renderer.domElement.style.top = '0';
  renderer.domElement.style.zIndex = '1';
  renderer.domElement.style.pointerEvents = 'none';
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  addSceneLights(scene);
  const camera = new PerspectiveCamera(FOV_DEG, 1, 0.05, 50);

  const content = createARObject();
  content.group.visible = false;
  scene.add(content.group);

  let videoLayout = { vw: 1, vh: 1, cw: 1, ch: 1 };

  function resize() {
    if (!active) return;
    const cw = container.clientWidth || window.innerWidth;
    const ch = container.clientHeight || window.innerHeight;

    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
    renderer.setSize(cw, ch);

    if (video.videoWidth && video.videoHeight) {
      const videoRatio = video.videoWidth / video.videoHeight;
      const containerRatio = cw / ch;
      let vw;
      let vh;
      if (videoRatio > containerRatio) {
        vh = ch;
        vw = vh * videoRatio;
      } else {
        vw = cw;
        vh = vw / videoRatio;
      }
      video.style.width = `${vw}px`;
      video.style.height = `${vh}px`;
      video.style.left = `${-(vw - cw) / 2}px`;
      video.style.top = `${-(vh - ch) / 2}px`;
      videoLayout = { vw, vh, cw, ch };
    }
  }

  window.addEventListener('resize', resize);

  async function startCamera(mode) {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera API unavailable');
    }

    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: mode },
    });

    if (!active) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    video.style.transform = mode === 'user' ? 'scaleX(-1)' : 'none';
    video.srcObject = stream;

    if (video.readyState < 1) {
      await new Promise((resolve) => {
        video.addEventListener('loadedmetadata', resolve, { once: true });
      });
    }
    await video.play();
    resize();
  }

  try {
    await startCamera(facingMode);
  } catch (err) {
    active = false;
    window.removeEventListener('resize', resize);
    content.dispose();
    renderer.dispose();
    container.innerHTML = '';
    throw err;
  }

  onCameraReady?.();

  const clock = new Clock();
  const smoothedPos = new Vector3(0, 0, -2);
  const targetPos = new Vector3();
  let hasSmoothedPos = false;

  function toScreenPoint(landmark, mirrored) {
    const { vw, vh, cw, ch } = videoLayout;
    const nx = mirrored ? 1 - landmark.x : landmark.x;
    return {
      x: nx * vw - (vw - cw) / 2,
      y: landmark.y * vh - (vh - ch) / 2,
    };
  }

  function frameLoop() {
    if (!active) return;
    rafId = requestAnimationFrame(frameLoop);

    const elapsed = clock.getElapsedTime();

    if (handLandmarker && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const result = handLandmarker.detectForVideo(video, performance.now());
      const landmarks = result.landmarks?.[0];

      if (landmarks && landmarks.length >= 18) {
        const mirrored = facingMode === 'user';
        const p0 = toScreenPoint(landmarks[0], mirrored);
        const p5 = toScreenPoint(landmarks[5], mirrored);
        const p9 = toScreenPoint(landmarks[9], mirrored);
        const p17 = toScreenPoint(landmarks[17], mirrored);

        const cx = (p0.x + p5.x + p9.x + p17.x) / 4;
        const cy = (p0.y + p5.y + p9.y + p17.y) / 4;

        const { cw, ch } = videoLayout;
        const ndcX = (cx / cw) * 2 - 1;
        const ndcY = -(cy / ch) * 2 + 1;

        const palmPx = Math.hypot(p9.x - p0.x, p9.y - p0.y);
        const refPx = Math.min(cw, ch) * 0.22;
        const depth = Math.min(5, Math.max(0.55, (refPx / Math.max(palmPx, 18)) * 1.15));

        const worldX = ndcX * depth * TAN_HALF_FOV * (cw / ch);
        const worldY = ndcY * depth * TAN_HALF_FOV;
        const worldZ = -depth;

        if (!hasSmoothedPos) {
          smoothedPos.set(worldX, worldY, worldZ);
          hasSmoothedPos = true;
        } else {
          targetPos.set(worldX, worldY, worldZ);
          smoothedPos.lerp(targetPos, 0.35);
        }

        content.group.position.copy(smoothedPos);
        content.group.rotation.z = Math.atan2(-(p9.y - p0.y), p9.x - p0.x) - Math.PI / 2;
        content.group.visible = true;

        if (!handDetected) {
          handDetected = true;
          onTargetFound?.();
        }
      } else {
        content.group.visible = false;
        hasSmoothedPos = false;
        if (handDetected) {
          handDetected = false;
          onTargetLost?.();
        }
      }
    }

    if (content.group.visible) {
      content.update(elapsed);
    }
    renderer.render(scene, camera);
  }

  frameLoop();

  createHandLandmarker()
    .then((landmarker) => {
      if (!active) {
        landmarker.close();
        return;
      }
      handLandmarker = landmarker;
      onModelReady?.();
    })
    .catch((err) => {
      console.error('Failed to load HandLandmarker:', err);
      if (active) {
        onModelError?.(err);
      }
    });

  return {
    async switchCamera() {
      if (!active) return;
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      lastVideoTime = -1;
      hasSmoothedPos = false;
      await startCamera(facingMode);
    },
    stop() {
      if (!active) return;
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
      }
      if (handLandmarker) {
        handLandmarker.close();
        handLandmarker = null;
      }
      content.dispose();
      renderer.dispose();
      container.innerHTML = '';
    },
  };
}
