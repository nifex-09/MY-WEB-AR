import './style.css';

const MODE_COPY = {
  palm: {
    description: 'Hold your open palm in front of the camera to anchor the 3D cube.',
    scanning: 'Show your palm…',
    found: 'Palm detected',
  },
  image: {
    description: 'Point your camera at the compiled image target to anchor the 3D cube.',
    scanning: 'Scanning for target…',
    found: 'Target detected',
  },
};

const container = document.querySelector('#ar-container');
const startOverlay = document.querySelector('#start-overlay');
const startBtn = document.querySelector('#start-btn');
const modeDescription = document.querySelector('#mode-description');
const errorMsg = document.querySelector('#error-msg');
const hud = document.querySelector('#hud');
const statusPill = document.querySelector('#status-pill');
const switchCameraBtn = document.querySelector('#switch-camera-btn');
const modeButtons = document.querySelectorAll('.mode-btn');

let currentMode = 'palm';
let activeController = null;
let isBusy = false;

function setStatus(found) {
  const copy = MODE_COPY[currentMode];
  statusPill.textContent = found ? copy.found : copy.scanning;
  statusPill.classList.toggle('found', found);
}

function syncModeButtons(mode) {
  modeButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  modeDescription.textContent = MODE_COPY[mode].description;
}

function revealHUD(initialStatusText) {
  statusPill.classList.remove('found');
  statusPill.textContent = initialStatusText;
  startOverlay.classList.add('hidden');
  hud.classList.remove('hidden');
}

async function startMode(mode) {
  if (isBusy) return;
  isBusy = true;

  currentMode = mode;
  syncModeButtons(mode);
  errorMsg.classList.add('hidden');

  const loadingText =
    mode === 'palm' ? 'Starting camera…' : 'Loading image tracker…';
  startBtn.disabled = true;
  startBtn.textContent = loadingText;
  statusPill.classList.remove('found');
  statusPill.textContent = loadingText;

  if (activeController) {
    activeController.stop();
    activeController = null;
  }

  try {
    if (mode === 'palm') {
      const { launchPalmTracking } = await import('./src/palm-tracking.js');
      activeController = await launchPalmTracking({
        container,
        onCameraReady: () => revealHUD('Loading palm model…'),
        onModelReady: () => {
          if (currentMode === 'palm') setStatus(false);
        },
        onModelError: () => {
          if (currentMode === 'palm') {
            statusPill.classList.remove('found');
            statusPill.textContent = 'Palm model failed to load';
          }
        },
        onTargetFound: () => setStatus(true),
        onTargetLost: () => setStatus(false),
      });
    } else {
      const { launchImageTracking } = await import('./src/image-tracking.js');
      activeController = await launchImageTracking({
        container,
        onTargetFound: () => setStatus(true),
        onTargetLost: () => setStatus(false),
      });
      revealHUD(MODE_COPY.image.scanning);
    }
  } catch (err) {
    console.error(`Failed to start ${mode} tracking:`, err);
    errorMsg.textContent =
      'Could not start AR camera. Please allow camera permissions over HTTPS and try again.';
    errorMsg.classList.remove('hidden');
    hud.classList.add('hidden');
    startOverlay.classList.remove('hidden');
    startBtn.disabled = false;
    startBtn.textContent = 'Start AR';
  } finally {
    isBusy = false;
  }
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextMode = btn.dataset.mode;
    if (!nextMode || isBusy) return;

    if (activeController) {
      if (nextMode !== currentMode) {
        startMode(nextMode);
      }
    } else {
      currentMode = nextMode;
      syncModeButtons(nextMode);
    }
  });
});

startBtn.addEventListener('click', () => startMode(currentMode));

switchCameraBtn.addEventListener('click', async () => {
  if (activeController && !isBusy) {
    try {
      await activeController.switchCamera();
    } catch (err) {
      console.error('Failed to switch camera:', err);
    }
  }
});
