// Host Projector Dashboard Script
const socket = io();

const sfxRoundstart = document.getElementById('sfx-roundstart');
const sfxStart = sfxRoundstart;
const sfxSelect = document.getElementById('sfx-select');
const blackCurtain = document.getElementById('black-curtain');

function playSound(audioEl) {
  if (audioEl) {
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {});
  }
}

const serverUrlEl = document.getElementById('server-url-display');
const btnLaunch = document.getElementById('btn-launch-game');
const btnReset = document.getElementById('btn-reset-lobby');

// Register as host
socket.emit('host_join');

socket.on('host_init', (data) => {
  if (data.serverIp) {
    serverUrlEl.textContent = `http://${data.serverIp}:3000`;
  }
  renderHostLobby(data.lobby);
});

socket.on('lobby_update', (lobby) => {
  renderHostLobby(lobby);
});

function renderHostLobby(lobby) {
  if (!lobby) return;

  const colors = ['red', 'blue', 'green', 'yellow'];
  let totalConnected = lobby.players.length;
  let readyCount = lobby.players.filter(p => p.ready && p.color).length;

  colors.forEach(col => {
    const slotCard = document.getElementById(`host-slot-${col}`);
    const badge = document.getElementById(`host-badge-${col}`);
    const ownerEl = document.getElementById(`host-owner-${col}`);

    const player = lobby.players.find(p => p.color === col);

    slotCard.classList.remove('connected', 'ready');

    if (!player) {
      badge.textContent = 'WAITING';
      ownerEl.textContent = 'Not Connected';
      ownerEl.style.color = 'var(--text-secondary)';
    } else {
      slotCard.classList.add('connected');
      if (player.ready) {
        slotCard.classList.add('ready');
        badge.textContent = 'READY!';
        ownerEl.textContent = `✅ ${player.teamName}`;
        ownerEl.style.color = '#00ff88';
      } else {
        badge.textContent = 'CHOOSING';
        ownerEl.textContent = `⏳ ${player.teamName}`;
        ownerEl.style.color = '#ffca28';
      }
    }
  });

  // Enable launch button if all 4 are ready, or if at least 1 player is ready (during dev/testing)
  if (readyCount >= 1 && readyCount === totalConnected) {
    btnLaunch.disabled = false;
    btnLaunch.textContent = `🚀 LAUNCH MISSION (${readyCount}/${totalConnected} READY)`;
  } else {
    btnLaunch.disabled = true;
    btnLaunch.textContent = `WAITING PLAYERS (${readyCount}/${totalConnected} READY)`;
  }
}

// Host actions
btnLaunch.addEventListener('click', () => {
  playSound(sfxSelect);
  socket.emit('host_start_game');
  btnLaunch.disabled = true;
  btnLaunch.textContent = 'MISSION LAUNCHED!';
});

socket.on('game_started', (data) => {
  startHostIntroSequence(data);
});

function startHostIntroSequence(gameData) {
  const hostDashboard = document.querySelector('.host-container');
  const introScreen = document.getElementById('screen-intro');
  const phaseShhh = document.getElementById('phase-shhh');
  const phaseReveal = document.getElementById('phase-reveal');
  const lineupContainer = document.getElementById('host-lineup-container');

  // STEP 1: Fade out to black
  if (blackCurtain) blackCurtain.classList.add('fade-in');

  setTimeout(() => {
    hostDashboard.style.display = 'none';
    introScreen.classList.add('active');
    phaseShhh.style.display = 'flex';
    phaseShhh.style.opacity = '1';
    phaseReveal.classList.remove('active');

    // Build the 10-crewmate clustered lineup
    buildHostLineup(lineupContainer);

    // Fade in to reveal SHHH (WITHOUT sound)
    if (blackCurtain) blackCurtain.classList.remove('fade-in');

    // STEP 2: After 2.3 seconds of silent SHHH, fade out to black
    setTimeout(() => {
      if (blackCurtain) blackCurtain.classList.add('fade-in');

      // STEP 3: Switch to CREWMATE reveal with sound
      setTimeout(() => {
        phaseShhh.style.display = 'none';
        phaseReveal.classList.add('active');

        // Play reveal audio HERE on Host projector
        playSound(sfxStart);

        // Fade in to reveal
        if (blackCurtain) blackCurtain.classList.remove('fade-in');

        // STEP 4: After 3.5s, transition to Host Live Investigation Monitor
        setTimeout(() => {
          if (blackCurtain) blackCurtain.classList.add('fade-in');
          setTimeout(() => {
            introScreen.classList.remove('active');
            phaseReveal.classList.remove('active');
            transitionToHostMonitor();
            if (blackCurtain) blackCurtain.classList.remove('fade-in');
          }, 500);
        }, 3500);
      }, 500);

    }, 2200);

  }, 500);
}

function buildHostLineup(container) {
  container.innerHTML = '';
  const colors = ['red', 'blue', 'green', 'yellow', 'pink', 'cyan', 'orange', 'purple', 'black', 'white'];

  const slots = [
    { left: '11%', bottom: 78, scale: 0.93, zIndex: 6 },
    { left: '19%', bottom: 62, scale: 1.02, zIndex: 11 },
    { left: '28%', bottom: 45, scale: 1.12, zIndex: 16 },
    { left: '38%', bottom: 25, scale: 1.25, zIndex: 22 },
    { left: '46%', bottom: 12, scale: 1.45, zIndex: 30 }, // Player 1
    { left: '54%', bottom: 12, scale: 1.45, zIndex: 30 }, // Player 2
    { left: '62%', bottom: 25, scale: 1.25, zIndex: 22 },
    { left: '72%', bottom: 45, scale: 1.12, zIndex: 16 },
    { left: '81%', bottom: 62, scale: 1.02, zIndex: 11 },
    { left: '91%', bottom: 78, scale: 0.93, zIndex: 7 }
  ];

  colors.forEach((col, idx) => {
    const slot = slots[idx];
    const charDiv = document.createElement('div');
    charDiv.className = 'lineup-char';
    charDiv.style.left = slot.left;
    charDiv.style.bottom = `${slot.bottom}px`;
    charDiv.style.transform = `translateX(-50%) scale(${slot.scale})`;
    charDiv.style.zIndex = slot.zIndex;

    const canvas = document.createElement('canvas');
    canvas.className = 'crewmate-canvas';
    canvas.width = 125;
    canvas.height = 155;
    canvas.setAttribute('data-color', col);
    canvas.setAttribute('data-hat', 'true');

    charDiv.appendChild(canvas);
    container.appendChild(charDiv);
    drawColoredCrewmate(canvas, col, true);
  });
}

btnReset.addEventListener('click', () => {
  if (confirm('Reset seluruh lobi ke awal?')) {
    playSound(sfxSelect);
    socket.emit('host_reset_game');
  }
});

/* ==================================================== */
/* SCREEN 3: HOST LIVE INVESTIGATION MONITOR            */
/* ==================================================== */

const screenHostMonitor = document.getElementById('screen-host-monitor');
const teamsProgressGrid = document.getElementById('teams-progress-grid');
const btnHostCallMeeting = document.getElementById('btn-host-call-meeting');
const hostTimerDigits = document.getElementById('host-timer-digits');

// Sync countdown timer from server
socket.on('timer_tick', (data) => {
  const sec = data.remainingSeconds;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (hostTimerDigits) {
    hostTimerDigits.textContent = formatted;
    if (sec <= 60) {
      hostTimerDigits.style.color = '#ff1744';
    } else {
      hostTimerDigits.style.color = '#ffca28';
    }
  }
});

const screenHostMeeting = document.getElementById('screen-host-meeting');
const hostMeetingLiveStatus = document.getElementById('host-meeting-live-status');
const hostSuspectsGrid = document.getElementById('host-suspects-grid');
const hostSkipVotesContainer = document.getElementById('host-skip-votes-container');
const btnHostVerdict = document.getElementById('btn-host-verdict');
const hostVerdictOverlay = document.getElementById('host-verdict-overlay');
const hostAaBanner = document.getElementById('host-aa-banner');
const hostVerdictHeadline = document.getElementById('host-verdict-headline');
const hostVerdictDesc = document.getElementById('host-verdict-desc');
const hostSabotageWarning = document.getElementById('host-sabotage-warning');

const sfxEmergency = document.getElementById('sfx-emergency');
const sfxVoteLock = document.getElementById('sfx-vote-lock');
const sfxSabotage = document.getElementById('sfx-sabotage');
const sfxAaGavel = document.getElementById('sfx-aa-gavel');
const sfxAaObjection = document.getElementById('sfx-aa-objection');
const sfxAaDeskslam = document.getElementById('sfx-aa-deskslam');
const bgmModerato = document.getElementById('bgm-moderato');
const bgmCornered = document.getElementById('bgm-cornered');

const SUSPECT_COLORS = ['red', 'blue', 'green', 'yellow', 'pink', 'cyan', 'orange', 'purple', 'black', 'white'];

const SUSPECT_ROLES = {
  red: 'CHEF / GUARD',
  blue: 'SECURITY OFFICER',
  green: 'ENGINEER',
  yellow: 'TECHNICIAN',
  pink: 'BOTANIST',
  cyan: 'NAVIGATOR',
  orange: 'ADMIN OFFICER',
  purple: 'MEDICAL OFFICER',
  black: 'WEAPONS GUNNER',
  white: 'SCIENTIST'
};

function transitionToHostMonitor() {
  document.querySelector('.host-container').style.display = 'none';
  const introScreen = document.getElementById('screen-intro');
  if (introScreen) introScreen.classList.remove('active');
  if (screenHostMeeting) screenHostMeeting.classList.remove('active');

  screenHostMonitor.classList.add('active');
  renderInitialMonitorGrid();
}

function renderInitialMonitorGrid() {
  if (!teamsProgressGrid) return;
  teamsProgressGrid.innerHTML = '';

  const defaultTeams = [
    { name: 'Laptop 1', color: 'red' },
    { name: 'Laptop 2', color: 'blue' },
    { name: 'Laptop 3', color: 'green' },
    { name: 'Laptop 4', color: 'yellow' }
  ];

  defaultTeams.forEach(t => {
    const card = document.createElement('div');
    card.className = 'team-progress-card';
    card.id = `monitor-card-${t.color}`;

    card.innerHTML = `
      <div class="team-card-title">${t.name}</div>
      <canvas class="team-card-avatar" id="avatar-${t.color}" width="90" height="115"></canvas>
      <div class="team-counter-text" id="counter-${t.color}">0 / 10 Saksi</div>
      <div class="team-progress-bar-container">
        <div class="team-progress-bar-fill" id="bar-${t.color}" style="width: 0%"></div>
      </div>
    `;

    teamsProgressGrid.appendChild(card);

    const canvas = document.getElementById(`avatar-${t.color}`);
    if (canvas) {
      const fedoraHat = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png';
      const trenchcoat = '/assets/costumes/archaeologist.png';
      drawColoredCrewmate(canvas, t.color, true, fedoraHat, trenchcoat);
    }
  });
}

// Receive live progress from players
socket.on('host_progress_update', (data) => {
  if (!data || !data.players) return;

  data.players.forEach(p => {
    if (!p.color) return;
    const card = document.getElementById(`monitor-card-${p.color}`);
    const counterEl = document.getElementById(`counter-${p.color}`);
    const barEl = document.getElementById(`bar-${p.color}`);

    const count = p.interrogated || 0;
    const total = p.totalWitnesses || 10;
    const pct = Math.round((count / total) * 100);

    if (counterEl) counterEl.textContent = `${count} / ${total} Saksi`;
    if (barEl) barEl.style.width = `${pct}%`;

    if (card) {
      if (count >= total) {
        card.classList.add('finished');
      } else {
        card.classList.remove('finished');
      }
    }
  });
});

if (btnHostCallMeeting) {
  btnHostCallMeeting.addEventListener('click', () => {
    playSound(sfxSelect);
    socket.emit('call_emergency_meeting');
  });
}

/* ==================================================== */
/* SCREEN 4: HOST EMERGENCY MEETING & COURTROOM LOGIC   */
/* ==================================================== */

socket.on('emergency_meeting_started', () => {
  transitionToHostMeeting();
});

function transitionToHostMeeting() {
  document.querySelector('.host-container').style.display = 'none';
  const introScreen = document.getElementById('screen-intro');
  if (introScreen) introScreen.classList.remove('active');
  if (screenHostMonitor) screenHostMonitor.classList.remove('active');

  screenHostMeeting.classList.add('active');

  playSound(sfxEmergency);
  if (bgmModerato) {
    setTimeout(() => {
      bgmModerato.currentTime = 0;
      bgmModerato.volume = 0.65;
      bgmModerato.play().catch(() => {});
    }, 1200);
  }

  buildHostMeetingSuspects();
  if (hostMeetingLiveStatus) {
    hostMeetingLiveStatus.textContent = 'Menunggu voting dari 4 Tim Detektif (0 / 4 Tim sudah memilih)...';
  }
}

function buildHostMeetingSuspects() {
  if (!hostSuspectsGrid) return;
  hostSuspectsGrid.innerHTML = '';

  SUSPECT_COLORS.forEach(color => {
    const card = document.createElement('div');
    card.className = 'host-suspect-card';
    card.id = `host-suspect-card-${color}`;

    card.innerHTML = `
      <div class="suspect-card-header">
        <span class="suspect-name">${color.toUpperCase()}</span>
        <span class="suspect-role-badge">${SUSPECT_ROLES[color] || 'CREWMATE'}</span>
      </div>
      <canvas class="suspect-avatar-canvas" id="host-suspect-canvas-${color}" width="75" height="95"></canvas>
      <div class="host-suspect-votes-tray" id="host-votes-tray-${color}">
        <!-- Vote stamps from teams appear here -->
      </div>
    `;

    hostSuspectsGrid.appendChild(card);

    const canvas = document.getElementById(`host-suspect-canvas-${color}`);
    if (canvas) {
      drawColoredCrewmate(canvas, color, true);
    }
  });

  if (hostSkipVotesContainer) {
    hostSkipVotesContainer.innerHTML = '<span class="no-votes-placeholder">Belum ada tim yang memilih Skip</span>';
  }
}

// Receive live votes from all laptops
socket.on('vote_recorded', (data) => {
  playSound(sfxVoteLock);

  if (hostMeetingLiveStatus) {
    hostMeetingLiveStatus.textContent = `Progress Voting: ${data.voterCount} / ${data.totalPlayers} Tim sudah memilih!`;
    if (data.voterCount === data.totalPlayers && data.totalPlayers > 0) {
      hostMeetingLiveStatus.textContent = `🚀 SEMUA ${data.totalPlayers} TIM TELAH MEMILIH! Host silakan ketuk palu sidang.`;
      hostMeetingLiveStatus.style.color = '#00ff88';
    }
  }

  // Clear all trays first
  SUSPECT_COLORS.forEach(c => {
    const tray = document.getElementById(`host-votes-tray-${c}`);
    if (tray) tray.innerHTML = '';
    const card = document.getElementById(`host-suspect-card-${c}`);
    if (card) card.classList.remove('has-votes');
  });
  if (hostSkipVotesContainer) hostSkipVotesContainer.innerHTML = '';

  let skipCount = 0;

  // Render each team's vote
  for (let socketId in data.votes) {
    const v = data.votes[socketId];
    const teamBadge = document.createElement('span');
    teamBadge.className = 'vote-chip-badge';
    teamBadge.textContent = v.teamName || 'Team';
    teamBadge.style.backgroundColor = getHexForColor(v.color);

    if (v.suspect === 'skip') {
      skipCount++;
      if (hostSkipVotesContainer) hostSkipVotesContainer.appendChild(teamBadge);
    } else {
      const tray = document.getElementById(`host-votes-tray-${v.suspect}`);
      const card = document.getElementById(`host-suspect-card-${v.suspect}`);
      if (tray) tray.appendChild(teamBadge);
      if (card) card.classList.add('has-votes');
    }
  }

  if (skipCount === 0 && hostSkipVotesContainer) {
    hostSkipVotesContainer.innerHTML = '<span class="no-votes-placeholder">Belum ada tim yang memilih Skip</span>';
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

// Host triggers the courtroom verdict
if (btnHostVerdict) {
  btnHostVerdict.addEventListener('click', () => {
    playSound(sfxSelect);
    socket.emit('host_trigger_verdict');
  });
}

// Receive verdict broadcast on Host screen
socket.on('verdict_commenced', (data) => {
  playSound(sfxAaGavel);
  playSound(sfxAaDeskslam);

  if (hostAaBanner) {
    hostAaBanner.style.display = 'block';
    setTimeout(() => {
      hostAaBanner.style.display = 'none';
    }, 1800);
  }

  setTimeout(() => {
    if (hostVerdictOverlay) {
      hostVerdictOverlay.classList.add('active');
      if (hostVerdictHeadline) hostVerdictHeadline.textContent = data.title || 'INSUFFICIENT EVIDENCE!';
      if (hostVerdictDesc) hostVerdictDesc.innerHTML = data.description;
    }

    // Sabotage blackout cliffhanger
    setTimeout(() => {
      playSound(sfxSabotage);
      if (hostSabotageWarning) hostSabotageWarning.style.display = 'block';

      const container = document.getElementById('game-container');
      if (container) {
        container.classList.add('blackout-active');
        setTimeout(() => container.classList.remove('blackout-active'), 150);
        setTimeout(() => container.classList.add('blackout-active'), 300);
        setTimeout(() => container.classList.remove('blackout-active'), 450);
        setTimeout(() => container.classList.add('blackout-active'), 600);
      }
      // After 7s, transition into Act 2 Physical Evidence Monitor
      setTimeout(() => {
        if (container) container.classList.remove('blackout-active');
        if (hostVerdictOverlay) hostVerdictOverlay.classList.remove('active');
        if (screenHostMeeting) screenHostMeeting.classList.remove('active');
        socket.emit('host_start_act2');
        transitionToHostAct2Monitor();
      }, 7000);

    }, 3500);

  }, 1000);
});

/* ==================================================== */
/* ACT 2: HOST PHYSICAL EVIDENCE MONITOR                */
/* ==================================================== */

let isAct2Mode = false;

function transitionToHostAct2Monitor() {
  isAct2Mode = true;
  document.querySelector('.host-container').style.display = 'none';
  if (screenHostMeeting) screenHostMeeting.classList.remove('active');
  if (screenHostMonitor) screenHostMonitor.classList.add('active');

  const subtitle = document.querySelector('.monitor-subtitle');
  if (subtitle) {
    subtitle.textContent = 'ACT 2: PHYSICAL EVIDENCE INVESTIGATION · 3 CRIME SCENES';
  }

  const timerLabel = document.querySelector('.host-timer-label');
  if (timerLabel) {
    timerLabel.textContent = '⏱️ SISA WAKTU INVESTIGASI TKP:';
  }

  // Update card counters to 3 TKP
  ['red', 'blue', 'green', 'yellow'].forEach(c => {
    const counterEl = document.getElementById(`counter-${c}`);
    const barEl = document.getElementById(`bar-${c}`);
    if (counterEl) counterEl.textContent = '0 / 3 TKP';
    if (barEl) barEl.style.width = '0%';
  });

  if (btnHostCallMeeting) {
    btnHostCallMeeting.innerHTML = `
      <span>🔍</span>
      <span>TAMPILKAN HASIL TOP 3 TERSANGKA (PROJECTOR) ➡</span>
    `;
    btnHostCallMeeting.onclick = () => {
      playSound(sfxSelect);
      transitionToHostTop3();
    };
  }
}

// Listen for Act 2 live progress
socket.on('host_act2_update', (data) => {
  if (!data || !data.players) return;

  data.players.forEach(p => {
    if (!p.color) return;
    const counterEl = document.getElementById(`counter-${p.color}`);
    const barEl = document.getElementById(`bar-${p.color}`);
    const card = document.getElementById(`monitor-card-${p.color}`);

    const count = p.act2ScenesCount || 0;
    const total = 3;
    const pct = Math.round((count / total) * 100);

    if (counterEl) counterEl.textContent = `${count} / ${total} TKP`;
    if (barEl) barEl.style.width = `${pct}%`;

    if (card) {
      if (count >= total) {
        card.classList.add('finished');
      } else {
        card.classList.remove('finished');
      }
    }
  });
});

socket.on('all_act2_cleared', () => {
  if (btnHostCallMeeting) {
    btnHostCallMeeting.innerHTML = `
      <span>🎉</span>
      <span>SEMUA TIM SELESAI! BUKA TOP 3 TERSANGKA SEKARANG ➡</span>
    `;
    btnHostCallMeeting.style.background = 'linear-gradient(135deg, #00ff88, #00b0ff)';
  }
});

/* ==================================================== */
/* SCREEN 5: HOST TOP 3 REVEAL PROJECTOR                */
/* ==================================================== */

const screenHostTop3 = document.getElementById('screen-host-top3');
const hostTop3CardsRow = document.getElementById('host-top3-cards-row');
const btnHostStartAct3 = document.getElementById('btn-host-start-act3');

const TOP_3_SUSPECTS = [
  {
    color: 'red',
    title: 'RED CREWMATE',
    role: 'CHEF / GUARD',
    clues: '• <strong>Bantahan CCTV:</strong> Tertangkap rekaman CCTV lari ke koridor Medbay jam 14:12, padahal mengaku santai di Cafeteria.<br>• <strong>Kain Merah:</strong> Seragam merahnya cocok dengan robekan kain di tuas sakelar generator.'
  },
  {
    color: 'black',
    title: 'BLACK CREWMATE',
    role: 'WEAPONS GUNNER',
    clues: '• <strong>Jejak Boot 42:</strong> Ukuran sepatunya 42, cocok persis dengan jejak lumpur di ventilasi Medbay.<br>• <strong>Aksen Rompi:</strong> Rompi tempurnya memiliki aksen kain merah tua.<br>• Berada di Weapons sendirian tanpa alibi pendukung.'
  },
  {
    color: 'green',
    title: 'GREEN CREWMATE',
    role: 'ENGINEER',
    clues: '• <strong>Jejak Boot 42:</strong> Sepatu boot kerjanya berukuran 42, cocok dengan jejak ventilasi Medbay.<br>• Berada di TKP Electrical saat kabel generator dipotong pada waktu pemadaman.'
  }
];

function transitionToHostTop3() {
  if (screenHostMonitor) screenHostMonitor.classList.remove('active');
  if (screenHostTop3) screenHostTop3.classList.add('active');

  playSound(sfxAaTakethat);
  playSound(sfxAaRealization);

  renderHostTop3Cards();

  if (btnHostStartAct3) {
    btnHostStartAct3.onclick = () => {
      playSound(sfxSelect);
      socket.emit('host_start_act3');
      transitionToHostAct3();
    };
  }
}

function renderHostTop3Cards() {
  if (!hostTop3CardsRow) return;
  hostTop3CardsRow.innerHTML = '';

  TOP_3_SUSPECTS.forEach(s => {
    const card = document.createElement('div');
    card.className = 'top3-card';
    card.id = `host-top3-card-${s.color}`;

    card.innerHTML = `
      <span class="top3-card-role">${s.role}</span>
      <canvas id="host-top3-canvas-${s.color}" width="110" height="135"></canvas>
      <div class="top3-card-name">${s.title}</div>
      <div class="top3-card-clues">${s.clues}</div>
    `;

    hostTop3CardsRow.appendChild(card);

    const canvas = document.getElementById(`host-top3-canvas-${s.color}`);
    if (canvas) drawColoredCrewmate(canvas, s.color, true);
  });
}

/* ==================================================== */
/* SCREEN 6: HOST ACT 3 FINAL TRIAL & BREAKDOWN         */
/* ==================================================== */

const screenHostAct3Trial = document.getElementById('screen-host-act3-trial');
const hostTrialLiveStatus = document.getElementById('host-trial-live-status');
const hostAct3Stand = document.getElementById('host-act3-stand');
const hostBreakdownOverlay = document.getElementById('host-breakdown-overlay');
const hostAct3Banner = document.getElementById('host-act3-banner');
const hostBreakdownCanvas = document.getElementById('host-breakdown-canvas');
const btnHostShowLeaderboard = document.getElementById('btn-host-show-leaderboard');

const sfxAaTakethat = document.getElementById('sfx-aa-takethat');
const sfxAaRealization = document.getElementById('sfx-aa-realization');
const sfxAaGuilty = document.getElementById('sfx-aa-guilty');

function transitionToHostAct3() {
  if (screenHostTop3) screenHostTop3.classList.remove('active');
  if (screenHostAct3Trial) screenHostAct3Trial.classList.add('active');

  // Audio: Phoenix Wright Cornered Variation for Final Voting & Accusation Showdown!
  if (bgmModerato) {
    bgmModerato.pause();
  }
  if (bgmCornered) {
    bgmCornered.currentTime = 0;
    bgmCornered.volume = 0.65;
    bgmCornered.play().catch(() => {});
  }

  renderHostAct3Stand();

  if (btnHostShowLeaderboard) {
    btnHostShowLeaderboard.onclick = () => {
      playSound(sfxSelect);
      socket.emit('host_trigger_leaderboard');
    };
  }
}

function renderHostAct3Stand() {
  if (!hostAct3Stand) return;
  hostAct3Stand.innerHTML = '';

  TOP_3_SUSPECTS.forEach(s => {
    const card = document.createElement('div');
    card.className = 'stand-card';
    card.id = `stand-card-${s.color}`;

    card.innerHTML = `
      <div style="font-size:0.85rem;font-weight:900;color:#90caf9;margin-bottom:6px;">${s.role}</div>
      <canvas id="stand-canvas-${s.color}" width="120" height="150"></canvas>
      <div style="font-family:'Fredoka One',cursive;font-size:1.35rem;color:#fff;margin-top:8px;">${s.title}</div>
      <div id="stand-accusers-${s.color}" style="font-size:0.8rem;color:#b0bec5;margin-top:6px;">Status: Di bawah sumpah</div>
    `;

    hostAct3Stand.appendChild(card);

    const canvas = document.getElementById(`stand-canvas-${s.color}`);
    if (canvas) drawColoredCrewmate(canvas, s.color, true);
  });
}

// Receive progress from laptops accusing
socket.on('host_act3_progress', (data) => {
  if (!data) return;

  if (hostTrialLiveStatus) {
    hostTrialLiveStatus.textContent = `Progress Sidang: ${data.solvedCount} / ${data.totalPlayers} Tim Berhasil Mengungkap Kebohongan Impostor!`;
  }

  // Trigger Red Breakdown Animation on Projector
  if (data.solvedCount >= 1) {
    triggerRedBreakdown();
  }
});

let breakdownTriggered = false;

function triggerRedBreakdown() {
  if (breakdownTriggered) return;
  breakdownTriggered = true;

  playSound(sfxAaTakethat);
  playSound(sfxAaGavel);

  const redStand = document.getElementById('stand-card-red');
  if (redStand) redStand.classList.add('culprit-shake');

  if (hostAct3Banner) {
    hostAct3Banner.style.display = 'block';
    setTimeout(() => hostAct3Banner.style.display = 'none', 1800);
  }

  setTimeout(() => {
    playSound(sfxAaGuilty);
    if (hostBreakdownOverlay) {
      hostBreakdownOverlay.style.display = 'flex';
      hostBreakdownOverlay.classList.add('active');
    }

    if (hostBreakdownCanvas) {
      drawColoredCrewmate(hostBreakdownCanvas, 'red', true);
    }

    if (btnHostShowLeaderboard) {
      btnHostShowLeaderboard.style.display = 'inline-block';
    }
  }, 1200);
}

/* ==================================================== */
/* SCREEN 7: HOST FINAL LEADERBOARD PODIUM (SOLUTION 3) */
/* ==================================================== */

const screenHostLeaderboard = document.getElementById('screen-host-leaderboard');
const hostPodiumGrid = document.getElementById('host-podium-grid');
const hostLeaderboardTbody = document.getElementById('host-leaderboard-tbody');
const btnHostFinalReset = document.getElementById('btn-host-final-reset');

socket.on('leaderboard_revealed', (data) => {
  renderHostLeaderboard(data.leaderboard);
});

function renderHostLeaderboard(leaderboard) {
  if (bgmCornered) {
    bgmCornered.pause();
  }
  if (screenHostAct3Trial) screenHostAct3Trial.classList.remove('active');
  if (screenHostLeaderboard) screenHostLeaderboard.classList.add('active');

  playSound(sfxRoundstart);

  if (hostPodiumGrid) {
    hostPodiumGrid.innerHTML = '';
    leaderboard.forEach(p => {
      const card = document.createElement('div');
      card.className = `podium-card rank-${p.rank}`;

      const flawlessHtml = p.isFlawless
        ? `<div class="podium-flawless-tag">👑 FLAWLESS DETECTIVE</div>`
        : `<div class="podium-flawless-tag retry-penalty">⚠️ RESTORED (${p.retries}x Retry)</div>`;

      card.innerHTML = `
        <div class="podium-rank-badge">#${p.rank}</div>
        <canvas id="podium-canvas-${p.color}" width="90" height="115"></canvas>
        <div class="podium-team-title">${p.teamName}</div>
        <div class="podium-role-title">${p.title}</div>
        ${flawlessHtml}
        <div class="podium-stats-row">
          <span>Akurasi: ${p.accuracy}%</span>
          <span>Waktu: ${formatSeconds(p.timeSeconds)}</span>
        </div>
      `;

      hostPodiumGrid.appendChild(card);

      const canvas = document.getElementById(`podium-canvas-${p.color}`);
      if (canvas) {
        const fedoraHat = '/assets/amongus/Among Us/PNGs/Playable Characters/Player (Base, Old Version)/Player - Among Us/Hats/hats0035.png';
        const trenchcoat = '/assets/costumes/archaeologist.png';
        drawColoredCrewmate(canvas, p.color, true, fedoraHat, trenchcoat);
      }
    });
  }

  if (hostLeaderboardTbody) {
    hostLeaderboardTbody.innerHTML = '';
    leaderboard.forEach(p => {
      const tr = document.createElement('tr');
      const flawlessText = p.isFlawless
        ? '<span style="color:#ffd700;font-weight:900;">👑 FLAWLESS (0 Defeats)</span>'
        : `<span style="color:#ff9800;">${p.retries}x Retry Penalty</span>`;

      tr.innerHTML = `
        <td><strong style="color:#00d2ff;">#${p.rank}</strong></td>
        <td><strong style="color:${getHexForColor(p.color)};">${p.teamName}</strong></td>
        <td><span style="color:#00ff88;">✅ RED EXPOSED</span></td>
        <td>${flawlessText}</td>
        <td><strong>${p.accuracy}%</strong></td>
        <td>${formatSeconds(p.timeSeconds)}</td>
      `;
      hostLeaderboardTbody.appendChild(tr);
    });
  }

  if (btnHostFinalReset) {
    btnHostFinalReset.onclick = () => {
      if (confirm('Reset seluruh game ke lobby awal?')) {
        playSound(sfxSelect);
        socket.emit('host_reset_game');
        window.location.reload();
      }
    };
  }
}

function formatSeconds(sec) {
  if (!sec) return '00:00';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// URL test query parameter for Host
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const testMode = params.get('test');
  if (testMode === 'monitor') {
    transitionToHostMonitor();
  } else if (testMode === 'meeting') {
    transitionToHostMeeting();
  } else if (testMode === 'act2') {
    transitionToHostAct2Monitor();
  } else if (testMode === 'top3') {
    transitionToHostTop3();
  } else if (testMode === 'act3') {
    transitionToHostAct3();
  } else if (testMode === 'leaderboard') {
    renderHostLeaderboard([
      { rank: 1, title: '👑 MASTER DETECTIVE', teamName: 'Laptop 1', color: 'red', solved: true, retries: 0, isFlawless: true, accuracy: 100, timeSeconds: 645 },
      { rank: 2, title: '🔍 SENIOR INSPECTOR', teamName: 'Laptop 2', color: 'blue', solved: true, retries: 0, isFlawless: true, accuracy: 93, timeSeconds: 710 },
      { rank: 3, title: '📋 JUNIOR INVESTIGATOR', teamName: 'Laptop 3', color: 'green', solved: true, retries: 1, isFlawless: false, accuracy: 88, timeSeconds: 780 },
      { rank: 4, title: '🛠️ ROOKIE CREWMATE', teamName: 'Laptop 4', color: 'yellow', solved: true, retries: 2, isFlawless: false, accuracy: 78, timeSeconds: 840 }
    ]);
  }
});
