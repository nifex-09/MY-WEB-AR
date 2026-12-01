import './style.css';

const container = document.querySelector('#ar-container');
const startOverlay = document.querySelector('#start-overlay');
const startBtn = document.querySelector('#start-btn');
const errorMsg = document.querySelector('#error-msg');
const hud = document.querySelector('#hud');
const statusPill = document.querySelector('#status-pill');
const switchCameraBtn = document.querySelector('#switch-camera-btn');

let mindarThree = null;
let isRunning = false;

async function startAR() {
  if (isRunning) return;

  startBtn.disabled = true;
  startBtn.textContent = 'Starting camera…';
  errorMsg.classList.add('hidden');

  try {
    const { launchAR } = await import('./src/ar-scene.js');

    mindarThree = await launchAR({
      container,
      onTargetFound() {
        statusPill.textContent = 'Target detected';
        statusPill.classList.add('found');
      },
      onTargetLost() {
        statusPill.textContent = 'Scanning for target…';
        statusPill.classList.remove('found');
      },
    });

    isRunning = true;
    startOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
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
