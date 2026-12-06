// Client-side script for Player Laptops
const socket = io();

// Local player state
let myPlayerId = null;
let myColor = null;
let isReady = false;
let myTeamName = 'Laptop';

// Audio Elements
const sfxSelect = document.getElementById('sfx-select');
const sfxHover = document.getElementById('sfx-hover');
const sfxRoundstart = document.getElementById('sfx-roundstart');
const sfxDoor = document.getElementById('sfx-door');
const blackCurtain = document.getElementById('black-curtain');

function playSound(audioEl) {
  if (audioEl) {
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {}); // catch browser autoplay restriction if any
  }
}

// DOM Elements
const teamLabel = document.getElementById('player-team-label');
const countText = document.getElementById('lobby-count-text');
const subText = document.getElementById('lobby-subtext');
const btnReady = document.getElementById('btn-ready');
const toastEl = document.getElementById('notification-toast');
const colorCards = document.querySelectorAll('.color-card');

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  setTimeout(() => {
    toastEl.classList.remove('show');
  }, 2500);
}

// 1. Join game lobby
socket.emit('player_join');

// 2. Initial player data received
socket.on('player_init', (data) => {
  myPlayerId = data.playerId;
  myTeamName = data.player.teamName;
  teamLabel.textContent = `Assigned: ${myTeamName}`;
  renderLobby(data.lobby);
});

// 3. Receive real-time lobby updates
socket.on('lobby_update', (lobby) => {
  renderLobby(lobby);
});

// Render the 4 color cards and footer state
function renderLobby(lobby) {
  if (!lobby) return;

  const totalPlayers = lobby.players.length;
  countText.textContent = `Connected: ${totalPlayers} / 4 Laptops`;

  // Find my current player object from server
  const me = lobby.players.find(p => p.id === myPlayerId);
  if (me) {
    myColor = me.color;
    isReady = me.ready;
    myTeamName = me.teamName;
    teamLabel.textContent = `Assigned: ${myTeamName}${myColor ? ` (${myColor.toUpperCase()})` : ''}`;
  }

  // Update ready button state
  if (!myColor) {
    btnReady.disabled = true;
    btnReady.textContent = 'CHOOSE COLOR';
    btnReady.classList.remove('is-ready');
    subText.textContent = 'Pilih salah satu warna crewmate di atas';
    subText.style.color = '#ffca28';
  } else {
    btnReady.disabled = false;
    btnReady.textContent = isReady ? 'CANCEL READY' : 'READY';
    if (isReady) {
      btnReady.classList.add('is-ready');
      subText.textContent = '✅ Tim Anda sudah siap! Menunggu laptop lain...';
      subText.style.color = '#69f0ae';
    } else {
      btnReady.classList.remove('is-ready');
      subText.textContent = 'Klik tombol READY jika tim sudah siap';
      subText.style.color = '#00d2ff';
    }
  }

  if (lobby.allReady) {
    subText.textContent = '🚀 Semua 4 laptop sudah siap! Menunggu Host memulai...';
    subText.style.color = '#f5ea42';
  }

  // Update each color card
  const colors = ['red', 'blue', 'green', 'yellow'];
  colors.forEach(col => {
    const card = document.getElementById(`card-${col}`);
    const badge = card.querySelector('.card-status-badge');
    const ownerEl = document.getElementById(`owner-${col}`);

    // Check if someone picked this color
    const picker = lobby.players.find(p => p.color === col);

    card.classList.remove('selected', 'disabled');

    if (!picker) {
      // Free to pick
      badge.textContent = 'AVAILABLE';
      ownerEl.textContent = 'Available';
      ownerEl.style.color = 'var(--text-secondary)';
    } else if (picker.id === myPlayerId) {
      // Picked by THIS laptop
      card.classList.add('selected');
      badge.textContent = isReady ? 'READY!' : 'YOUR PICK';
      ownerEl.textContent = `${picker.teamName} (You)`;
      ownerEl.style.color = '#69f0ae';
    } else {
      // Picked by ANOTHER laptop
      card.classList.add('disabled');
      badge.textContent = picker.ready ? 'LOCKED (READY)' : 'LOCKED';
      ownerEl.textContent = `Chosen by ${picker.teamName}`;
      ownerEl.style.color = '#ff5252';
    }
  });
}

// Click event for color cards
colorCards.forEach(card => {
  card.addEventListener('mouseenter', () => {
    if (!card.classList.contains('disabled')) {
      playSound(sfxHover);
    }
  });

  card.addEventListener('click', () => {
    const colorId = card.getAttribute('data-color');
    if (card.classList.contains('disabled')) {
      showToast('Warna ini sudah dipilih oleh kelompok laptop lain!');
      return;
    }
    if (isReady) {
      showToast('Batalkan status READY terlebih dahulu untuk mengganti warna!');
      return;
    }

    playSound(sfxSelect);
    socket.emit('select_color', colorId);
  });
});

// Click event for READY button
btnReady.addEventListener('click', () => {
  if (!myColor) return;
  playSound(sfxSelect);
  socket.emit('toggle_ready');
});

// Server notifications & errors
socket.on('error_message', (msg) => {
  showToast(msg);
});

// Game Started event from Host
socket.on('game_started', (data) => {
  console.log('Game Started by Host!', data);
  startIntroSequence(data);
});

// All 10 Crewmates in game lore
const ALL_10_COLORS = ['red', 'blue', 'green', 'yellow', 'pink', 'cyan', 'orange', 'purple', 'black', 'white'];

function startIntroSequence(gameData) {
  const introScreen = document.getElementById('screen-intro');
  const phaseShhh = document.getElementById('phase-shhh');
  const phaseReveal = document.getElementById('phase-reveal');
  const lineupContainer = document.getElementById('player-lineup-container');

  // STEP 1: Fade out to black
  if (blackCurtain) blackCurtain.classList.add('fade-in');

  setTimeout(() => {
    // Hide lobby, show intro with silent SHHH
    document.getElementById('screen-lobby').classList.remove('active');
    introScreen.classList.add('active');
    phaseShhh.style.display = 'flex';
    phaseShhh.style.opacity = '1';
    phaseReveal.classList.remove('active');

    // Build the 10-crewmate clustered lineup
    buildCrewmateLineup(lineupContainer);

    // Fade in to reveal SHHH (WITHOUT sound)
    if (blackCurtain) blackCurtain.classList.remove('fade-in');

    // STEP 2: After 2.3 seconds of silent SHHH, fade out to black
    setTimeout(() => {
      if (blackCurtain) blackCurtain.classList.add('fade-in');

      // STEP 3: Switch to CREWMATE reveal with sound
      setTimeout(() => {
        phaseShhh.style.display = 'none';
        phaseReveal.classList.add('active');

        // Play round start reveal audio HERE!
        playSound(sfxRoundstart);

        // Fade in to reveal the Crewmate lineup
        if (blackCurtain) blackCurtain.classList.remove('fade-in');

        // STEP 4: After 3.5s of role reveal, fade to black and transition to Screen 3 (Map)
        setTimeout(() => {
          if (blackCurtain) blackCurtain.classList.add('fade-in');
          setTimeout(() => {
            introScreen.classList.remove('active');
            phaseReveal.classList.remove('active');
            transitionToMapScreen();
            if (blackCurtain) blackCurtain.classList.remove('fade-in');
          }, 500);
        }, 3500);
      }, 500);

    }, 2200);

  }, 500);
}

// Build 10-crewmate tight cluster formation (matching official Among Us reveal)
function buildCrewmateLineup(container) {
  container.innerHTML = '';
  const myChosenColor = myColor || 'red';
  const otherColors = ALL_10_COLORS.filter(c => c !== myChosenColor);

  const leftColors = otherColors.slice(0, 4);
  const rightColors = otherColors.slice(4);

  // Tight clustered semi-circle formation matching real Among Us
  const leftSlots = [
    { left: '41%', bottom: 32, scale: 1.28, zIndex: 25 },
    { left: '33%', bottom: 46, scale: 1.20, zIndex: 20 },
    { left: '25%', bottom: 58, scale: 1.14, zIndex: 15 },
    { left: '17%', bottom: 68, scale: 1.06, zIndex: 10 }
  ];

  const rightSlots = [
    { left: '59%', bottom: 32, scale: 1.28, zIndex: 25 },
    { left: '67%', bottom: 46, scale: 1.20, zIndex: 20 },
    { left: '75%', bottom: 58, scale: 1.14, zIndex: 15 },
    { left: '82%', bottom: 68, scale: 1.06, zIndex: 10 },
    { left: '88%', bottom: 76, scale: 1.00, zIndex: 8 }
  ];

  // 1. Render Left NPCs
  leftColors.forEach((col, idx) => {
    const slot = leftSlots[idx];
    createLineupCharacter(container, col, slot, false);
  });

  // 2. Render Center Player (Largest, front spotlight, Detective outfit)
  const centerSlot = { left: '50%', bottom: 18, scale: 1.48, zIndex: 35 };
  createLineupCharacter(container, myChosenColor, centerSlot, true);

  // 3. Render Right NPCs
  rightColors.forEach((col, idx) => {
    const slot = rightSlots[idx];
    createLineupCharacter(container, col, slot, false);
  });
}

function createLineupCharacter(container, color, slot, isPlayer) {
  const charDiv = document.createElement('div');
  charDiv.className = 'lineup-char';
  if (isPlayer) charDiv.classList.add('main-player');

  charDiv.style.left = slot.left;
  charDiv.style.bottom = `${slot.bottom}px`;
  charDiv.style.transform = `translateX(-50%) scale(${slot.scale})`;
  charDiv.style.zIndex = slot.zIndex;

  const canvas = document.createElement('canvas');
  canvas.className = 'crewmate-canvas';
  canvas.width = 150;
  canvas.height = 180;
  canvas.setAttribute('data-color', color);
  canvas.setAttribute('data-hat', 'true');

  charDiv.appendChild(canvas);

  // Only the main player gets the glowing nameplate
  if (isPlayer) {
    const nameLabel = document.createElement('div');
    nameLabel.className = 'lineup-name';
    nameLabel.textContent = `${myTeamName} (You)`;
    charDiv.appendChild(nameLabel);
  }

  container.appendChild(charDiv);

  if (isPlayer) {
    // Player gets the iconic Detective wide fedora & archaeologist coat from Image 1
    const fedoraHat = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png';
    const trenchcoat = '/assets/costumes/archaeologist.png';
    drawColoredCrewmate(canvas, color, true, fedoraHat, trenchcoat);
  } else {
    drawColoredCrewmate(canvas, color, true);
  }
}

// Quick URL testing query parameter (?test=shhh, ?test=reveal, or ?test=map)
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const testMode = params.get('test');
  if (testMode === 'shhh') {
    myColor = 'blue';
    myTeamName = 'Laptop 2';
    startIntroSequence({});
  } else if (testMode === 'reveal') {
    myColor = 'blue';
    myTeamName = 'Laptop 2';
    startIntroSequence({});
    // Skip shhh immediately to reveal
    document.getElementById('phase-shhh').style.display = 'none';
    document.getElementById('phase-reveal').classList.add('active');
  } else if (testMode === 'map') {
    myColor = 'cyan';
    myTeamName = 'Laptop 1';
    transitionToMapScreen();
  } else if (testMode === 'room') {
    myColor = 'cyan';
    myTeamName = 'Laptop 1';
    const roomId = params.get('id') || 'electrical';
    transitionToMapScreen();
    openRoomScreen(roomId);
  } else if (testMode === 'meeting') {
    myColor = 'cyan';
    myTeamName = 'Laptop 1';
    investigationState.interrogated = 10;
    transitionToMeetingScreen();
  } else if (testMode === 'waiting') {
    myColor = 'cyan';
    myTeamName = 'Laptop 1';
    transitionToWaitingScreen();
  } else if (testMode === 'act2') {
    myColor = 'cyan';
    myTeamName = 'Laptop 1';
    startAct2Investigation();
  } else if (testMode === 'top3') {
    myColor = 'cyan';
    myTeamName = 'Laptop 1';
    transitionToTop3Screen();
  } else if (testMode === 'evidence') {
    myColor = 'cyan';
    myTeamName = 'Laptop 1';
    startAct2Investigation();
    openRoomScreen('electrical');
  }
});

/* ==================================================== */
/* SCREEN 3: THE SKELD DETECTIVE MAP & RADAR LOGIC      */
/* ==================================================== */

const screenMap = document.getElementById('screen-map');
const skeldPinsLayer = document.getElementById('skeld-pins-layer');
const hudMyAvatar = document.getElementById('hud-my-avatar');
const hudMyName = document.getElementById('hud-my-name');
const healthStarsContainer = document.getElementById('health-stars-container');
const interrogatedCountElem = document.getElementById('interrogated-count');
const hudActTitle = document.getElementById('hud-act-title');
const btnOpenNotebook = document.getElementById('btn-open-notebook');
const btnCloseNotebook = document.getElementById('btn-close-notebook');
const btnOpenCourtRecord = document.getElementById('btn-open-court-record');
const courtRecordBadge = document.getElementById('court-record-badge');
const modalNotebook = document.getElementById('modal-notebook');
const notebookBadge = document.getElementById('notebook-badge');
const notebookEntriesList = document.getElementById('notebook-entries-list');

// Game Progress & Investigation State
const investigationState = {
  health: 5,
  act: 1, // 1: Interrogation, 2: Crime Scene Evidence, 3: Final Trial
  interrogated: 0,
  totalWitnesses: 10,
  visitedRooms: {},
  clearedWitnesses: {},
  notebook: [],
  courtRecord: [],
  act2ScenesCleared: {},
  act2EvidenceCollected: {},
  wrongAnswers: 0,
  retries: 0
};

// 7 Key Investigation Rooms on The Skeld (10 NPC Witnesses Total)
const SKELD_ROOMS = [
  {
    id: 'cafeteria',
    name: 'CAFETERIA',
    x: 65,
    y: 28,
    witnesses: ['red', 'pink'],
    description: 'Central dining hall. Red was having lunch and Pink was watering plants.'
  },
  {
    id: 'weapons',
    name: 'WEAPONS',
    x: 82,
    y: 26,
    witnesses: ['black'],
    description: 'Asteroid defense room. Black was playing on the defense terminal.'
  },
  {
    id: 'medbay',
    name: 'MEDBAY',
    x: 42,
    y: 35,
    witnesses: ['purple'],
    description: 'Medical research bay. Purple was alone doing a medical scan.'
  },
  {
    id: 'security',
    name: 'SECURITY',
    x: 29,
    y: 47,
    witnesses: ['blue'],
    description: 'CCTV surveillance room. Blue was at the office monitoring cameras.'
  },
  {
    id: 'electrical',
    name: 'ELECTRICAL',
    x: 37,
    y: 62,
    witnesses: ['green', 'yellow'],
    description: 'Power generator room. Green and Yellow were finishing their tasks.'
  },
  {
    id: 'admin',
    name: 'ADMIN',
    x: 69,
    y: 58,
    witnesses: ['orange'],
    description: 'Navigation office. Orange was watching the spaceship radar.'
  },
  {
    id: 'navigation',
    name: 'NAVIGATION',
    x: 91,
    y: 52,
    witnesses: ['cyan', 'white'],
    description: 'Steering cockpit. Cyan was baking and White was studying navigation maps.'
  }
];

function transitionToMapScreen() {
  document.getElementById('screen-lobby').classList.remove('active');
  const introScreen = document.getElementById('screen-intro');
  if (introScreen) introScreen.classList.remove('active');

  screenMap.classList.add('active');

  // Update Top HUD
  if (hudMyAvatar) {
    const pColor = myColor || 'red';
    const fedoraHat = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png';
    const trenchcoat = '/assets/costumes/archaeologist.png';
    drawColoredCrewmate(hudMyAvatar, pColor, true, fedoraHat, trenchcoat);
  }
  if (hudMyName) {
    hudMyName.textContent = myTeamName || 'Detective';
  }

  renderHealthStars(investigationState.health);
  updateInterrogationHUD();
  setupNotebookEvents();
  renderRadarPins();
}

function renderHealthStars(count) {
  if (!healthStarsContainer) return;
  healthStarsContainer.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const star = document.createElement('span');
    star.className = 'star-icon' + (i < count ? '' : ' lost');
    star.textContent = '★';
    healthStarsContainer.appendChild(star);
  }
}

function updateInterrogationHUD() {
  if (interrogatedCountElem) {
    interrogatedCountElem.textContent = `${investigationState.interrogated} / ${investigationState.totalWitnesses}`;
  }
  if (notebookBadge) {
    notebookBadge.textContent = investigationState.notebook.length;
  }

  const isDone = (investigationState.interrogated >= investigationState.totalWitnesses);

  // Real-time progress update to server & host projector
  socket.emit('player_progress_update', {
    interrogated: investigationState.interrogated,
    total: investigationState.totalWitnesses,
    isFinished: isDone
  });

  // When this team reaches 10/10, transition to Waiting Screen instead of cutting off others!
  if (isDone && !investigationState.waitingTriggered) {
    investigationState.waitingTriggered = true;
    showToast('🎉 Semua 10 saksi terverifikasi! Menuju layar tunggu diskusi...');
    setTimeout(() => {
      transitionToWaitingScreen();
    }, 1800);
  }
}

function renderRadarPins() {
  if (!skeldPinsLayer) return;
  skeldPinsLayer.innerHTML = '';

  if (investigationState.act === 2) {
    // Act 2: Highlight 3 Sabotage Crime Scenes
    const act2Scenes = ['electrical', 'medbay', 'security'];
    SKELD_ROOMS.filter(r => act2Scenes.includes(r.id)).forEach(room => {
      const isCleared = !!investigationState.act2ScenesCleared[room.id];
      const pin = document.createElement('div');
      pin.className = 'radar-pin crime-scene' + (isCleared ? ' completed' : '');
      pin.style.left = `${room.x}%`;
      pin.style.top = `${room.y}%`;
      pin.setAttribute('data-room-id', room.id);

      pin.innerHTML = `
        <div class="radar-beacon">
          <div class="radar-wave"></div>
          <div class="radar-wave wave-2"></div>
          <div class="radar-core">🔍</div>
        </div>
        <div class="radar-badge">
          <span class="radar-room-name">${room.name}</span>
          <span class="radar-witness-info">
            ${isCleared ? '✅ BUKTI DIDAPAT' : '⚠️ TKP SABOTASE'}
          </span>
        </div>
      `;

      pin.addEventListener('mouseenter', () => playSound(sfxHover));
      pin.addEventListener('click', () => onRoomPinClicked(room));
      skeldPinsLayer.appendChild(pin);
    });
    return;
  }

  // Act 1: Standard 7 Rooms Interrogation
  SKELD_ROOMS.forEach(room => {
    const isCleared = investigationState.visitedRooms[room.id];
    const pin = document.createElement('div');
    pin.className = 'radar-pin' + (isCleared ? ' completed' : '');
    pin.style.left = `${room.x}%`;
    pin.style.top = `${room.y}%`;
    pin.setAttribute('data-room-id', room.id);

    pin.innerHTML = `
      <div class="radar-beacon">
        <div class="radar-wave"></div>
        <div class="radar-wave wave-2"></div>
        <div class="radar-core"></div>
      </div>
      <div class="radar-badge">
        <span class="radar-room-name">${room.name}</span>
        <span class="radar-witness-info">
          ${isCleared ? '✅ CLEARED' : `👥 ${room.witnesses.length} Witness${room.witnesses.length > 1 ? 'es' : ''}`}
        </span>
      </div>
    `;

    pin.addEventListener('mouseenter', () => {
      playSound(sfxHover);
    });

    pin.addEventListener('click', () => {
      onRoomPinClicked(room);
    });

    skeldPinsLayer.appendChild(pin);
  });
}

function onRoomPinClicked(room) {
  playSound(sfxDoor);
  openRoomScreen(room.id);
}

function addNotebookEntry(witness, statementHtml) {
  investigationState.notebook.push({ witness, statementHtml });

  if (notebookEntriesList) {
    if (investigationState.notebook.length === 1) {
      notebookEntriesList.innerHTML = '';
    }

    const entryDiv = document.createElement('div');
    entryDiv.className = 'notebook-entry';
    entryDiv.innerHTML = `
      <span class="entry-witness">${witness}:</span>
      <span class="entry-statement">${statementHtml}</span>
    `;
    notebookEntriesList.appendChild(entryDiv);
  }

  updateInterrogationHUD();
  if (roomNotebookBadge) {
    roomNotebookBadge.textContent = investigationState.notebook.length;
  }
}

function setupNotebookEvents() {
  if (btnOpenNotebook && modalNotebook) {
    btnOpenNotebook.onclick = () => {
      playSound(sfxSelect);
      modalNotebook.classList.add('active');
    };
  }

  if (btnRoomNotebook && modalNotebook) {
    btnRoomNotebook.onclick = () => {
      playSound(sfxSelect);
      modalNotebook.classList.add('active');
    };
  }

  if (btnCloseNotebook && modalNotebook) {
    btnCloseNotebook.onclick = () => {
      playSound(sfxSelect);
      modalNotebook.classList.remove('active');
    };
  }

  if (modalNotebook) {
    modalNotebook.onclick = (e) => {
      if (e.target === modalNotebook) {
        modalNotebook.classList.remove('active');
      }
    };
  }
}

/* ==================================================== */
/* SCREEN 4: ROOM INVESTIGATION & ACE ATTORNEY LOGIC    */
/* ==================================================== */

const sfxCorrect = document.getElementById('sfx-correct');
const sfxWrong = document.getElementById('sfx-wrong');
const sfxNotify = document.getElementById('sfx-notify');
const sfxDefeat = document.getElementById('sfx-defeat');

// Authentic Ace Attorney SFX
const sfxAaHoldit = document.getElementById('sfx-aa-holdit');
const sfxAaObjection = document.getElementById('sfx-aa-objection');
const sfxAaTakethat = document.getElementById('sfx-aa-takethat');
const sfxAaDeskslam = document.getElementById('sfx-aa-deskslam');
const sfxAaRealization = document.getElementById('sfx-aa-realization');
const sfxAaGavel = document.getElementById('sfx-aa-gavel');
const sfxAaBlip = document.getElementById('sfx-aa-blip');

const modalGameOver = document.getElementById('modal-game-over');
const btnGameOverRetry = document.getElementById('btn-game-over-retry');
const btnGameOverMap = document.getElementById('btn-game-over-map');

const screenRoom = document.getElementById('screen-room');
const btnBackToMap = document.getElementById('btn-back-to-map');
const roomHeaderIcon = document.getElementById('room-header-icon');
const roomHeaderName = document.getElementById('room-header-name');
const roomHealthStars = document.getElementById('room-health-stars');
const btnRoomNotebook = document.getElementById('btn-room-notebook');
const roomNotebookBadge = document.getElementById('room-notebook-badge');
const btnRoomCourtRecord = document.getElementById('btn-room-court-record');
const roomCourtRecordBadge = document.getElementById('room-court-record-badge');
const crimeSceneHotspot = document.getElementById('crime-scene-hotspot');
const hotspotLabel = document.getElementById('hotspot-label');

const modalCourtRecord = document.getElementById('modal-court-record');
const courtRecordGrid = document.getElementById('court-record-grid');
const btnCloseCourtRecord = document.getElementById('btn-close-court-record');

const modalEvidenceAcquired = document.getElementById('modal-evidence-acquired');
const acquiredEvidenceIcon = document.getElementById('acquired-evidence-icon');
const acquiredEvidenceName = document.getElementById('acquired-evidence-name');
const acquiredEvidenceDesc = document.getElementById('acquired-evidence-desc');
const btnDismissEvidence = document.getElementById('btn-dismiss-evidence');

const screenTop3Reveal = document.getElementById('screen-top3-reveal');
const top3CardsRow = document.getElementById('top3-cards-row');
const btnProceedAct3 = document.getElementById('btn-proceed-act3');
const roomBgImage = document.getElementById('room-bg-image');
const roomWitnessesStage = document.getElementById('room-witnesses-stage');
const dramaticBanner = document.getElementById('dramatic-banner');
const bannerSpriteImg = document.getElementById('banner-sprite-img');
const bannerBubbleText = document.getElementById('banner-bubble-text');
const interrogationBox = document.getElementById('interrogation-box');
const interrogationSpeaker = document.getElementById('interrogation-speaker');
const interrogationDialogueBody = document.getElementById('interrogation-dialogue-body');
const interrogationTypewriter = document.getElementById('interrogation-typewriter');
const interrogationChoices = document.getElementById('interrogation-choices');
const interrogationFeedback = document.getElementById('interrogation-feedback');
const feedbackBadge = document.getElementById('feedback-badge');
const feedbackExplanation = document.getElementById('feedback-explanation');
const btnNextWitness = document.getElementById('btn-next-witness');

const ROOM_METADATA = {
  cafeteria: {
    id: 'cafeteria',
    name: 'CAFETERIA',
    icon: '☕',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Cafeteria.png',
    witnesses: ['red', 'pink']
  },
  weapons: {
    id: 'weapons',
    name: 'WEAPONS',
    icon: '🎯',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Weapons.png',
    witnesses: ['black']
  },
  medbay: {
    id: 'medbay',
    name: 'MEDBAY',
    icon: '🧪',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Medbay.png',
    witnesses: ['purple']
  },
  security: {
    id: 'security',
    name: 'SECURITY',
    icon: '📹',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Security.png',
    witnesses: ['blue']
  },
  electrical: {
    id: 'electrical',
    name: 'ELECTRICAL',
    icon: '⚡',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Electrical.png',
    witnesses: ['green', 'yellow']
  },
  admin: {
    id: 'admin',
    name: 'ADMIN',
    icon: '📊',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Admin.png',
    witnesses: ['orange']
  },
  navigation: {
    id: 'navigation',
    name: 'NAVIGATION',
    icon: '🧭',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Navigation.png',
    witnesses: ['cyan', 'white']
  }
};

// 10 Educational English Grammar Questions (Simple Past Tense, strictly 5 options each)
// Directly aligned with Kelas 6 Meetings 1 - 3 & Pre-Test Simple Past Tense
const WITNESS_QUESTIONS = {
  green: {
    witnessColor: 'green',
    roleTitle: 'GREEN (ENGINEER)',
    dialogue: 'Yesterday after lunch, I _____ to the Electrical room to inspect the generator.',
    options: ['went', 'go', 'goes', 'going', 'gone'],
    correct: 'went',
    explanation: 'Hebat! "go" adalah irregular verb. Bentuk Simple Past (Verb 2) untuk menyatakan pergi di masa lampau adalah "went".',
    wrongExplanation: 'Kurang tepat! Kata "yesterday" menunjukkan waktu lampau. Bentuk Verb 2 dari "go" adalah "went", bukan "go" atau "goes".',
    verifiedStatement: 'Green: "Yesterday after lunch, I went to the Electrical room to inspect the generator."'
  },
  yellow: {
    witnessColor: 'yellow',
    roleTitle: 'YELLOW (TECHNICIAN)',
    dialogue: 'Detective, Green and I _____ our task in Electrical ten minutes before the blackout!',
    options: ['finished', 'finish', 'finishes', 'finishing', 'was finish'],
    correct: 'finished',
    explanation: 'Benar! Keterangan "ten minutes before" menunjukkan waktu lampau. Kata kerja beraturan (regular verb) "finish" ditambah akhiran -ed menjadi "finished".',
    wrongExplanation: 'Perhatikan waktu lampaunya! Dalam Simple Past, kata kerja beraturan (regular verb) membutuhkan akhiran -ed ("finished").',
    verifiedStatement: 'Yellow: "Green and I finished our task in Electrical ten minutes before the blackout."'
  },
  red: {
    witnessColor: 'red',
    roleTitle: 'RED (CHEF / GUARD)',
    dialogue: 'During lunch, I _____ a slice of pizza in the Cafeteria before the lights went out!',
    options: ['ate', 'eat', 'eats', 'eating', 'was eat'],
    correct: 'ate',
    explanation: 'Tepat sekali! "eat" adalah kata kerja tidak beraturan (irregular verb). Bentuk Simple Past (Verb 2) dari "eat" adalah "ate".',
    wrongExplanation: 'Kurang tepat! Untuk menceritakan kejadian masa lampau ("before the lights went out"), gunakan Verb 2 dari "eat", yaitu "ate".',
    verifiedStatement: 'Red: "I ate a slice of pizza in the Cafeteria before the lights went out."'
  },
  pink: {
    witnessColor: 'pink',
    roleTitle: 'PINK (BOTANIST)',
    dialogue: 'Yesterday afternoon, I _____ the Cafeteria to water the spaceship hydroponic plants.',
    options: ['visited', 'visit', 'visiting', 'visits', 'was visit'],
    correct: 'visited',
    explanation: 'Tepat sekali! Keterangan waktu "yesterday afternoon" menunjukkan masa lampau. Kata kerja beraturan "visit" ditambah akhiran -ed menjadi "visited".',
    wrongExplanation: 'Perhatikan penanda waktu "yesterday"! Dalam Simple Past Tense, gunakan kata kerja bentuk lampau (Verb 2): "visited".',
    verifiedStatement: 'Pink: "Yesterday afternoon, I visited the Cafeteria to water the spaceship hydroponic plants."'
  },
  purple: {
    witnessColor: 'purple',
    roleTitle: 'PURPLE (CHIEF MEDICAL OFFICER)',
    dialogue: 'I _____ happy and alone in Medbay yesterday doing my medical scan.',
    options: ['was', 'were', 'am', 'is', 'are'],
    correct: 'was',
    explanation: 'Tepat sekali! Untuk subjek tunggal "I" pada waktu lampau ("yesterday"), to be yang digunakan adalah "was".',
    wrongExplanation: 'Kurang tepat! Subjek "I" pada Simple Past Tense berpasangan dengan to be "was", bukan "were" atau "am".',
    verifiedStatement: 'Purple: "I was happy and alone in Medbay yesterday doing my medical scan."'
  },
  blue: {
    witnessColor: 'blue',
    roleTitle: 'BLUE (SECURITY OFFICER)',
    dialogue: 'We _____ at the security office last night monitoring the CCTV cameras.',
    options: ['were', 'was', 'is', 'are', 'being'],
    correct: 'were',
    explanation: 'Luar biasa! Subjek "We" bersifat jamak (plural/lebih dari satu). Dalam Simple Past Tense, to be untuk subjek jamak adalah "were".',
    wrongExplanation: 'Perhatikan subjeknya! "We" adalah subjek jamak (kami/kita). Dalam masa lampau, to be yang tepat adalah "were", bukan "was".',
    verifiedStatement: 'Blue: "We were at the security office last night monitoring the CCTV cameras."'
  },
  orange: {
    witnessColor: 'orange',
    roleTitle: 'ORANGE (ADMIN OFFICER)',
    dialogue: 'I _____ the spaceship radar last night, and everything was completely normal.',
    options: ['watched', 'watch', 'watches', 'watching', 'was watch'],
    correct: 'watched',
    explanation: 'Mantap! Keterangan "last night" menunjukkan peristiwa tadi malam (masa lampau). Bentuk Verb 2 dari "watch" adalah "watched".',
    wrongExplanation: 'Waktu "last night" menandakan Simple Past Tense. Kata kerja beraturan "watch" harus diubah menjadi Verb 2: "watched".',
    verifiedStatement: 'Orange: "I watched the spaceship radar last night, and everything was normal."'
  },
  cyan: {
    witnessColor: 'cyan',
    roleTitle: 'CYAN (NAVIGATOR)',
    dialogue: 'Before our space flight, I _____ a delicious cake in the galley last night.',
    options: ['baked', 'bake', 'bakes', 'baking', 'was bake'],
    correct: 'baked',
    explanation: 'Sempurna! Kata "last night" menandakan Simple Past Tense. Kata kerja "bake" yang berakhiran huruf -e cukup ditambah -d menjadi "baked".',
    wrongExplanation: 'Perhatikan penanda waktu "last night"! Bentuk Verb 2 dari kata kerja beraturan "bake" adalah "baked".',
    verifiedStatement: 'Cyan: "I baked a delicious cake in the galley last night before the flight."'
  },
  white: {
    witnessColor: 'white',
    roleTitle: 'WHITE (SCIENTIST)',
    dialogue: 'I _____ the spaceship navigation map yesterday until my eyes were tired.',
    options: ['studied', 'study', 'studies', 'studying', 'was study'],
    correct: 'studied',
    explanation: 'Bagus sekali! "study" adalah kata kerja beraturan berakhiran konsonan + y. Huruf y berubah menjadi i lalu ditambah -ed: "studied".',
    wrongExplanation: 'Kata kerja "study" pada Simple Past Tense berakhiran konsonan + y, berubah menjadi "studied" (y menjadi i + ed).',
    verifiedStatement: 'White: "I studied the spaceship navigation map yesterday until my eyes were tired."'
  },
  black: {
    witnessColor: 'black',
    roleTitle: 'BLACK (WEAPONS GUNNER)',
    dialogue: 'Yesterday, Orange and I _____ a game on the defense screen before the siren sounded.',
    options: ['played', 'play', 'plays', 'playing', 'was play'],
    correct: 'played',
    explanation: 'Bagus sekali! Keterangan waktu "yesterday" menandakan Simple Past Tense. Kata kerja beraturan "play" berubah menjadi "played".',
    wrongExplanation: 'Ingat ada kata "yesterday"! Untuk kalimat lampau dengan kata kerja beraturan, tambahkan -ed: "played".',
    verifiedStatement: 'Black: "Orange and I played a game on the defense screen before the siren sounded."'
  }
};

/* ==================================================== */
/* ACT 2: 3 CRIME SCENES, EVIDENCE & TOP 3 SUSPECTS     */
/* ==================================================== */

const ACT2_CRIME_SCENES = {
  electrical: {
    id: 'electrical',
    name: 'ELECTRICAL (TKP 1)',
    icon: '⚡',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Electrical.png',
    witnessColor: 'green',
    witnessRole: 'GREEN (ENGINEER)',
    introGreeting: 'Detective! Thank goodness you arrived! Someone just cut the generator wires and damaged the emergency switch! Quick, inspect the glowing sparkle ✨ on that electrical panel!',
    hotspot: { x: 58, y: 55, label: 'GENERATOR SWITCH PANEL' },
    evidence: {
      id: 'torn_fabric',
      icon: '🧵',
      name: 'TORN RED/DARK FABRIC',
      desc: 'A torn piece of dark red fabric caught firmly on the sabotaged emergency switch of the generator.',
      clue: 'Green claims that only RED and BLACK wear red fabric on their uniforms!'
    },
    interrogation: {
      speaker: 'DETECTIVE (YOU)',
      prompt: 'Green, we found this red cloth on the switch! _____ you _____ this electrical wire?!',
      options: ['Did / cut', 'Did / cuts', 'Did / cutted', 'Were / cut', 'Was / cutting'],
      correct: 'Did / cut',
      explanation: 'Hebat! Pada kalimat tanya Simple Past dengan kata bantu "Did", kata kerja utama kembali ke Verb 1 ("cut"). Bentuk V1, V2, V3 dari "cut" adalah sama: cut - cut - cut.',
      wrongExplanation: 'Perhatikan kata bantu "Did"! Setelah "Did", kata kerja kembali ke bentuk dasar Verb 1 ("cut"), bukan "cuts" atau "cutted".',
      testimony: 'Green: "No! I did not cut the wire! I repaired the generator until 14:00, then I went to Cafeteria. But look closely at that red cloth! In this spaceship, only RED and BLACK wear red fabric on their uniforms! Not me!"',
      notebookSummary: 'Green denied cutting the generator wires. He revealed that the red cloth on the switch only matches RED or BLACK!'
    }
  },
  medbay: {
    id: 'medbay',
    name: 'MEDBAY (TKP 2)',
    icon: '🧪',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Medbay.png',
    witnessColor: 'purple',
    witnessRole: 'PURPLE (MEDICAL OFFICER)',
    introGreeting: 'Detective! When the lights went out, I heard a loud BANG from the air vent! There is a suspicious footprint on the floor! Quick, examine that glowing sparkle ✨!',
    hotspot: { x: 48, y: 72, label: 'FLOOR VENTILATION GRATE' },
    evidence: {
      id: 'boot_print',
      icon: '👢',
      name: 'MUDDY BOOT PRINT (SIZE 42)',
      desc: 'A muddy size 42 boot print found right below the opened floor ventilation grate.',
      clue: 'Crew medical records prove only BLACK and GREEN wear Size 42 boots! Red wears size 40.'
    },
    interrogation: {
      speaker: 'DETECTIVE (YOU)',
      prompt: 'Doctor Purple! There is a muddy footprint here! The intruder _____ _____ through the front door, but used the vent!',
      options: ['did not enter', 'did not entered', 'was not enter', 'do not enter', 'not entered'],
      correct: 'did not enter',
      explanation: 'Tepat sekali! Bentuk negatif Simple Past Tense menggunakan rumus "did not" + Verb 1 ("enter"), bukan "entered".',
      wrongExplanation: 'Perhatikan rumus bentuk negatif lampau! Gunakan "did not" diikuti kata kerja dasar Verb 1 ("enter").',
      testimony: 'Purple: "That is correct! The intruder did not enter through the door! I heard a loud BANG from the vent at 14:15! And look at that footprint—it is Size 42! In our spaceship crew record, only BLACK and GREEN wear Size 42 boots! Red only wears small boots (Size 40)!"',
      notebookSummary: 'Doctor Purple analyzed the Size 42 boot print at the vent. Only BLACK and GREEN wear Size 42! Red wears Size 40.'
    }
  },
  security: {
    id: 'security',
    name: 'SECURITY (TKP 3)',
    icon: '📹',
    bg: '/assets/amongus/Among Us/PNGs/Backgrounds (The Skeld)/The Skeld_ Security.png',
    witnessColor: 'blue',
    witnessRole: 'BLUE (SECURITY OFFICER)',
    introGreeting: 'Detective, emergency! Right before the total blackout, the corridor security camera caught someone running! Quick, inspect this 14:15 footage console ✨!',
    hotspot: { x: 52, y: 48, label: 'CCTV FOOTAGE CONSOLE' },
    evidence: {
      id: 'cctv_log',
      icon: '📼',
      name: 'CORRUPTED CCTV TIME-LOG (14:12)',
      desc: 'Corridor CCTV footage at 14:12 capturing a red-suited figure dashing toward Medbay right before the blackout.',
      clue: 'Contradicts Red alibi in Act 1! Red claimed he was in Cafeteria eating cookies alone all afternoon.'
    },
    interrogation: {
      speaker: 'DETECTIVE (YOU)',
      prompt: 'Officer Blue, show us the security footage! What _____ the camera _____ at 14:12?!',
      options: ['did / record', 'did / recorded', 'was / record', 'did / records', 'were / recorded'],
      correct: 'did / record',
      explanation: 'Sempurna! Pada kalimat tanya lampau dengan kata bantu "Did", kata kerja utama kembali ke Verb 1 ("record") tanpa akhiran -ed.',
      wrongExplanation: 'Ingat rumus kalimat tanya lampau: "Did" + Subject + Verb 1! Jadi gunakan "record", bukan "recorded".',
      testimony: 'Blue: "Look at the replay, Detective! At 14:12, the camera recorded someone in a RED suit running toward Medbay! BUT WAIT! In Act 1, Red claimed: \\"I was in Cafeteria eating lunch alone!\\" That was a lie! With this CCTV, 7 other crewmates are 100% cleared! Only RED, BLACK, and GREEN are suspects!"',
      notebookSummary: 'Officer Blue revealed the 14:12 CCTV replay: A red figure ran to Medbay! Red alibi was a lie, and 7 other crewmates are cleared!'
    }
  }
};

const TOP_3_SUSPECTS = [
  {
    color: 'red',
    role: 'CHEF / GUARD',
    title: 'RED CREWMATE',
    clues: '• <strong>Bantahan CCTV:</strong> Tertangkap rekaman CCTV lari ke koridor Medbay jam 14:12, padahal mengaku santai di Cafeteria.<br>• <strong>Kain Merah:</strong> Seragam merahnya cocok dengan robekan kain di tuas sakelar generator.'
  },
  {
    color: 'black',
    role: 'WEAPONS GUNNER',
    title: 'BLACK CREWMATE',
    clues: '• <strong>Jejak Boot 42:</strong> Ukuran sepatunya 42, cocok persis dengan jejak lumpur di ventilasi Medbay.<br>• <strong>Aksen Rompi:</strong> Rompi tempurnya memiliki aksen kain merah tua.<br>• Berada di Weapons sendirian tanpa alibi pendukung.'
  },
  {
    color: 'green',
    role: 'ENGINEER',
    title: 'GREEN CREWMATE',
    clues: '• <strong>Jejak Boot 42:</strong> Sepatu boot kerjanya berukuran 42, cocok dengan jejak ventilasi Medbay.<br>• Berada di TKP Electrical saat kabel generator dipotong pada waktu pemadaman.'
  }
];

let currentRoom = null;
let currentWitnessIndex = 0;
let currentWitnessColor = null;
let currentQuestion = null;
let typewriterTimeout = null;
let isTypewriterActive = false;
let currentDialogueText = '';
let onTypewriterFinished = null;

function renderRoomHealthStars(count) {
  if (roomHealthStars) {
    roomHealthStars.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const star = document.createElement('span');
      star.className = 'star-icon' + (i < count ? '' : ' lost');
      star.textContent = '★';
      roomHealthStars.appendChild(star);
    }
  }
  renderHealthStars(count);
}

function showDramaticBanner(text, isVerified = false) {
  if (!dramaticBanner) return;

  if (bannerSpriteImg) {
    if (!isVerified) {
      // Authentic Ace Attorney HOLD IT! sprite and voice
      bannerSpriteImg.src = '/assets/ace_attorney/sprites/holdit.png';
      bannerSpriteImg.style.display = 'block';
      if (bannerBubbleText) bannerBubbleText.style.display = 'none';
      playSound(sfxAaHoldit || sfxWrong);
      setTimeout(() => { playSound(sfxAaDeskslam || sfxWrong); }, 180);
    } else {
      // Verified banner
      bannerSpriteImg.style.display = 'none';
      if (bannerBubbleText) {
        bannerBubbleText.style.display = 'block';
        bannerBubbleText.textContent = text;
        bannerBubbleText.classList.add('verified');
      }
      playSound(sfxAaRealization || sfxCorrect);
      setTimeout(() => { playSound(sfxCorrect); }, 120);
    }
  } else if (bannerBubbleText) {
    bannerBubbleText.textContent = text;
    if (isVerified) {
      bannerBubbleText.classList.add('verified');
      playSound(sfxAaRealization || sfxCorrect);
    } else {
      bannerBubbleText.classList.remove('verified');
      playSound(sfxAaHoldit || sfxWrong);
    }
  }

  dramaticBanner.classList.add('show');
  setTimeout(() => {
    dramaticBanner.classList.remove('show');
  }, 1100);
}

function triggerScreenShake() {
  if (!screenRoom) return;
  screenRoom.classList.remove('screen-shake');
  void screenRoom.offsetWidth;
  screenRoom.classList.add('screen-shake');
  setTimeout(() => {
    screenRoom.classList.remove('screen-shake');
  }, 500);
}

function typewriteText(fullText, onDone) {
  if (typewriterTimeout) clearTimeout(typewriterTimeout);
  if (!interrogationTypewriter) return;

  fullText = fullText || '';
  isTypewriterActive = true;
  currentDialogueText = fullText;
  onTypewriterFinished = onDone;
  interrogationTypewriter.innerHTML = '';

  let index = 0;

  function nextStep() {
    if (!isTypewriterActive) return;

    if (index >= fullText.length) {
      completeTypewriter();
      return;
    }

    if (fullText.substring(index, index + 5) === '_____') {
      const blankEl = document.createElement('mark');
      blankEl.className = 'typewriter-blank';
      blankEl.id = 'active-question-blank';
      blankEl.textContent = '_____';
      interrogationTypewriter.appendChild(blankEl);
      index += 5;
      typewriterTimeout = setTimeout(nextStep, 150);
      return;
    }

    const char = fullText[index];
    interrogationTypewriter.appendChild(document.createTextNode(char));
    index++;

    // Play subtle Ace Attorney typewriter blip sound on letters
    if (sfxAaBlip && char !== ' ' && index % 2 === 0) {
      try {
        const blipClone = sfxAaBlip.cloneNode();
        blipClone.volume = 0.22;
        blipClone.play().catch(() => {});
      } catch (e) {}
    }

    // Punctuation stops: slow down intentionally for dramatic suspense!
    let delay = 35;
    if (char === ',') {
      delay = 380; // stop a moment on comma
    } else if (char === '.' || char === '!' || char === '?') {
      if (char === '.' && fullText[index] === '.' && fullText[index + 1] === '.') {
        delay = 450;
      } else {
        delay = 680; // stop a few moments on sentence ends
      }
    } else if (char === ';' || char === ':') {
      delay = 450;
    }

    typewriterTimeout = setTimeout(nextStep, delay);
  }

  nextStep();
}

function completeTypewriter() {
  if (typewriterTimeout) clearTimeout(typewriterTimeout);
  typewriterTimeout = null;
  isTypewriterActive = false;

  if (!interrogationTypewriter) return;

  const solvedWord = (currentQuestion && currentQuestion.isSolved) ? currentQuestion.correct : '_____';
  const solvedClass = (currentQuestion && currentQuestion.isSolved) ? 'typewriter-blank solved' : 'typewriter-blank';
  const text = currentDialogueText || '';
  interrogationTypewriter.innerHTML = text.replace(
    /_____/g,
    `<mark class="${solvedClass}" id="active-question-blank">${solvedWord}</mark>`
  );

  if (typeof onTypewriterFinished === 'function') {
    const cb = onTypewriterFinished;
    onTypewriterFinished = null;
    cb();
  }
}

if (interrogationBox) {
  interrogationBox.addEventListener('click', (e) => {
    if (e.target.closest('.choice-chip') || e.target.closest('#btn-next-witness')) return;
    if (isTypewriterActive) {
      completeTypewriter();
    }
  });
}

function openRoomScreen(roomId) {
  if (investigationState.act === 2) {
    openAct2CrimeScene(roomId);
    return;
  }

  const room = ROOM_METADATA[roomId];
  if (!room) return;

  currentRoom = room;
  currentWitnessIndex = 0;

  if (roomHeaderIcon) roomHeaderIcon.textContent = room.icon;
  if (roomHeaderName) roomHeaderName.textContent = room.name;
  renderRoomHealthStars(investigationState.health);
  if (roomNotebookBadge) roomNotebookBadge.textContent = investigationState.notebook.length;

  if (roomBgImage) {
    roomBgImage.src = room.bg;
  }

  screenMap.classList.remove('active');
  screenRoom.classList.add('active');

  let targetIndex = 0;
  for (let i = 0; i < room.witnesses.length; i++) {
    if (!investigationState.clearedWitnesses[room.witnesses[i]]) {
      targetIndex = i;
      break;
    }
  }
  currentWitnessIndex = targetIndex;

  renderRoomWitnesses();
  loadWitnessQuestion(room.witnesses[currentWitnessIndex]);
}

function renderRoomWitnesses() {
  if (!roomWitnessesStage || !currentRoom) return;
  roomWitnessesStage.innerHTML = '';

  currentRoom.witnesses.forEach((wColor, idx) => {
    const isCleared = !!investigationState.clearedWitnesses[wColor];
    const isCurrent = (idx === currentWitnessIndex);

    const slot = document.createElement('div');
    slot.className = 'witness-slot' + (isCurrent ? ' active-witness' : '');
    slot.id = `witness-slot-${wColor}`;

    const bubble = document.createElement('div');
    bubble.className = isCleared ? 'witness-status-cleared' : 'witness-speech-bubble';
    bubble.textContent = isCleared ? '✅ VERIFIED' : (isCurrent ? '💬 TESTIFYING' : '❓ WITNESS');
    slot.appendChild(bubble);

    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 230;
    slot.appendChild(canvas);

    drawColoredCrewmate(canvas, wColor, true);

    slot.onclick = () => {
      playSound(sfxHover);
      currentWitnessIndex = idx;
      renderRoomWitnesses();
      loadWitnessQuestion(wColor);
    };

    roomWitnessesStage.appendChild(slot);
  });
}

function loadWitnessQuestion(wColor) {
  const qData = WITNESS_QUESTIONS[wColor];
  if (!qData) return;
  currentQuestion = qData;
  currentWitnessColor = wColor;

  if (interrogationSpeaker) {
    interrogationSpeaker.textContent = qData.roleTitle;
  }

  if (interrogationFeedback) {
    interrogationFeedback.style.display = 'none';
    interrogationFeedback.classList.remove('incorrect');
  }

  if (interrogationChoices) {
    interrogationChoices.innerHTML = '';
  }

  if (investigationState.clearedWitnesses[wColor]) {
    qData.isSolved = true;
    completeTypewriter();
    if (interrogationFeedback) {
      interrogationFeedback.style.display = 'flex';
      interrogationFeedback.classList.remove('incorrect');
      if (feedbackBadge) feedbackBadge.textContent = 'TERVERIFIKASI';
      if (feedbackExplanation) feedbackExplanation.textContent = qData.verifiedStatement;
      if (btnNextWitness) {
        btnNextWitness.textContent = 'SELANJUTNYA ➡';
        btnNextWitness.onclick = handleNextWitnessClick;
        btnNextWitness.style.display = 'block';
      }
    }
    return;
  }

  qData.isSolved = false;

  // Always bind the continue button to handleNextWitnessClick
  if (btnNextWitness) {
    btnNextWitness.textContent = 'LANJUTKAN ➡';
    btnNextWitness.onclick = handleNextWitnessClick;
  }

  typewriteText(qData.dialogue, () => {
    renderInterrogationChoices(qData);
  });
}

function renderInterrogationChoices(qData) {
  if (!interrogationChoices) return;
  interrogationChoices.innerHTML = '';

  // Exactly 5 options rendered dynamically as chips
  qData.options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'choice-chip';
    btn.textContent = opt;

    btn.onclick = () => {
      handleChoiceSelection(btn, opt, qData);
    };

    interrogationChoices.appendChild(btn);
  });
}

function handleChoiceSelection(buttonEl, selectedOption, qData) {
  if (qData.isSolved) return;

  if (selectedOption === qData.correct) {
    // CORRECT ANSWER
    qData.isSolved = true;
    playSound(sfxCorrect || sfxSelect);
    buttonEl.classList.add('correct');

    const allChips = interrogationChoices.querySelectorAll('.choice-chip');
    allChips.forEach(c => {
      if (c !== buttonEl) {
        c.style.pointerEvents = 'none';
        c.style.opacity = '0.5';
      }
    });

    const blankEl = document.getElementById('active-question-blank');
    if (blankEl) {
      blankEl.textContent = qData.correct;
      blankEl.classList.add('solved');
    }

    showDramaticBanner('VERIFIED!', true);

    // Act 2 Crime Scene handling
    if (qData.isAct2) {
      investigationState.act2ScenesCleared[qData.sceneId] = true;
      const clearedCount = Object.keys(investigationState.act2ScenesCleared).length;
      updateCourtRecordHUD();
      renderRadarPins();
      const currentScene = ACT2_CRIME_SCENES[qData.sceneId];
      if (currentScene) renderAct2Witness(currentScene);
      addNotebookEntry(qData.roleTitle, qData.verifiedStatement);
      socket.emit('player_act2_progress', { sceneId: qData.sceneId });

      if (interrogationFeedback) {
        interrogationFeedback.style.display = 'flex';
        interrogationFeedback.classList.remove('incorrect');
        if (feedbackBadge) feedbackBadge.textContent = 'CONFRONTATION SUCCESSFUL!';
        if (feedbackExplanation) {
          feedbackExplanation.innerHTML = `<strong>${qData.explanation}</strong><br><br><span style="color:#ffd700;font-weight:900;">🗣️ WITNESS TESTIMONY AT CRIME SCENE:</span><br><em style="color:#e0f7fa;">${qData.verifiedStatement}</em>`;
        }
        if (btnNextWitness) {
          if (clearedCount >= 3) {
            btnNextWitness.textContent = '🎉 3/3 SCENES CLEARED (REVEAL TOP 3 SUSPECTS) ➡';
            btnNextWitness.onclick = () => transitionToTop3Screen();
          } else {
            btnNextWitness.textContent = '⬅ BACK TO SKELD MAP';
            btnNextWitness.onclick = () => returnToMapScreen();
          }
          btnNextWitness.style.display = 'block';
        }
      }
      return;
    }

    // Record testimony IMMEDIATELY into Detective Notebook (Act 1)
    const wColor = currentWitnessColor;
    if (!investigationState.clearedWitnesses[wColor]) {
      investigationState.clearedWitnesses[wColor] = true;
      investigationState.interrogated = Object.keys(investigationState.clearedWitnesses).length;
      playSound(sfxNotify);
      addNotebookEntry(qData.roleTitle, qData.verifiedStatement);
      if (roomNotebookBadge) roomNotebookBadge.textContent = investigationState.notebook.length;
      if (notebookBadge) notebookBadge.textContent = investigationState.notebook.length;
      updateInterrogationHUD();
      renderRoomWitnesses();
      showToast(`📝 Alibi ${qData.roleTitle} dicatat di Notebook!`);
    }

    if (interrogationFeedback) {
      interrogationFeedback.style.display = 'flex';
      interrogationFeedback.classList.remove('incorrect');
      if (feedbackBadge) feedbackBadge.textContent = 'BENAR!';
      if (feedbackExplanation) feedbackExplanation.textContent = qData.explanation;
      if (btnNextWitness) {
        btnNextWitness.textContent = 'LANJUTKAN ➡';
        btnNextWitness.onclick = handleNextWitnessClick;
        btnNextWitness.style.display = 'block';
      }
    }

  } else {
    // WRONG ANSWER: Penalty and feedback
    investigationState.wrongAnswers = (investigationState.wrongAnswers || 0) + 1;
    socket.emit('record_wrong_answer');

    playSound(sfxWrong || sfxSelect);
    buttonEl.classList.add('wrong');
    buttonEl.style.pointerEvents = 'none';

    triggerScreenShake();
    showDramaticBanner('HOLD IT!', false);

    investigationState.health = Math.max(0, investigationState.health - 1);
    renderRoomHealthStars(investigationState.health);

    if (interrogationFeedback) {
      interrogationFeedback.style.display = 'flex';
      interrogationFeedback.classList.add('incorrect');
      if (feedbackBadge) feedbackBadge.textContent = 'HOLD IT!';
      if (feedbackExplanation) feedbackExplanation.textContent = qData.wrongExplanation;
      if (btnNextWitness) {
        btnNextWitness.style.display = 'none';
      }
    }

    // CHECK HP: 0 (DEFEAT / GAME OVER)
    if (investigationState.health === 0) {
      showToast('⚠️ Energi detektif habis!');
      setTimeout(() => {
        triggerGameOver();
      }, 750);
    }
  }
}

function handleNextWitnessClick() {
  playSound(sfxSelect);

  // If room has another witness (e.g. Electrical has Green then Yellow)
  if (currentWitnessIndex + 1 < currentRoom.witnesses.length) {
    currentWitnessIndex++;
    renderRoomWitnesses();
    loadWitnessQuestion(currentRoom.witnesses[currentWitnessIndex]);
  } else {
    // All witnesses in this room are finished!
    investigationState.visitedRooms[currentRoom.id] = true;
    updateInterrogationHUD();
    renderRadarPins();
    renderRoomWitnesses();

    if (interrogationSpeaker) interrogationSpeaker.textContent = 'SISTEM DETEKTIF';
    const isDone = (investigationState.interrogated >= investigationState.totalWitnesses);
    if (isDone) {
      interrogationTypewriter.innerHTML = `🎉 <strong>SELURUH 10 SAKSI SELESAI DIINVESTIGASI!</strong> Semua alibi kru The Skeld telah tercatat lengkap di buku catatanmu. Tekan tombol di bawah untuk menuju ruang tunggu persiapan sidang.`;
    } else {
      interrogationTypewriter.innerHTML = `🎉 Ruangan <strong>${currentRoom.name}</strong> selesai diinvestigasi! Semua alibi tersimpan di buku catatan. Tekan tombol <strong>'⬅ PETA SKELD'</strong> di kiri atas untuk berpindah ke ruangan berikutnya.`;
    }
    if (interrogationChoices) interrogationChoices.innerHTML = '';
    if (interrogationFeedback) {
      interrogationFeedback.style.display = 'flex';
      interrogationFeedback.classList.remove('incorrect');
      if (feedbackBadge) feedbackBadge.textContent = 'SELESAI';
      if (feedbackExplanation) feedbackExplanation.textContent = `Progress Investigasi: ${investigationState.interrogated} / ${investigationState.totalWitnesses} Saksi`;
      if (btnNextWitness) {
        if (isDone) {
          btnNextWitness.textContent = '🎉 KE RUANG TUNGGU DISKUSI ➡';
          btnNextWitness.onclick = () => {
            transitionToWaitingScreen();
          };
        } else {
          btnNextWitness.textContent = '⬅ KEMBALI KE PETA';
          btnNextWitness.onclick = () => {
            returnToMapScreen();
          };
        }
      }
    }
  }
}

function triggerGameOver() {
  investigationState.retries = (investigationState.retries || 0) + 1;
  socket.emit('record_retry_penalty');
  playSound(sfxAaGavel || sfxDefeat || sfxWrong);
  if (modalGameOver) {
    modalGameOver.classList.add('active');
  }
}

if (btnGameOverRetry) {
  btnGameOverRetry.onclick = () => {
    playSound(sfxSelect);
    if (modalGameOver) modalGameOver.classList.remove('active');

    // Restore full 5 Health Stars
    investigationState.health = 5;
    renderRoomHealthStars(5);

    // Reset current witness question so student can answer again
    if (currentQuestion) {
      currentQuestion.isSolved = false;
      loadWitnessQuestion(currentWitnessColor);
    }
    showToast('🌟 Energi detektif dipulihkan (5 Bintang)! Coba analisis lagi.');
  };
}

if (btnGameOverMap) {
  btnGameOverMap.onclick = () => {
    playSound(sfxSelect);
    if (modalGameOver) modalGameOver.classList.remove('active');

    // Restore 3 Health Stars for exploring other rooms
    investigationState.health = 3;
    renderRoomHealthStars(3);

    returnToMapScreen();
    showToast('🗺 Kembali ke peta Skeld. Pilih ruangan lain untuk diinvestigasi.');
  };
}

function returnToMapScreen() {
  playSound(sfxDoor);
  if (typewriterTimeout) clearTimeout(typewriterTimeout);
  screenRoom.classList.remove('active');
  screenMap.classList.add('active');
  renderHealthStars(investigationState.health);
  updateInterrogationHUD();
  renderRadarPins();
}

if (btnBackToMap) {
  btnBackToMap.onclick = () => {
    returnToMapScreen();
  };
}

/* ==================================================== */
/* SCREEN 4.5: WAITING SCREEN FOR FINISHED TEAMS        */
/* ==================================================== */

const screenWaiting = document.getElementById('screen-waiting');
const waitingAvatarCanvas = document.getElementById('waiting-avatar-canvas');
const waitingTimerDigits = document.getElementById('waiting-timer-digits');
const waitingTeamsStatus = document.getElementById('waiting-teams-status');
const btnWaitingNotebook = document.getElementById('btn-waiting-notebook');
const hudTimerDisplay = document.getElementById('hud-timer-display');
const roomTimerDisplay = document.getElementById('room-timer-display');

function transitionToWaitingScreen() {
  document.getElementById('screen-lobby').classList.remove('active');
  const introScreen = document.getElementById('screen-intro');
  if (introScreen) introScreen.classList.remove('active');
  if (screenMap) screenMap.classList.remove('active');
  if (screenRoom) screenRoom.classList.remove('active');
  if (screenMeeting) screenMeeting.classList.remove('active');

  if (screenWaiting) screenWaiting.classList.add('active');

  // Render player detective avatar on waiting card
  if (waitingAvatarCanvas) {
    const pColor = myColor || 'red';
    const fedoraHat = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png';
    const trenchcoat = '/assets/costumes/archaeologist.png';
    drawColoredCrewmate(waitingAvatarCanvas, pColor, true, fedoraHat, trenchcoat);
  }
}

if (btnWaitingNotebook) {
  btnWaitingNotebook.addEventListener('click', () => {
    playSound(sfxSelect);
    if (modalNotebook) modalNotebook.classList.add('active');
  });
}

// Receive countdown timer tick from server
socket.on('timer_tick', (data) => {
  const sec = data.remainingSeconds;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

  if (hudTimerDisplay) hudTimerDisplay.textContent = formatted;
  if (roomTimerDisplay) roomTimerDisplay.textContent = formatted;
  if (waitingTimerDigits) waitingTimerDigits.textContent = formatted;

  if (sec <= 60) {
    if (hudTimerDisplay) hudTimerDisplay.style.color = '#ff1744';
    if (roomTimerDisplay) roomTimerDisplay.style.color = '#ff1744';
    if (waitingTimerDigits) waitingTimerDigits.style.color = '#ff1744';
  } else {
    if (hudTimerDisplay) hudTimerDisplay.style.color = '#ffca28';
    if (roomTimerDisplay) roomTimerDisplay.style.color = '#ffca28';
    if (waitingTimerDigits) waitingTimerDigits.style.color = '#ffca28';
  }
});

// Receive live progress of all teams
socket.on('host_progress_update', (data) => {
  if (waitingTeamsStatus && data.finishedCount !== undefined && data.totalPlayers !== undefined) {
    waitingTeamsStatus.textContent = `Menunggu tim detektif lain... (${data.finishedCount} / ${data.totalPlayers} Tim Selesai)`;
  }
});

/* ==================================================== */
/* SCREEN 5: EMERGENCY MEETING & COURTROOM TRIAL LOGIC  */
/* ==================================================== */

const screenMeeting = document.getElementById('screen-meeting');
const meetingSuspectsGrid = document.getElementById('meeting-suspects-grid');
const btnMeetingNotebook = document.getElementById('btn-meeting-notebook');
const btnSkipVote = document.getElementById('btn-skip-vote');
const btnSubmitVote = document.getElementById('btn-submit-vote');
const submitVoteText = document.getElementById('submit-vote-text');
const meetingDiscussionTimer = document.getElementById('meeting-discussion-timer');
const voteStatusMsg = document.getElementById('vote-status-msg');

const modalVoteConfirm = document.getElementById('modal-vote-confirm');
const confirmSuspectName = document.getElementById('confirm-suspect-name');
const confirmAvatarCanvas = document.getElementById('confirm-avatar-canvas');
const btnVoteCancel = document.getElementById('btn-vote-cancel');
const btnVoteLockFinal = document.getElementById('btn-vote-lock-final');

const screenVotingWaiting = document.getElementById('screen-voting-waiting');
const votedAvatarCanvas = document.getElementById('voted-avatar-canvas');
const votedTargetText = document.getElementById('voted-target-text');
const votingWaitingAvatarCanvas = document.getElementById('voting-waiting-avatar-canvas');
const votingTeamsStatus = document.getElementById('voting-teams-status');
const btnVotingWaitingNotebook = document.getElementById('btn-voting-waiting-notebook');

const verdictOverlay = document.getElementById('verdict-overlay');
const verdictHeadline = document.getElementById('verdict-headline');
const verdictDesc = document.getElementById('verdict-desc');
const sabotageWarning = document.getElementById('sabotage-warning');

const sfxEmergency = document.getElementById('sfx-emergency');
const sfxVoteLock = document.getElementById('sfx-vote-lock');
const sfxVoteClick = document.getElementById('sfx-vote-click');
const sfxSabotage = document.getElementById('sfx-sabotage');
const bgmModerato = document.getElementById('bgm-moderato');
const bgmCornered = document.getElementById('bgm-cornered');

let hasVoted = false;
let myVotedSuspect = null;
let selectedSuspectPreview = null;
let discussionSecondsLeft = 60;
let discussionInterval = null;
let isDiscussionPeriod = true;

socket.on('emergency_meeting_started', () => {
  transitionToMeetingScreen();
});

function transitionToMeetingScreen() {
  document.getElementById('screen-lobby').classList.remove('active');
  const introScreen = document.getElementById('screen-intro');
  if (introScreen) introScreen.classList.remove('active');
  if (screenMap) screenMap.classList.remove('active');
  if (screenRoom) screenRoom.classList.remove('active');
  if (screenWaiting) screenWaiting.classList.remove('active');
  if (screenVotingWaiting) screenVotingWaiting.classList.remove('active');

  if (screenMeeting) screenMeeting.classList.add('active');

  // Audio: Emergency siren followed by Phoenix Wright BGM Questioning ~ Moderato
  playSound(sfxEmergency);
  if (bgmModerato) {
    setTimeout(() => {
      bgmModerato.currentTime = 0;
      bgmModerato.volume = 0.55;
      bgmModerato.play().catch(() => {});
    }, 1200);
  }

  showDramaticBanner('EMERGENCY MEETING!', false);
  triggerScreenShake();

  hasVoted = false;
  myVotedSuspect = null;
  selectedSuspectPreview = null;

  // Initialize 1-Minute Discussion Countdown
  startDiscussionCountdown();
  renderMeetingSuspects();
  setupVotingSubmitEvents();
}

function startDiscussionCountdown() {
  if (discussionInterval) clearInterval(discussionInterval);

  // Fast-vote check for quick dev testing (?fastvote=true -> 3 seconds)
  const urlParams = new URLSearchParams(window.location.search);
  discussionSecondsLeft = urlParams.get('fastvote') === 'true' ? 3 : 60;
  isDiscussionPeriod = true;

  updateDiscussionTimerUI();

  discussionInterval = setInterval(() => {
    discussionSecondsLeft--;
    if (discussionSecondsLeft <= 0) {
      clearInterval(discussionInterval);
      discussionInterval = null;
      isDiscussionPeriod = false;
      onDiscussionPeriodFinished();
    } else {
      updateDiscussionTimerUI();
    }
  }, 1000);

  // Easter egg / teacher skip: click timer 3 times to skip discussion timer
  if (meetingDiscussionTimer) {
    let clicks = 0;
    meetingDiscussionTimer.onclick = () => {
      clicks++;
      if (clicks >= 3) {
        clearInterval(discussionInterval);
        discussionInterval = null;
        isDiscussionPeriod = false;
        onDiscussionPeriodFinished();
        showToast('⏭️ Waktu diskusi dilewati!');
      }
    };
  }
}

function updateDiscussionTimerUI() {
  const m = Math.floor(discussionSecondsLeft / 60);
  const s = discussionSecondsLeft % 60;
  const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

  if (meetingDiscussionTimer) {
    meetingDiscussionTimer.textContent = formatted;
    if (discussionSecondsLeft <= 10) {
      meetingDiscussionTimer.style.color = '#ff1744';
    } else {
      meetingDiscussionTimer.style.color = '#ffca28';
    }
  }

  if (btnSubmitVote && isDiscussionPeriod) {
    btnSubmitVote.disabled = true;
    btnSubmitVote.className = 'btn-meeting-action submit-lock locked';
    if (submitVoteText) {
      submitVoteText.textContent = `DISKUSI DULU (${formatted})`;
    }
  }
}

function onDiscussionPeriodFinished() {
  playSound(sfxNotify);
  if (meetingDiscussionTimer) {
    meetingDiscussionTimer.textContent = '00:00 (SELESAI)';
    meetingDiscussionTimer.style.color = '#00ff88';
  }

  if (selectedSuspectPreview) {
    enableSubmitVoteButton();
    if (voteStatusMsg) {
      voteStatusMsg.textContent = '✅ Waktu diskusi selesai! Tekan Kunci Suara untuk konfirmasi keputusan final.';
      voteStatusMsg.style.color = '#00ff88';
    }
  } else {
    if (btnSubmitVote) {
      btnSubmitVote.disabled = true;
      btnSubmitVote.className = 'btn-meeting-action submit-lock locked';
      if (submitVoteText) submitVoteText.textContent = 'PILIH TERSANGKA DAHULU';
    }
    if (voteStatusMsg) {
      voteStatusMsg.textContent = '⏱️ Waktu diskusi selesai. Pilih salah satu kru tersangka atau Skip Vote di atas.';
      voteStatusMsg.style.color = '#ffca28';
    }
  }
}

function enableSubmitVoteButton() {
  if (!btnSubmitVote) return;
  btnSubmitVote.disabled = false;
  btnSubmitVote.className = 'btn-meeting-action submit-lock ready';
  if (submitVoteText) {
    submitVoteText.textContent = 'KUNCI SUARA SEKARANG ➡';
  }
}

function renderMeetingSuspects() {
  if (!meetingSuspectsGrid) return;
  meetingSuspectsGrid.innerHTML = '';

  const suspectColors = ['red', 'blue', 'green', 'yellow', 'pink', 'cyan', 'orange', 'purple', 'black', 'white'];

  suspectColors.forEach(color => {
    const qData = WITNESS_QUESTIONS[color];
    const isCleared = !!investigationState.clearedWitnesses[color];
    const alibiSnippet = isCleared && qData 
      ? qData.verifiedStatement.replace(/^[^:]+:\s*"/, '').replace(/"$/, '')
      : 'Belum diinterogasi (Alibi belum lengkap)';

    const card = document.createElement('div');
    card.className = 'suspect-card';
    card.id = `suspect-card-${color}`;

    card.innerHTML = `
      <div class="suspect-card-header">
        <span class="suspect-name">${color.toUpperCase()}</span>
        <span class="suspect-role-badge">${isCleared ? '✅ ALIBI' : '❓ NO ALIBI'}</span>
      </div>
      <canvas class="suspect-avatar-canvas" id="suspect-canvas-${color}" width="70" height="90"></canvas>
      <div class="suspect-alibi-snippet" title="${alibiSnippet}">"${alibiSnippet}"</div>
      <button class="btn-vote-suspect" data-suspect="${color}">PILIH TERSANGKA</button>
    `;

    card.addEventListener('mouseenter', () => {
      if (!hasVoted) playSound(sfxHover);
    });

    card.addEventListener('click', () => {
      if (!hasVoted) {
        selectSuspectPreview(color);
      }
    });

    meetingSuspectsGrid.appendChild(card);

    // Draw crewmate avatar on canvas
    const canvas = document.getElementById(`suspect-canvas-${color}`);
    if (canvas) {
      drawColoredCrewmate(canvas, color, true);
    }
  });

  if (btnSkipVote) {
    btnSkipVote.classList.remove('selected');
    btnSkipVote.onclick = () => {
      if (!hasVoted) {
        selectSuspectPreview('skip');
      }
    };
  }
}

function selectSuspectPreview(choice) {
  if (hasVoted) return;
  selectedSuspectPreview = choice;
  playSound(sfxVoteClick || sfxSelect);

  // Update UI selection
  const allCards = document.querySelectorAll('.suspect-card');
  allCards.forEach(c => c.classList.remove('selected'));
  if (btnSkipVote) btnSkipVote.classList.remove('selected');

  if (choice === 'skip') {
    if (btnSkipVote) btnSkipVote.classList.add('selected');
    if (isDiscussionPeriod) {
      if (voteStatusMsg) {
        voteStatusMsg.textContent = 'Pilihan sementara: BUKTI BELUM CUKUP (SKIP VOTE). Diskusikan bersama kelompok!';
        voteStatusMsg.style.color = '#ffca28';
      }
    } else {
      enableSubmitVoteButton();
      if (voteStatusMsg) {
        voteStatusMsg.textContent = 'Pilihan: BUKTI BELUM CUKUP (SKIP VOTE). Tekan Kunci Suara untuk konfirmasi.';
        voteStatusMsg.style.color = '#00ff88';
      }
    }
  } else {
    const targetCard = document.getElementById(`suspect-card-${choice}`);
    if (targetCard) targetCard.classList.add('selected');
    if (isDiscussionPeriod) {
      if (voteStatusMsg) {
        voteStatusMsg.textContent = `Pilihan sementara: ${choice.toUpperCase()} CREWMATE. Diskusikan bersama kelompok!`;
        voteStatusMsg.style.color = '#90caf9';
      }
    } else {
      enableSubmitVoteButton();
      if (voteStatusMsg) {
        voteStatusMsg.textContent = `Pilihan: ${choice.toUpperCase()} CREWMATE. Tekan Kunci Suara untuk konfirmasi.`;
        voteStatusMsg.style.color = '#00ff88';
      }
    }
  }
}

function setupVotingSubmitEvents() {
  if (btnSubmitVote) {
    btnSubmitVote.onclick = () => {
      if (isDiscussionPeriod) {
        showToast(`⏳ Waktu diskusi masih berlangsung (${discussionSecondsLeft}s). Diskusikan dulu bersama kelompok!`);
        return;
      }
      if (!selectedSuspectPreview) {
        showToast('⚠️ Pilih salah satu kru tersangka atau Skip Vote di atas!');
        return;
      }
      showVoteConfirmationModal(selectedSuspectPreview);
    };
  }

  if (btnVoteCancel && modalVoteConfirm) {
    btnVoteCancel.onclick = () => {
      playSound(sfxSelect);
      modalVoteConfirm.style.display = 'none';
    };
  }

  if (btnVoteLockFinal && modalVoteConfirm) {
    btnVoteLockFinal.onclick = () => {
      modalVoteConfirm.style.display = 'none';
      lockInVoteFinal(selectedSuspectPreview);
    };
  }

  if (btnMeetingNotebook && modalNotebook) {
    btnMeetingNotebook.onclick = () => {
      playSound(sfxSelect);
      modalNotebook.classList.add('active');
    };
  }
}

function showVoteConfirmationModal(choice) {
  playSound(sfxEmergency);
  if (!modalVoteConfirm) return;

  if (choice === 'skip') {
    if (confirmAvatarCanvas) confirmAvatarCanvas.style.display = 'none';
    if (confirmSuspectName) {
      confirmSuspectName.textContent = '⚠️ BUKTI BELUM CUKUP (SKIP VOTE)';
      confirmSuspectName.style.color = '#ffca28';
    }
  } else {
    if (confirmAvatarCanvas) {
      confirmAvatarCanvas.style.display = 'block';
      drawColoredCrewmate(confirmAvatarCanvas, choice, true);
    }
    if (confirmSuspectName) {
      confirmSuspectName.textContent = `${choice.toUpperCase()} CREWMATE`;
      confirmSuspectName.style.color = getHexForColor(choice);
    }
  }

  modalVoteConfirm.style.display = 'flex';
}

function lockInVoteFinal(choice) {
  if (hasVoted) return;
  hasVoted = true;
  myVotedSuspect = choice;

  playSound(sfxVoteLock || sfxSelect);

  // Send vote to server
  socket.emit('submit_suspect_vote', { suspect: choice });
  showToast('🗳 Suara kelompok berhasil dikunci permanen!');

  // Transition immediately to Voting Waiting Screen!
  transitionToVotingWaitingScreen(choice);
}

function transitionToVotingWaitingScreen(choice) {
  if (screenMeeting) screenMeeting.classList.remove('active');
  if (modalVoteConfirm) modalVoteConfirm.style.display = 'none';
  if (screenVotingWaiting) screenVotingWaiting.classList.add('active');

  const pColor = myColor || 'red';
  if (votingWaitingAvatarCanvas) {
    const fedoraHat = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png';
    const trenchcoat = '/assets/costumes/archaeologist.png';
    drawColoredCrewmate(votingWaitingAvatarCanvas, pColor, true, fedoraHat, trenchcoat);
  }

  if (choice === 'skip') {
    if (votedAvatarCanvas) votedAvatarCanvas.style.display = 'none';
    if (votedTargetText) {
      votedTargetText.textContent = '⚠️ BUKTI BELUM CUKUP (SKIP VOTE)';
      votedTargetText.style.color = '#ffca28';
    }
  } else {
    if (votedAvatarCanvas) {
      votedAvatarCanvas.style.display = 'block';
      drawColoredCrewmate(votedAvatarCanvas, choice, true);
    }
    if (votedTargetText) {
      votedTargetText.textContent = `${choice.toUpperCase()} CREWMATE`;
      votedTargetText.style.color = getHexForColor(choice);
    }
  }

  if (btnVotingWaitingNotebook && modalNotebook) {
    btnVotingWaitingNotebook.onclick = () => {
      playSound(sfxSelect);
      modalNotebook.classList.add('active');
    };
  }
}

// Receive live voting progress
socket.on('vote_recorded', (data) => {
  if (votingTeamsStatus && data.voterCount !== undefined && data.totalPlayers !== undefined) {
    votingTeamsStatus.textContent = `Menunggu kelompok lain menyelesaikan voting... (${data.voterCount} / ${data.totalPlayers} Tim Selesai)`;
  }
});

// Receive Verdict Announcement from Host / Server
socket.on('verdict_commenced', (data) => {
  playSound(sfxAaGavel);
  showDramaticBanner('OBJECTION!', false);
  triggerScreenShake();

  setTimeout(() => {
    if (verdictOverlay) {
      verdictOverlay.classList.add('active');
      if (verdictHeadline) verdictHeadline.textContent = data.title || 'INSUFFICIENT EVIDENCE!';
      if (verdictDesc) verdictDesc.innerHTML = data.description;
    }

    // After 3.5s, trigger the Sabotage Blackout cliffhanger!
    setTimeout(() => {
      playSound(sfxSabotage);
      triggerScreenShake();
      if (sabotageWarning) sabotageWarning.style.display = 'block';

      // Dramatic screen flicker into pitch black
      const container = document.getElementById('game-container');
      if (container) {
        container.classList.add('blackout-active');
        setTimeout(() => container.classList.remove('blackout-active'), 150);
        setTimeout(() => container.classList.add('blackout-active'), 300);
        setTimeout(() => container.classList.remove('blackout-active'), 450);
        setTimeout(() => container.classList.add('blackout-active'), 600);
      }

      // After 7s, transition smoothly into ACT 2 (Physical Evidence Investigation)
      setTimeout(() => {
        if (container) container.classList.remove('blackout-active');
        if (verdictOverlay) verdictOverlay.classList.remove('active');
        if (screenMeeting) screenMeeting.classList.remove('active');
        if (screenVotingWaiting) screenVotingWaiting.classList.remove('active');
        startAct2Investigation();
      }, 7000);

    }, 3500);

  }, 1000);
});

/* ==================================================== */
/* ACT 2: CRIME SCENES, POINT-AND-CLICK & COURT RECORD  */
/* ==================================================== */

let currentAct2Scene = null;

function openAct2CrimeScene(roomId) {
  const scene = ACT2_CRIME_SCENES[roomId];
  if (!scene) return;
  currentAct2Scene = scene;

  if (roomHeaderIcon) roomHeaderIcon.textContent = scene.icon;
  if (roomHeaderName) roomHeaderName.textContent = scene.name;
  renderRoomHealthStars(investigationState.health);
  if (roomNotebookBadge) roomNotebookBadge.textContent = investigationState.notebook.length;
  updateCourtRecordHUD();

  if (roomBgImage) roomBgImage.src = scene.bg;

  screenMap.classList.remove('active');
  screenRoom.classList.add('active');

  const isEvidenceGot = !!investigationState.act2EvidenceCollected[scene.evidence.id];
  const isSceneCleared = !!investigationState.act2ScenesCleared[scene.id];

  // Render the witness immediately so room is never empty!
  renderAct2Witness(scene);

  if (!isEvidenceGot) {
    // 1. Evidence not yet collected: show sparkling hotspot & witness calls out to detective
    if (crimeSceneHotspot) {
      crimeSceneHotspot.style.display = 'flex';
      crimeSceneHotspot.style.left = `${scene.hotspot.x}%`;
      crimeSceneHotspot.style.top = `${scene.hotspot.y}%`;
      if (hotspotLabel) hotspotLabel.textContent = scene.hotspot.label;

      crimeSceneHotspot.onclick = () => {
        acquireEvidence(scene);
      };
    }

    if (interrogationSpeaker) interrogationSpeaker.textContent = scene.witnessRole;
    typewriteText(scene.introGreeting);
    if (interrogationChoices) interrogationChoices.innerHTML = '';
    if (interrogationFeedback) interrogationFeedback.style.display = 'none';
  } else {
    // 2. Evidence collected: hide hotspot and load interrogation confrontation
    if (crimeSceneHotspot) crimeSceneHotspot.style.display = 'none';
    loadAct2Interrogation(scene);
  }
}

function acquireEvidence(scene) {
  playSound(sfxAaRealization);
  playSound(sfxAaTakethat);

  investigationState.act2EvidenceCollected[scene.evidence.id] = true;
  investigationState.courtRecord.push({ ...scene.evidence });
  updateCourtRecordHUD();

  showDramaticBanner('TAKE THAT!', true);

  if (modalEvidenceAcquired) {
    if (acquiredEvidenceIcon) acquiredEvidenceIcon.textContent = scene.evidence.icon;
    if (acquiredEvidenceName) acquiredEvidenceName.textContent = scene.evidence.name;
    if (acquiredEvidenceDesc) acquiredEvidenceDesc.textContent = scene.evidence.desc;
    modalEvidenceAcquired.style.display = 'flex';
  }

  if (btnDismissEvidence) {
    btnDismissEvidence.onclick = () => {
      playSound(sfxSelect);
      modalEvidenceAcquired.style.display = 'none';
      if (crimeSceneHotspot) crimeSceneHotspot.style.display = 'none';
      renderAct2Witness(scene);
      loadAct2Interrogation(scene);
    };
  }
}

function renderAct2Witness(scene) {
  if (!roomWitnessesStage) return;
  roomWitnessesStage.innerHTML = '';

  const isEvidenceGot = !!investigationState.act2EvidenceCollected[scene.evidence.id];
  const isCleared = !!investigationState.act2ScenesCleared[scene.id];

  const slot = document.createElement('div');
  slot.className = 'witness-slot active-witness';

  const bubble = document.createElement('div');
  bubble.className = isCleared ? 'witness-status-cleared' : 'witness-speech-bubble';
  if (isCleared) {
    bubble.textContent = '✅ VERIFIED';
  } else if (!isEvidenceGot) {
    bubble.textContent = '💬 "DETECTIVE, OVER HERE!"';
  } else {
    bubble.textContent = '❓ INTERROGATING';
  }
  slot.appendChild(bubble);

  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 230;
  slot.appendChild(canvas);

  drawColoredCrewmate(canvas, scene.witnessColor, true);
  roomWitnessesStage.appendChild(slot);
}

function loadAct2Interrogation(scene) {
  const isCleared = !!investigationState.act2ScenesCleared[scene.id];

  currentQuestion = {
    roleTitle: scene.interrogation.speaker,
    dialogue: scene.interrogation.prompt,
    options: scene.interrogation.options,
    correct: scene.interrogation.correct,
    explanation: scene.interrogation.explanation,
    wrongExplanation: scene.interrogation.wrongExplanation,
    verifiedStatement: scene.interrogation.testimony,
    isSolved: isCleared,
    isAct2: true,
    sceneId: scene.id
  };

  currentWitnessColor = scene.witnessColor;

  if (interrogationSpeaker) interrogationSpeaker.textContent = scene.interrogation.speaker;
  if (interrogationFeedback) {
    interrogationFeedback.style.display = 'none';
    interrogationFeedback.classList.remove('incorrect');
  }

  if (isCleared) {
    completeTypewriter();
    if (interrogationFeedback) {
      interrogationFeedback.style.display = 'flex';
      if (feedbackBadge) feedbackBadge.textContent = 'CRIME SCENE CLEARED';
      if (feedbackExplanation) {
        feedbackExplanation.innerHTML = `<strong>${scene.interrogation.explanation}</strong><br><br><span style="color:#ffd700;font-weight:900;">🗣️ WITNESS TESTIMONY AT CRIME SCENE:</span><br><em style="color:#e0f7fa;">${scene.interrogation.testimony}</em>`;
      }
      if (btnNextWitness) {
        const clearedCount = Object.keys(investigationState.act2ScenesCleared).length;
        if (clearedCount >= 3) {
          btnNextWitness.textContent = '🎉 3/3 SCENES CLEARED (REVEAL TOP 3 SUSPECTS) ➡';
          btnNextWitness.onclick = () => transitionToTop3Screen();
        } else {
          btnNextWitness.textContent = '⬅ BACK TO SKELD MAP';
          btnNextWitness.onclick = () => returnToMapScreen();
        }
        btnNextWitness.style.display = 'block';
      }
    }
    return;
  }

  typewriteText(scene.interrogation.prompt, () => {
    renderInterrogationChoices(currentQuestion);
  });
}

function updateCourtRecordHUD() {
  const count = investigationState.courtRecord.length;
  if (courtRecordBadge) courtRecordBadge.textContent = `${count} / 3`;
  if (roomCourtRecordBadge) roomCourtRecordBadge.textContent = `${count} / 3`;
  if (interrogatedCountElem && investigationState.act === 2) {
    interrogatedCountElem.textContent = `${Object.keys(investigationState.act2ScenesCleared).length} / 3 TKP`;
  }
}

function startAct2Investigation() {
  investigationState.act = 2;
  investigationState.health = 5;

  if (hudActTitle) hudActTitle.textContent = 'ACT 2: PHYSICAL EVIDENCE';
  if (interrogatedCountElem) interrogatedCountElem.textContent = `${Object.keys(investigationState.act2ScenesCleared).length} / 3 TKP`;

  if (btnOpenCourtRecord) btnOpenCourtRecord.style.display = 'inline-flex';
  if (btnRoomCourtRecord) btnRoomCourtRecord.style.display = 'inline-flex';

  setupCourtRecordEvents();
  transitionToMapScreen();
  renderRadarPins();
  showToast('⚠️ ACT 2: Selidiki 3 Tempat Kejadian Perkara (TKP) di The Skeld!');
}

function setupCourtRecordEvents() {
  if (btnOpenCourtRecord && modalCourtRecord) {
    btnOpenCourtRecord.onclick = () => {
      playSound(sfxSelect);
      renderCourtRecordGrid();
      modalCourtRecord.classList.add('active');
    };
  }

  if (btnRoomCourtRecord && modalCourtRecord) {
    btnRoomCourtRecord.onclick = () => {
      playSound(sfxSelect);
      renderCourtRecordGrid();
      modalCourtRecord.classList.add('active');
    };
  }

  if (btnCloseCourtRecord && modalCourtRecord) {
    btnCloseCourtRecord.onclick = () => {
      playSound(sfxSelect);
      modalCourtRecord.classList.remove('active');
    };
  }

  if (modalCourtRecord) {
    modalCourtRecord.onclick = (e) => {
      if (e.target === modalCourtRecord) {
        modalCourtRecord.classList.remove('active');
      }
    };
  }
}

function renderCourtRecordGrid() {
  if (!courtRecordGrid) return;
  courtRecordGrid.innerHTML = '';

  const allPossibleEvidence = [
    ACT2_CRIME_SCENES.electrical.evidence,
    ACT2_CRIME_SCENES.medbay.evidence,
    ACT2_CRIME_SCENES.security.evidence
  ];

  allPossibleEvidence.forEach(ev => {
    const isCollected = !!investigationState.act2EvidenceCollected[ev.id];
    const card = document.createElement('div');
    card.className = 'court-record-card' + (isCollected ? '' : ' empty');

    if (isCollected) {
      card.innerHTML = `
        <div class="record-icon">${ev.icon}</div>
        <div class="record-name">${ev.name}</div>
        <p class="record-desc">${ev.desc}</p>
        <span class="record-clue-badge">${ev.clue}</span>
      `;
    } else {
      card.innerHTML = `
        <div class="record-icon">❓</div>
        <div class="record-name">BUKTI BELUM DITEMUKAN</div>
        <p class="record-desc">Selidiki ruangan TKP untuk mengamankan bukti fisik ini.</p>
      `;
    }

    courtRecordGrid.appendChild(card);
  });
}

function transitionToTop3Screen() {
  document.getElementById('screen-lobby').classList.remove('active');
  const introScreen = document.getElementById('screen-intro');
  if (introScreen) introScreen.classList.remove('active');
  if (screenMap) screenMap.classList.remove('active');
  if (screenRoom) screenRoom.classList.remove('active');
  if (screenMeeting) screenMeeting.classList.remove('active');
  if (screenWaiting) screenWaiting.classList.remove('active');

  if (screenTop3Reveal) screenTop3Reveal.classList.add('active');

  playSound(sfxAaTakethat);
  playSound(sfxAaRealization);

  renderTop3Cards();

  if (btnProceedAct3) {
    btnProceedAct3.onclick = () => {
      playSound(sfxSelect);
      transitionToAct3Trial();
    };
  }
}

function renderTop3Cards() {
  if (!top3CardsRow) return;
  top3CardsRow.innerHTML = '';

  TOP_3_SUSPECTS.forEach(s => {
    const card = document.createElement('div');
    card.className = 'top3-card';
    card.id = `top3-card-${s.color}`;

    card.innerHTML = `
      <span class="top3-card-role">${s.role}</span>
      <canvas class="top3-card-canvas" id="top3-canvas-${s.color}" width="100" height="125"></canvas>
      <div class="top3-card-name">${s.title}</div>
      <div class="top3-card-clues">${s.clues}</div>
    `;

    top3CardsRow.appendChild(card);

    const canvas = document.getElementById(`top3-canvas-${s.color}`);
    if (canvas) {
      drawColoredCrewmate(canvas, s.color, true);
    }
  });
}

/* ==================================================== */
/* ACT 3: FINAL COURTROOM TRIAL & CERTIFICATE LOGIC     */
/* ==================================================== */

const screenAct3Trial = document.getElementById('screen-act3-trial');
const act3HealthStars = document.getElementById('act3-health-stars');
const btnAct3CourtRecord = document.getElementById('btn-act3-court-record');
const act3RecordBadge = document.getElementById('act3-record-badge');
const act3SuspectsRow = document.getElementById('act3-suspects-row');
const act3EvidenceRow = document.getElementById('act3-evidence-row');
const act3Blank1 = document.getElementById('act3-blank-1');
const act3Blank2 = document.getElementById('act3-blank-2');
const act3ChoicesGrid = document.getElementById('act3-choices-grid');
const btnSubmitAccusation = document.getElementById('btn-submit-accusation');
const act3FeedbackBanner = document.getElementById('act3-feedback-banner');

const screenPlayerCertificate = document.getElementById('screen-player-certificate');
const certAvatarCanvas = document.getElementById('cert-avatar-canvas');
const certTeamName = document.getElementById('cert-team-name');
const certFlawlessBadge = document.getElementById('cert-flawless-badge');
const certAccuracyVal = document.getElementById('cert-accuracy-val');
const certTimeVal = document.getElementById('cert-time-val');

let act3AccusationState = {
  suspect: null,
  evidenceId: null,
  grammarAnswer: null
};

function transitionToAct3Trial() {
  document.getElementById('screen-lobby').classList.remove('active');
  const introScreen = document.getElementById('screen-intro');
  if (introScreen) introScreen.classList.remove('active');
  if (screenMap) screenMap.classList.remove('active');
  if (screenRoom) screenRoom.classList.remove('active');
  if (screenMeeting) screenMeeting.classList.remove('active');
  if (screenWaiting) screenWaiting.classList.remove('active');
  if (screenTop3Reveal) screenTop3Reveal.classList.remove('active');

  if (screenAct3Trial) screenAct3Trial.classList.add('active');

  renderAct3HealthStars(investigationState.health);
  if (act3RecordBadge) act3RecordBadge.textContent = `${investigationState.courtRecord.length} / 3`;

  // Audio: Phoenix Wright Cornered Variation for Final Voting & Accusation Showdown!
  if (bgmModerato) {
    bgmModerato.pause();
  }
  if (bgmCornered) {
    bgmCornered.currentTime = 0;
    bgmCornered.volume = 0.6;
    bgmCornered.play().catch(() => {});
  }

  showDramaticBanner('COURTROOM IN SESSION', true);
  setupAct3TrialScreen();
}

function renderAct3HealthStars(count) {
  if (!act3HealthStars) return;
  act3HealthStars.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const star = document.createElement('span');
    star.className = 'star-icon' + (i < count ? '' : ' lost');
    star.textContent = '★';
    act3HealthStars.appendChild(star);
  }
}

function setupAct3TrialScreen() {
  // 1. Render 3 Suspects Chips (Red, Black, Green)
  if (act3SuspectsRow) {
    act3SuspectsRow.innerHTML = '';
    TOP_3_SUSPECTS.forEach(s => {
      const chip = document.createElement('div');
      chip.className = 'act3-suspect-chip';
      chip.id = `act3-suspect-${s.color}`;

      chip.innerHTML = `
        <canvas id="act3-canvas-${s.color}" width="50" height="65"></canvas>
        <div class="act3-chip-info">
          <div style="font-family:'Fredoka One',cursive;font-size:1.05rem;color:#fff;">${s.title}</div>
          <div style="font-size:0.75rem;color:#90caf9;">${s.role}</div>
        </div>
      `;

      chip.onclick = () => {
        playSound(sfxSelect);
        act3AccusationState.suspect = s.color;
        document.querySelectorAll('.act3-suspect-chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
      };

      act3SuspectsRow.appendChild(chip);

      const canvas = document.getElementById(`act3-canvas-${s.color}`);
      if (canvas) drawColoredCrewmate(canvas, s.color, true);
    });
  }

  // 2. Render Evidence Row from Court Record
  if (act3EvidenceRow) {
    act3EvidenceRow.innerHTML = '';
    const allEvidence = [
      ACT2_CRIME_SCENES.electrical.evidence,
      ACT2_CRIME_SCENES.medbay.evidence,
      ACT2_CRIME_SCENES.security.evidence
    ];

    allEvidence.forEach(ev => {
      const card = document.createElement('div');
      card.className = 'act3-evidence-card';
      card.id = `act3-evidence-${ev.id}`;

      card.innerHTML = `
        <div style="font-size:1.5rem;">${ev.icon}</div>
        <div style="text-align:left;">
          <div style="font-family:'Fredoka One',cursive;font-size:0.95rem;color:#ffd700;">${ev.name}</div>
          <div style="font-size:0.75rem;color:#b0bec5;">${ev.clue}</div>
        </div>
      `;

      card.onclick = () => {
        playSound(sfxSelect);
        act3AccusationState.evidenceId = ev.id;
        document.querySelectorAll('.act3-evidence-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
      };

      act3EvidenceRow.appendChild(card);
    });
  }

  // 3. Render 5 Grammar Chips for Simple Past Tense Accusation
  if (act3ChoicesGrid) {
    act3ChoicesGrid.innerHTML = '';
    const grammarOptions = [
      'were / went',
      'was / went',
      'were / go',
      'did / gone',
      'was / goes'
    ];

    grammarOptions.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'act3-choice-chip';
      btn.textContent = opt;

      btn.onclick = () => {
        playSound(sfxSelect);
        act3AccusationState.grammarAnswer = opt;
        document.querySelectorAll('.act3-choice-chip').forEach(c => c.classList.remove('selected'));
        btn.classList.add('selected');

        const parts = opt.split(' / ');
        if (act3Blank1) act3Blank1.textContent = parts[0];
        if (act3Blank2) act3Blank2.textContent = parts[1];
      };

      act3ChoicesGrid.appendChild(btn);
    });
  }

  // Court record button in Act 3 HUD
  if (btnAct3CourtRecord && modalCourtRecord) {
    btnAct3CourtRecord.onclick = () => {
      playSound(sfxSelect);
      renderCourtRecordGrid();
      modalCourtRecord.classList.add('active');
    };
  }

  // Submit Accusation Button
  if (btnSubmitAccusation) {
    btnSubmitAccusation.onclick = () => {
      handleFinalAccusationSubmit();
    };
  }
}

function handleFinalAccusationSubmit() {
  if (!act3AccusationState.suspect) {
    showToast('⚠️ Pilih salah satu dari Top 3 Tersangka di Langkah 1!');
    return;
  }
  if (!act3AccusationState.evidenceId) {
    showToast('⚠️ Ajukan 1 barang bukti fisik dari Court Record di Langkah 2!');
    return;
  }
  if (!act3AccusationState.grammarAnswer) {
    showToast('⚠️ Pilih argumen tata bahasa Past Tense di Langkah 3!');
    return;
  }

  playSound(sfxAaTakethat);
  playSound(sfxAaDeskslam);
  showDramaticBanner('TAKE THAT!', true);
  triggerScreenShake();

  socket.emit('submit_final_accusation', {
    suspect: act3AccusationState.suspect,
    evidenceId: act3AccusationState.evidenceId,
    grammarAnswer: act3AccusationState.grammarAnswer
  });
}

// Receive Final Accusation Result
socket.on('final_accusation_result', (data) => {
  if (data.success) {
    playSound(sfxAaGavel);
    playSound(sfxAaRealization);
    showDramaticBanner('OBJECTION!', false);

    if (act3FeedbackBanner) {
      act3FeedbackBanner.style.display = 'block';
      act3FeedbackBanner.className = 'act3-feedback-banner success';
      act3FeedbackBanner.innerHTML = `🎉 <strong>TUDUHAN TEPAT!</strong> Impostor (RED) telah terpojok dan mengakui perbuatannya! Mempersiapkan sertifikat detektif...`;
    }

    // Transition to Certificate after 3.5s
    setTimeout(() => {
      transitionToCertificate(data);
    }, 3500);

  } else {
    // Penalty: wrong answer
    investigationState.health = Math.max(0, investigationState.health - 1);
    renderAct3HealthStars(investigationState.health);
    playSound(sfxWrong);
    showDramaticBanner('HOLD IT!', false);
    triggerScreenShake();

    if (act3FeedbackBanner) {
      act3FeedbackBanner.style.display = 'block';
      act3FeedbackBanner.className = 'act3-feedback-banner error';
      act3FeedbackBanner.innerHTML = `⚠️ <strong>HOLD IT!</strong> ${data.hint}`;
    }

    if (investigationState.health === 0) {
      showToast('⚠️ Energi detektif habis!');
      setTimeout(() => {
        triggerGameOver();
      }, 750);
    }
  }
});

function getHexForColor(c) {
  const map = {
    red: '#c51111',
    blue: '#132ed1',
    green: '#117f2d',
    yellow: '#f5ea42'
  };
  return map[c] || '#00d2ff';
}

function transitionToCertificate(data) {
  if (bgmCornered) {
    bgmCornered.pause();
  }
  if (screenAct3Trial) screenAct3Trial.classList.remove('active');
  if (screenPlayerCertificate) screenPlayerCertificate.classList.add('active');

  const pColor = myColor || 'red';
  if (certAvatarCanvas) {
    const fedoraHat = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png';
    const trenchcoat = '/assets/costumes/archaeologist.png';
    drawColoredCrewmate(certAvatarCanvas, pColor, true, fedoraHat, trenchcoat);
  }

  if (certTeamName) {
    certTeamName.textContent = myTeamName || 'Detective Team';
    certTeamName.style.color = getHexForColor(pColor);
  }

  if (certFlawlessBadge) {
    if (data.isFlawless) {
      certFlawlessBadge.textContent = '👑 FLAWLESS DETECTIVE (0 Defeats / 100% Survival)';
      certFlawlessBadge.style.color = '#ffd700';
    } else {
      certFlawlessBadge.textContent = `⚠️ RESTORED (${data.retries}x Retry Penalty)`;
      certFlawlessBadge.style.color = '#ff9800';
    }
  }

  if (certAccuracyVal) {
    certAccuracyVal.textContent = `${data.accuracy || 100}%`;
  }

  if (certTimeVal && data.finishTime) {
    const sec = Math.round(data.finishTime / 1000);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    certTimeVal.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}

socket.on('act3_trial_started', () => {
  transitionToAct3Trial();
});

socket.on('act2_started', () => {
  startAct2Investigation();
});

socket.on('game_reset', () => {
  console.log('Game Reset by Host');
  showToast('Lobby di-reset oleh Host');
});

// URL Test Query Parameters
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const testMode = params.get('test');
  if (testMode === 'act2') {
    startAct2Investigation();
  } else if (testMode === 'top3') {
    transitionToTop3Screen();
  } else if (testMode === 'act3') {
    transitionToAct3Trial();
  } else if (testMode === 'certificate') {
    transitionToCertificate({
      isFlawless: true,
      retries: 0,
      accuracy: 100,
      finishTime: 754000
    });
  } else if (testMode === 'evidence') {
    startAct2Investigation();
    openAct2CrimeScene('electrical');
  } else if (testMode === 'meeting') {
    transitionToMeetingScreen();
  } else if (testMode === 'vote_confirm') {
    transitionToMeetingScreen();
    selectSuspectPreview('red');
    showVoteConfirmationModal('red');
  } else if (testMode === 'voting_waiting') {
    transitionToVotingWaitingScreen('red');
  }
});
