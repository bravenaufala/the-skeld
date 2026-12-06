const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Unhandled Rejection]', reason);
});

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const PORT = process.env.PORT || 3000;

// Serve public directory
app.use(express.static(path.join(__dirname, 'public')));

// Serve Among Us assets directory
app.use('/assets/amongus', express.static(path.join(__dirname, 'Among Us Assets')));

// Color definitions with CSS filters for base red sprite
const CREWMATE_COLORS = {
  red: {
    id: 'red',
    name: 'Red Crewmate',
    hex: '#c51111',
    filter: 'hue-rotate(0deg)',
    badge: 'red'
  },
  blue: {
    id: 'blue',
    name: 'Blue Crewmate',
    hex: '#132ed1',
    filter: 'hue-rotate(215deg) saturate(1.2)',
    badge: 'blue'
  },
  green: {
    id: 'green',
    name: 'Green Crewmate',
    hex: '#117f2d',
    filter: 'hue-rotate(95deg) saturate(1.1)',
    badge: 'green'
  },
  yellow: {
    id: 'yellow',
    name: 'Yellow Crewmate',
    hex: '#f5ea42',
    filter: 'hue-rotate(50deg) saturate(1.6) brightness(1.05)',
    badge: 'yellow'
  }
};

// Lobby State
let gameState = {
  status: 'lobby', // 'lobby' | 'intro' | 'investigation' | 'meeting' | 'finished'
  colors: { ...CREWMATE_COLORS },
  players: {}, // socketId -> { id, teamName, color, ready, hp: 100, accuracy: 100, currentAct: 1, finished: false, interrogated: 0, totalWitnesses: 10, isFinished: false }
  votes: {}, // socketId -> { teamName, color, suspect }
  hostId: null,
  gameStartTime: null,
  act1Duration: 600, // 10 minutes (600s)
  act1EndTime: null,
  timerInterval: null
};

function getLobbyState() {
  const chosenColors = Object.values(gameState.players).map(p => p.color).filter(Boolean);
  return {
    status: gameState.status,
    colors: CREWMATE_COLORS,
    chosenColors: chosenColors,
    players: Object.values(gameState.players),
    allReady: Object.values(gameState.players).length >= 4 && Object.values(gameState.players).every(p => p.ready && p.color)
  };
}

io.on('connection', (socket) => {
  console.log(`[Socket Connected] ${socket.id}`);

  // Handle client joining as player
  socket.on('player_join', (data) => {
    gameState.players[socket.id] = {
      id: socket.id,
      teamName: data?.teamName || `Laptop ${Object.keys(gameState.players).length + 1}`,
      color: null,
      ready: false,
      hp: 100,
      accuracy: 100,
      currentAct: 1,
      finished: false
    };

    socket.emit('player_init', {
      playerId: socket.id,
      player: gameState.players[socket.id],
      lobby: getLobbyState()
    });

    io.emit('lobby_update', getLobbyState());
  });

  // Handle color selection
  socket.on('select_color', (colorId) => {
    const player = gameState.players[socket.id];
    if (!player) return;
    if (gameState.status !== 'lobby') return;

    // Check if color is already taken by another player
    const isTaken = Object.values(gameState.players).some(p => p.id !== socket.id && p.color === colorId);
    if (isTaken) {
      socket.emit('error_message', 'Warna ini sudah dipilih oleh laptop lain!');
      return;
    }

    if (CREWMATE_COLORS[colorId]) {
      player.color = colorId;
      socket.emit('color_confirmed', { color: colorId, data: CREWMATE_COLORS[colorId] });
      io.emit('lobby_update', getLobbyState());
    }
  });

  // Handle toggle ready
  socket.on('toggle_ready', () => {
    const player = gameState.players[socket.id];
    if (!player || !player.color) return;

    player.ready = !player.ready;
    socket.emit('ready_confirmed', { ready: player.ready });
    io.emit('lobby_update', getLobbyState());
  });

  // Host registers
  socket.on('host_join', () => {
    gameState.hostId = socket.id;
    socket.emit('host_init', {
      lobby: getLobbyState(),
      serverIp: getLocalIp()
    });
    console.log(`[Host Registered] ${socket.id}`);
  });

  function triggerEmergencyMeeting() {
    if (gameState.status === 'meeting') return;
    gameState.status = 'meeting';
    gameState.votes = {};
    if (gameState.timerInterval) {
      clearInterval(gameState.timerInterval);
      gameState.timerInterval = null;
    }
    console.log('[Emergency Meeting Triggered]');
    io.emit('emergency_meeting_started');
  }

  // Host starts game
  socket.on('host_start_game', () => {
    if (gameState.status !== 'lobby') return;
    gameState.status = 'intro';
    gameState.gameStartTime = Date.now();
    gameState.act1EndTime = Date.now() + (gameState.act1Duration * 1000) + 4000; // 4s intro + 10 mins

    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    gameState.timerInterval = setInterval(() => {
      if (gameState.status === 'intro' || gameState.status === 'investigation') {
        const remainingSec = Math.max(0, Math.ceil((gameState.act1EndTime - Date.now()) / 1000));
        io.emit('timer_tick', { remainingSeconds: remainingSec });
        if (remainingSec <= 0) {
          console.log('[Act 1 Timer Expired: 00:00]');
          triggerEmergencyMeeting();
        }
      }
    }, 1000);

    console.log('[Game Started by Host - 10 Min Timer Initialized]');
    io.emit('game_started', {
      startTime: gameState.gameStartTime,
      act1Duration: gameState.act1Duration,
      players: gameState.players
    });
    io.emit('lobby_update', getLobbyState());
  });

  // Handle player investigation progress update
  socket.on('player_progress_update', (data) => {
    const player = gameState.players[socket.id];
    if (player) {
      player.interrogated = data.interrogated || 0;
      player.totalWitnesses = data.total || 10;
      player.isFinished = (player.interrogated >= player.totalWitnesses);

      const allPlayers = Object.values(gameState.players);
      const finishedCount = allPlayers.filter(p => p.isFinished).length;

      io.emit('host_progress_update', {
        players: allPlayers,
        finishedCount: finishedCount,
        totalPlayers: allPlayers.length
      });

      // If ALL connected players have finished 10/10, trigger Emergency Meeting!
      if (allPlayers.length > 0 && allPlayers.every(p => p.isFinished)) {
        console.log('[All Connected Teams Finished 10/10]');
        triggerEmergencyMeeting();
      }
    }
  });

  // Call Emergency Meeting (triggered by Host button or manual override)
  socket.on('call_emergency_meeting', () => {
    triggerEmergencyMeeting();
  });

  // Handle suspect vote from player laptop
  socket.on('submit_suspect_vote', (data) => {
    const player = gameState.players[socket.id];
    if (!player) return;
    if (gameState.votes[socket.id]) {
      console.log(`[Vote Ignored: Already Locked] ${player.teamName}`);
      return;
    }
    gameState.votes[socket.id] = {
      playerId: socket.id,
      teamName: player.teamName,
      color: player.color,
      suspect: data.suspect // color name or 'skip'
    };

    console.log(`[Vote Cast] ${player.teamName} (${player.color}) voted for: ${data.suspect}`);
    io.emit('vote_recorded', {
      votes: gameState.votes,
      voterCount: Object.keys(gameState.votes).length,
      totalPlayers: Object.keys(gameState.players).length
    });
  });

  // Host triggers verdict (Ketuk Palu Hakim)
  socket.on('host_trigger_verdict', () => {
    console.log('[Host Triggered Verdict]');
    io.emit('verdict_commenced', {
      verdict: 'insufficient_evidence',
      title: 'INSUFFICIENT EVIDENCE!',
      subtitle: 'TIDAK ADA KRU YANG DIELIMINASI (VOTE SKIPPED)',
      description: 'Semua 10 kru kapal memiliki alibi tata bahasa (Simple Past Tense) yang sah saat pemadaman listrik pertama terjadi. Impostor yang asli masih bersembunyi di antara kalian!'
    });
  });

  // Host starts Act 2 (Physical Evidence Investigation)
  socket.on('host_start_act2', () => {
    gameState.currentAct = 2;
    gameState.status = 'investigation_act2';
    gameState.act2Duration = 480; // 8 minutes (480s)
    gameState.act2EndTime = Date.now() + (gameState.act2Duration * 1000);

    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    gameState.timerInterval = setInterval(() => {
      if (gameState.status === 'investigation_act2') {
        const remainingSec = Math.max(0, Math.ceil((gameState.act2EndTime - Date.now()) / 1000));
        io.emit('timer_tick', { remainingSeconds: remainingSec, act: 2 });
        if (remainingSec <= 0) {
          console.log('[Act 2 Timer Expired: 00:00]');
          io.emit('act2_timer_expired');
        }
      }
    }, 1000);

    console.log('[Act 2 Started by Host - 8 Min Timer]');
    io.emit('act2_started', {
      duration: gameState.act2Duration,
      endTime: gameState.act2EndTime
    });
  });

  // Handle player Act 2 progress (crime scenes cleared)
  socket.on('player_act2_progress', (data) => {
    const player = gameState.players[socket.id];
    if (player) {
      if (!player.act2Scenes) player.act2Scenes = {};
      player.act2Scenes[data.sceneId] = true;
      player.act2ScenesCount = Object.keys(player.act2Scenes).length;

      const allPlayers = Object.values(gameState.players);
      io.emit('host_act2_update', {
        players: allPlayers
      });

      if (allPlayers.length > 0 && allPlayers.every(p => p.act2ScenesCount >= 3)) {
        console.log('[All Teams Cleared 3 Act 2 Crime Scenes]');
        io.emit('all_act2_cleared');
      }
    }
  });

  // Track wrong answers & retries for Solution 3 Leaderboard
  socket.on('record_wrong_answer', () => {
    const player = gameState.players[socket.id];
    if (player) {
      player.wrongAnswers = (player.wrongAnswers || 0) + 1;
    }
  });

  socket.on('record_retry_penalty', () => {
    const player = gameState.players[socket.id];
    if (player) {
      player.retries = (player.retries || 0) + 1;
    }
  });

  // Host starts Act 3 (Final Trial Courtroom Showdown)
  socket.on('host_start_act3', () => {
    gameState.currentAct = 3;
    gameState.status = 'final_trial';
    if (gameState.timerInterval) {
      clearInterval(gameState.timerInterval);
      gameState.timerInterval = null;
    }
    console.log('[Act 3: Final Courtroom Showdown Started by Host]');
    io.emit('act3_trial_started');
  });

  // Player submits final accusation in Act 3
  socket.on('submit_final_accusation', (data) => {
    const player = gameState.players[socket.id];
    if (!player) return;

    const isSuspectCorrect = (data.suspect === 'red');
    const isEvidenceCorrect = (data.evidenceId === 'cctv_log' || data.evidenceId === 'torn_fabric');
    const isGrammarCorrect = (data.grammarAnswer === 'were / went');

    if (isSuspectCorrect && isEvidenceCorrect && isGrammarCorrect) {
      player.solvedFinalTrial = true;
      player.finishTime = Date.now() - (gameState.gameStartTime || Date.now());
      const totalQuestions = 14; // 10 Act 1 + 3 Act 2 + 1 Act 3
      const wrongs = player.wrongAnswers || 0;
      player.accuracy = Math.max(50, Math.round((totalQuestions / (totalQuestions + wrongs)) * 100));

      console.log(`[Final Accusation SUCCESS] ${player.teamName} exposed RED! Retries: ${player.retries || 0}`);

      socket.emit('final_accusation_result', {
        success: true,
        culprit: 'red',
        retries: player.retries || 0,
        accuracy: player.accuracy,
        finishTime: player.finishTime,
        isFlawless: (player.retries || 0) === 0
      });

      // Notify host of team completing Act 3
      const allPlayers = Object.values(gameState.players);
      io.emit('host_act3_progress', {
        players: allPlayers,
        solvedCount: allPlayers.filter(p => p.solvedFinalTrial).length,
        totalPlayers: allPlayers.length
      });

    } else {
      player.wrongAnswers = (player.wrongAnswers || 0) + 1;
      let hint = '';
      if (!isSuspectCorrect) {
        hint = `Tersangka ${data.suspect.toUpperCase()} bukan Impostor yang sebenarnya! Periksa alibi & bukti rekaman CCTV dengan teliti.`;
      } else if (!isEvidenceCorrect) {
        hint = 'Tersangka tepat (RED), tetapi bukti yang kamu ajukan tidak membuktikan kebohongan alibinya!';
      } else {
        hint = 'Tata bahasa (Simple Past Tense) pada argumenmu belum tepat! Ingat: "you" berpasangan dengan "were", dan bentuk lampau dari "go" adalah "went".';
      }

      socket.emit('final_accusation_result', {
        success: false,
        hint: hint,
        wrongSuspect: !isSuspectCorrect,
        wrongEvidence: !isEvidenceCorrect,
        wrongGrammar: !isGrammarCorrect
      });
    }
  });

  // Host triggers final leaderboard reveal (Solution 3)
  socket.on('host_trigger_leaderboard', () => {
    console.log('[Host Triggered Final Solution 3 Leaderboard]');
    const allPlayers = Object.values(gameState.players).filter(p => p.color);

    // Solution 3 Ranking Algorithm:
    // 1. Correct Impostor (solvedFinalTrial = true)
    // 2. Fewest Retries (0x Flawless > 1x > 2x)
    // 3. Highest Accuracy (%)
    // 4. Fastest Finish Time
    allPlayers.sort((a, b) => {
      // 1. Solved
      const aSolved = a.solvedFinalTrial ? 1 : 0;
      const bSolved = b.solvedFinalTrial ? 1 : 0;
      if (bSolved !== aSolved) return bSolved - aSolved;

      // 2. Retries (lower is better, 0 is flawless)
      const aRetries = a.retries || 0;
      const bRetries = b.retries || 0;
      if (aRetries !== bRetries) return aRetries - bRetries;

      // 3. Accuracy (higher is better)
      const aAcc = a.accuracy || 100;
      const bAcc = b.accuracy || 100;
      if (bAcc !== aAcc) return bAcc - aAcc;

      // 4. Finish time (lower is better)
      const aTime = a.finishTime || 9999999;
      const bTime = b.finishTime || 9999999;
      return aTime - bTime;
    });

    const titles = [
      '👑 MASTER DETECTIVE',
      '🔍 SENIOR INSPECTOR',
      '📋 JUNIOR INVESTIGATOR',
      '🛠️ ROOKIE CREWMATE'
    ];

    const leaderboard = allPlayers.map((p, idx) => ({
      rank: idx + 1,
      title: titles[idx] || 'DETECTIVE',
      teamName: p.teamName,
      color: p.color,
      solved: !!p.solvedFinalTrial,
      retries: p.retries || 0,
      isFlawless: (p.retries || 0) === 0,
      accuracy: p.accuracy || 100,
      timeSeconds: Math.round((p.finishTime || 0) / 1000)
    }));

    io.emit('leaderboard_revealed', {
      leaderboard: leaderboard
    });
  });

  // Reset game lobby (Host command)
  socket.on('host_reset_game', () => {
    gameState.status = 'lobby';
    gameState.gameStartTime = null;
    gameState.act1EndTime = null;
    if (gameState.timerInterval) {
      clearInterval(gameState.timerInterval);
      gameState.timerInterval = null;
    }
    gameState.votes = {};
    for (let pid in gameState.players) {
      gameState.players[pid].ready = false;
      gameState.players[pid].hp = 100;
      gameState.players[pid].accuracy = 100;
      gameState.players[pid].currentAct = 1;
      gameState.players[pid].finished = false;
      gameState.players[pid].isFinished = false;
      gameState.players[pid].interrogated = 0;
    }
    console.log('[Game Reset by Host]');
    io.emit('game_reset');
    io.emit('lobby_update', getLobbyState());
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log(`[Socket Disconnected] ${socket.id}`);
    if (gameState.players[socket.id]) {
      delete gameState.players[socket.id];
      io.emit('lobby_update', getLobbyState());
    }
    if (gameState.hostId === socket.id) {
      gameState.hostId = null;
    }
  });
});

// Helper: Get local network IP for laptops to connect
function getLocalIp() {
  const os = require('os');
  const interfaces = os.networkInterfaces();
  for (let dev in interfaces) {
    for (let details of interfaces[dev]) {
      if (details.family === 'IPv4' && !details.internal) {
        return details.address;
      }
    }
  }
  return 'localhost';
}

server.listen(PORT, '0.0.0.0', () => {
  const localIp = getLocalIp();
  console.log('====================================================');
  console.log(`🚀 Among Us Past Tense Mystery Server Running!`);
  console.log(`🎮 Player Laptops URL: http://${localIp}:${PORT}`);
  console.log(`💻 Host Projector URL: http://${localIp}:${PORT}/host.html`);
  console.log(`🏠 Local Host Access:  http://localhost:${PORT}`);
  console.log('====================================================');
});
