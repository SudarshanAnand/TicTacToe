/* Tic Tac Toe game logic & interaction */
(() => {
  "use strict";

  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  const CELL_NAMES = [
    "Top left", "Top middle", "Top right",
    "Middle left", "Center", "Middle right",
    "Bottom left", "Bottom middle", "Bottom right"
  ];

  const DIFFICULTY_TIPS = {
    easy: "Easy mode misses the obvious. Sometimes twice.",
    sharp: "Sharp sees a trap coming. Usually.",
    ruthless: "Ruthless reads three moves ahead. Good luck."
  };

  const STORE_SETTINGS = "ttt-settings-v1";
  const STORE_SCORES = "ttt-scores-v1";

  const emptyScores = () => ({
    pvp: { x: 0, d: 0, o: 0 },
    cpu: { x: 0, d: 0, o: 0 }
  });

  const ui = {
    board: document.getElementById("board"),
    cells: [...document.querySelectorAll(".cell")],
    turn: document.getElementById("turn"),
    turnGlyph: document.getElementById("turnGlyph"),
    turnKicker: document.getElementById("turnKicker"),
    turnNote: document.getElementById("turnNote"),
    roundPill: document.getElementById("roundPill"),
    turnClock: document.getElementById("turnClock"),
    winLine: document.getElementById("winLine"),
    winPath: document.getElementById("winPath"),
    confetti: document.getElementById("confetti"),
    modeButtons: [...document.querySelectorAll("[data-mode]")],
    difficultyButtons: [...document.querySelectorAll("[data-difficulty]")],
    difficultyBlock: document.getElementById("difficultyBlock"),
    swapBlock: document.getElementById("swapBlock"),
    swapButton: document.getElementById("swapSides"),
    swapBadge: document.getElementById("swapBadge"),
    swapTitle: document.getElementById("swapTitle"),
    swapMeta: document.getElementById("swapMeta"),
    scoreX: document.getElementById("scoreX"),
    scoreD: document.getElementById("scoreD"),
    scoreO: document.getElementById("scoreO"),
    scoreLabelX: document.getElementById("scoreLabelX"),
    scoreLabelO: document.getElementById("scoreLabelO"),
    resetScores: document.getElementById("resetScores"),
    sideTip: document.getElementById("sideTip"),
    tempoLive: document.getElementById("tempoLive"),
    tempoTeamX: document.getElementById("tempoTeamX"),
    tempoTeamO: document.getElementById("tempoTeamO"),
    clockX: document.getElementById("clockX"),
    clockO: document.getElementById("clockO"),
    avgX: document.getElementById("avgX"),
    avgO: document.getElementById("avgO"),
    tempoResult: document.getElementById("tempoResult"),
    tempoAnnounce: document.getElementById("tempoAnnounce"),
    newRoundButtons: [...document.querySelectorAll("[data-new-round]")],
    footerModeButtons: [...document.querySelectorAll("[data-set-mode]")]
  };

  const settings = readStore(STORE_SETTINGS, {});
  const savedScores = readStore(STORE_SCORES, null);

  const state = {
    board: Array(9).fill(null),
    current: "X",
    mode: settings.mode === "pvp" ? "pvp" : "cpu",
    humanMark: settings.humanMark === "O" ? "O" : "X",
    difficulty: ["easy", "sharp", "ruthless"].includes(settings.difficulty) ? settings.difficulty : "sharp",
    gameOver: false,
    winner: null,
    winLine: null,
    round: 1,
    thinking: false,
    clocks: { X: 0, O: 0 },
    moveCounts: { X: 0, O: 0 },
    turnElapsed: 0,
    clockStartedAt: null,
    clockTeam: null,
    scores: sanitizeScores(savedScores)
  };

  let aiTimer = null;
  let aiPending = false;
  let roundToken = 0;
  let confettiTimer = null;
  let clockTicker = null;
  let boardInView = false;
  let tempoInViewOnce = false;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function otherMark(mark) {
    return mark === "X" ? "O" : "X";
  }

  function houseMark() {
    return otherMark(state.humanMark);
  }

  /* ---------- Storage ---------- */

  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode or storage disabled; the game still works */
    }
  }

  function sanitizeScores(raw) {
    const scores = emptyScores();
    if (!raw || typeof raw !== "object") return scores;
    for (const mode of ["pvp", "cpu"]) {
      for (const key of ["x", "d", "o"]) {
        const value = raw[mode] && raw[mode][key];
        scores[mode][key] = Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
      }
    }
    return scores;
  }

  function saveSettings() {
    writeStore(STORE_SETTINGS, {
      mode: state.mode,
      difficulty: state.difficulty,
      humanMark: state.humanMark
    });
  }

  /* ---------- Rendering ---------- */

  function markMarkup(player) {
    if (player === "X") {
      return '<svg class="mark mark--x" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="M25 25 75 75M75 25 25 75"/></svg>';
    }
    return '<svg class="mark mark--o" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="27"/></svg>';
  }

  function placeMark(index, player) {
    const cell = ui.cells[index];
    cell.innerHTML = markMarkup(player);
    cell.classList.add("is-filled");
    cell.setAttribute("aria-label", `${CELL_NAMES[index]}, ${player}`);
  }

  function setStatus(kicker, note, glyph, player) {
    ui.turnKicker.textContent = kicker;
    ui.turnNote.textContent = note;
    ui.turnGlyph.textContent = glyph;
    ui.turn.dataset.player = player || "X";

    ui.turn.classList.remove("is-changing");
    void ui.turn.offsetWidth;
    ui.turn.classList.add("is-changing");

    updatePreviewMarks();
  }

  function updatePreviewMarks() {
    const humanTurn = state.mode === "pvp" || state.current === state.humanMark;
    const canPreview = !state.gameOver && !state.thinking && humanTurn;

    ui.cells.forEach((cell, index) => {
      if (state.board[index] !== null || !canPreview) {
        cell.removeAttribute("data-preview");
      } else {
        cell.setAttribute("data-preview", state.current);
      }
    });
  }

  function updateTurnStatus() {
    ui.turn.classList.remove("is-thinking", "is-result");
    ui.turn.dataset.player = state.current;

    if (state.mode === "cpu") {
      if (state.current === state.humanMark) {
        setStatus("Your turn", `You’re ${state.humanMark}. Pick a square.`, state.humanMark, state.humanMark);
      } else {
        setStatus("House to move", "It’s considering its options.", houseMark(), houseMark());
      }
      return;
    }

    if (state.current === "X") {
      setStatus("X to move", "Player one. Make it count.", "X", "X");
    } else {
      setStatus("O to move", "Player two. Your move.", "O", "O");
    }
  }

  function updateRoundPill() {
    ui.roundPill.textContent = `Round ${String(state.round).padStart(2, "0")}`;
  }

  function updateModeUi() {
    ui.modeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.mode === state.mode));
    });
    ui.difficultyButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.difficulty === state.difficulty));
    });
    ui.difficultyBlock.hidden = state.mode !== "cpu";
    ui.swapBlock.hidden = state.mode !== "cpu";

    const human = state.humanMark;
    const house = houseMark();
    ui.scoreLabelX.innerHTML = state.mode === "cpu"
      ? `${human === "X" ? "You" : "House"} <em>X</em>`
      : "Player <em>X</em>";
    ui.scoreLabelO.innerHTML = state.mode === "cpu"
      ? `${human === "O" ? "You" : "House"} <em>O</em>`
      : "Player <em>O</em>";

    ui.swapBadge.textContent = human;
    ui.swapBadge.dataset.mark = human;
    ui.swapTitle.textContent = `You are ${human}`;
    ui.swapMeta.textContent = `House plays ${house}`;
    ui.swapButton.setAttribute("aria-label", `You are ${human}. House plays ${house}. Swap sides to play ${house}.`);

    ui.sideTip.textContent = state.mode === "cpu"
      ? DIFFICULTY_TIPS[state.difficulty]
      : "Corners and center. Ignore the edges at your peril.";

    renderScores();
  }

  function renderScores(bumpKey) {
    const scores = state.scores[state.mode];
    setScore(ui.scoreX, scores.x, bumpKey === "x");
    setScore(ui.scoreD, scores.d, bumpKey === "d");
    setScore(ui.scoreO, scores.o, bumpKey === "o");
  }

  function setScore(element, value, bump) {
    element.textContent = value;
    if (!bump) return;
    element.classList.remove("is-bumped");
    void element.offsetWidth;
    element.classList.add("is-bumped");
    window.setTimeout(() => element.classList.remove("is-bumped"), 520);
  }

  function animateScores(winner) {
    renderScores(winner === "X" ? "x" : winner === "O" ? "o" : "d");
  }

  function persistScores() {
    writeStore(STORE_SCORES, state.scores);
  }

  /* ---------- Tempo clock ---------- */

  function formatDuration(ms) {
    const totalTenths = Math.max(0, Math.round(ms / 100));
    const tenths = totalTenths % 10;
    const seconds = Math.floor(totalTenths / 10) % 60;
    const minutes = Math.floor(totalTenths / 600);
    return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}`;
  }

  function formatAverage(ms) {
    return `${(Math.round(ms / 100) / 10).toFixed(1)}s / move`;
  }

  function elapsedFor(team) {
    const running = state.clockTeam === team && state.clockStartedAt !== null
      ? performance.now() - state.clockStartedAt
      : 0;
    const currentTurn = state.clockTeam === team ? state.turnElapsed : 0;
    return state.clocks[team] + currentTurn + running;
  }

  function currentTurnElapsed() {
    if (state.clockTeam === null) return 0;
    const running = state.clockStartedAt !== null
      ? performance.now() - state.clockStartedAt
      : 0;
    return state.turnElapsed + running;
  }

  function averageFor(team) {
    const moves = state.moveCounts[team];
    return moves > 0 ? state.clocks[team] / moves : null;
  }

  function tempoLeader(avgX, avgO) {
    if (avgX === null || avgO === null) return null;
    const diff = Math.round(avgX / 100) - Math.round(avgO / 100);
    if (diff === 0) return { tie: true };
    return {
      tie: false,
      faster: diff > 0 ? "O" : "X",
      seconds: Math.abs(diff) / 10
    };
  }

  function tempoSentence(avgX, avgO) {
    const leader = tempoLeader(avgX, avgO);

    if (state.gameOver) {
      if (!leader) return "The clock stops here.";
      if (leader.tie) return "Dead heat on the clock.";
      return `${leader.faster} was quicker by ${leader.seconds.toFixed(1)}s per move.`;
    }

    if (state.clockTeam) {
      if (state.clockStartedAt === null) return "The clock is paused.";
      if (state.mode === "cpu") {
        return state.clockTeam === state.humanMark
          ? "Your clock is running."
          : "House is on the clock.";
      }
      return `${state.clockTeam} is on the clock.`;
    }

    if (!leader) return "X starts the clock.";
    if (leader.tie) return "Dead heat on the clock.";
    return `${leader.faster} is quicker by ${leader.seconds.toFixed(1)}s per move.`;
  }

  function renderTempo() {
    const avgX = averageFor("X");
    const avgO = averageFor("O");
    const active = state.clockTeam;
    const running = state.clockStartedAt !== null;
    const leader = state.gameOver ? tempoLeader(avgX, avgO) : null;

    ui.clockX.textContent = formatDuration(elapsedFor("X"));
    ui.clockO.textContent = formatDuration(elapsedFor("O"));
    ui.avgX.textContent = avgX === null ? "No moves yet" : formatAverage(avgX);
    ui.avgO.textContent = avgO === null ? "No moves yet" : formatAverage(avgO);

    ui.tempoTeamX.classList.toggle("is-active", active === "X");
    ui.tempoTeamO.classList.toggle("is-active", active === "O");
    ui.tempoTeamX.classList.toggle("is-quicker", Boolean(leader && !leader.tie && leader.faster === "X"));
    ui.tempoTeamO.classList.toggle("is-quicker", Boolean(leader && !leader.tie && leader.faster === "O"));

    ui.tempoLive.hidden = !running;
    if (active !== null) {
      ui.turnClock.textContent = formatDuration(currentTurnElapsed());
      ui.turnClock.classList.toggle("is-running", running);
    } else {
      ui.turnClock.textContent = "0:00.0";
      ui.turnClock.classList.remove("is-running");
    }

    const sentence = tempoSentence(avgX, avgO);
    ui.tempoResult.textContent = sentence;
    ui.tempoAnnounce.textContent = state.gameOver ? `Tempo. ${sentence}` : "";
  }

  function resetTempo() {
    window.clearInterval(clockTicker);
    clockTicker = null;
    state.clocks = { X: 0, O: 0 };
    state.moveCounts = { X: 0, O: 0 };
    state.turnElapsed = 0;
    state.clockStartedAt = null;
    state.clockTeam = null;
    tempoInViewOnce = false;
    ui.turnClock.hidden = false;
    ui.turnClock.textContent = "0:00.0";
    ui.turnClock.classList.remove("is-running");
    renderTempo();
  }

  function clockCanRun() {
    return document.visibilityState === "visible" && (tempoInViewOnce || boardInView);
  }

  function startTempo(team) {
    window.clearInterval(clockTicker);
    clockTicker = null;
    state.clockTeam = team;
    state.turnElapsed = 0;
    state.clockStartedAt = null;
    ui.turnClock.hidden = false;
    ui.turnClock.textContent = "0:00.0";
    renderTempo();
    resumeTempo();
  }

  function resumeTempo() {
    if (state.clockTeam === null || state.clockStartedAt !== null) return;
    if (!clockCanRun()) {
      renderTempo();
      return;
    }
    state.clockStartedAt = performance.now();
    tempoInViewOnce = true;
    window.clearInterval(clockTicker);
    clockTicker = window.setInterval(tickTempo, 100);
    renderTempo();
  }

  function pauseTempo() {
    if (state.clockTeam === null || state.clockStartedAt === null) return;
    state.turnElapsed += performance.now() - state.clockStartedAt;
    state.clockStartedAt = null;
    window.clearInterval(clockTicker);
    clockTicker = null;
    renderTempo();
  }

  function tickTempo() {
    if (state.clockTeam === null || state.clockStartedAt === null) return;
    ui.turnClock.textContent = formatDuration(currentTurnElapsed());
    if (state.clockTeam === "X") {
      ui.clockX.textContent = formatDuration(elapsedFor("X"));
    } else {
      ui.clockO.textContent = formatDuration(elapsedFor("O"));
    }
  }

  function stopTempo() {
    if (state.clockTeam !== null) {
      if (state.clockStartedAt !== null) {
        state.turnElapsed += performance.now() - state.clockStartedAt;
      }
      state.clocks[state.clockTeam] += state.turnElapsed;
      state.moveCounts[state.clockTeam] += 1;
    }
    state.turnElapsed = 0;
    state.clockStartedAt = null;
    state.clockTeam = null;
    window.clearInterval(clockTicker);
    clockTicker = null;
    ui.turnClock.classList.remove("is-running");
    renderTempo();
  }

  /* ---------- Game flow ---------- */

  function startRound({ increment = true, scroll = false } = {}) {
    window.clearTimeout(aiTimer);
    aiTimer = null;
    aiPending = false;
    roundToken += 1;
    state.thinking = false;

    if (increment) state.round += 1;
    state.board = Array(9).fill(null);
    state.current = "X";
    state.gameOver = false;
    state.winner = null;
    state.winLine = null;

    ui.cells.forEach((cell, index) => {
      cell.innerHTML = "";
      cell.className = "cell";
      cell.setAttribute("aria-label", `${CELL_NAMES[index]}, empty`);
      cell.removeAttribute("aria-disabled");
      cell.removeAttribute("data-preview");
      cell.style.removeProperty("--win-delay");
    });

    ui.board.classList.remove("is-over", "is-thinking");
    ui.board.setAttribute("aria-busy", "false");
    ui.turn.classList.remove("is-thinking", "is-result");

    hideWinLine();
    clearConfetti();

    updateRoundPill();
    ui.sideTip.textContent = state.mode === "cpu"
      ? DIFFICULTY_TIPS[state.difficulty]
      : "Corners and center. Ignore the edges at your peril.";

    resetTempo();
    beginTurn();

    if (scroll) scrollToBoard();
  }

  function beginTurn() {
    updateTurnStatus();
    startTempo(state.current);

    if (state.mode === "cpu" && state.current === houseMark()) {
      if (boardInView && document.visibilityState === "visible") {
        scheduleHouseMove();
      } else {
        aiPending = true;
      }
    } else {
      aiPending = false;
    }
  }

  function maybeStartPendingHouseMove() {
    if (!aiPending) return;
    if (!boardInView || document.visibilityState !== "visible") return;
    if (state.gameOver || state.mode !== "cpu" || state.current !== houseMark() || state.thinking) {
      aiPending = false;
      return;
    }

    aiPending = false;
    scheduleHouseMove();
  }

  function scrollToBoard() {
    const target = document.getElementById("boardTop");
    target.scrollIntoView({
      behavior: reduceMotion.matches ? "auto" : "smooth",
      block: "start"
    });
  }

  function attemptMove(index) {
    if (state.gameOver) return;
    if (state.board[index] !== null) return;
    if (state.mode === "cpu" && (state.current !== state.humanMark || state.thinking)) return;
    commitMove(index, state.current);
  }

  function commitMove(index, player) {
    if (state.gameOver || state.board[index] !== null) return;

    stopTempo();
    state.board[index] = player;
    placeMark(index, player);

    const result = evaluateBoard(state.board);

    if (result && result.winner) {
      endRound(result);
      return;
    }
    if (result && result.draw) {
      endDraw();
      return;
    }

    state.current = otherMark(player);
    beginTurn();
  }

  function endRound({ winner, line }) {
    state.gameOver = true;
    state.winner = winner;
    state.winLine = line;
    state.thinking = false;
    window.clearTimeout(aiTimer);
    aiTimer = null;

    ui.board.classList.remove("is-thinking");
    ui.board.classList.add("is-over");
    ui.board.setAttribute("aria-busy", "false");
    ui.turn.classList.add("is-result");
    ui.turn.dataset.player = winner;

    line.forEach((index, order) => {
      const cell = ui.cells[index];
      cell.classList.add("is-win");
      cell.style.setProperty("--win-delay", `${order * 70}ms`);
      cell.setAttribute("aria-label", `${CELL_NAMES[index]}, ${winner}, winning square`);
    });
    ui.cells.forEach((cell) => cell.setAttribute("aria-disabled", "true"));

    drawWinLine(line);

    if (winner === "X") state.scores[state.mode].x += 1;
    else state.scores[state.mode].o += 1;
    persistScores();
    animateScores(winner);

    if (state.mode === "cpu" && winner === state.humanMark) {
      setStatus("You win.", "The house has been humbled.", winner, winner);
    } else if (state.mode === "cpu") {
      setStatus("House wins.", "It saw that coming three moves ago.", winner, winner);
    } else {
      setStatus(
        `${winner} takes the round.`,
        winner === "X" ? "Player one. Three in a row." : "Player two. Three in a row.",
        winner,
        winner
      );
    }

    ui.sideTip.textContent = "Same board, another story. Hit new round to settle it.";
    renderTempo();
    ui.turnClock.hidden = true;
    celebrate();
  }

  function endDraw() {
    state.gameOver = true;
    state.winner = null;
    state.winLine = null;
    state.thinking = false;
    window.clearTimeout(aiTimer);
    aiTimer = null;

    ui.board.classList.remove("is-thinking");
    ui.board.classList.add("is-over");
    ui.board.setAttribute("aria-busy", "false");
    ui.turn.classList.add("is-result");
    ui.turn.dataset.player = "X";

    state.scores[state.mode].d += 1;
    persistScores();
    animateScores(null);

    setStatus("A draw.", "Nine squares. No winner. Run it back.", "=", "X");
    ui.sideTip.textContent = "Nobody blinked. Somebody probably will next round.";

    ui.cells.forEach((cell) => cell.setAttribute("aria-disabled", "true"));
    renderTempo();
    ui.turnClock.hidden = true;
  }

  function evaluateBoard(board) {
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[b] === board[c]) {
        return { winner: board[a], line };
      }
    }
    if (board.every((value) => value !== null)) return { draw: true };
    return null;
  }

  /* ---------- House AI ---------- */

  function scheduleHouseMove() {
    aiPending = false;
    state.thinking = true;
    ui.turn.classList.add("is-thinking");
    ui.board.classList.add("is-thinking");
    ui.board.setAttribute("aria-busy", "true");
    setStatus("House is thinking", "Weighing its options.", houseMark(), houseMark());

    const token = roundToken;
    aiTimer = window.setTimeout(() => {
      aiTimer = null;
      if (token !== roundToken || state.gameOver || state.mode !== "cpu") return;

      state.thinking = false;
      ui.board.classList.remove("is-thinking");
      ui.board.setAttribute("aria-busy", "false");

      const move = chooseHouseMove();
      if (move !== null) {
        commitMove(move, houseMark());
      } else {
        updateTurnStatus();
      }
    }, 540 + Math.random() * 220);
  }

  function emptyIndices(board) {
    const empty = [];
    board.forEach((value, index) => {
      if (value === null) empty.push(index);
    });
    return empty;
  }

  function randomFrom(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function chooseHouseMove() {
    const empty = emptyIndices(state.board);
    if (!empty.length) return null;

    const ai = houseMark();
    const human = state.humanMark;

    if (state.difficulty === "easy") return randomFrom(empty);

    if (state.difficulty === "sharp") {
      const winning = findImmediateMove(state.board, ai);
      if (winning !== null) return winning;

      const blocking = findImmediateMove(state.board, human);
      if (blocking !== null) return blocking;

      if (state.board[4] === null && Math.random() < 0.7) return 4;
      if (Math.random() < 0.55) return minimaxMove(state.board, ai);
      return randomFrom(empty);
    }

    return minimaxMove(state.board, ai);
  }

  function findImmediateMove(board, player) {
    for (const index of emptyIndices(board)) {
      board[index] = player;
      const result = evaluateBoard(board);
      board[index] = null;
      if (result && result.winner === player) return index;
    }
    return null;
  }

  function minimaxMove(board, player) {
    const maximizing = player === houseMark();
    let bestScore = maximizing ? -Infinity : Infinity;
    let candidates = [];

    for (const index of emptyIndices(board)) {
      board[index] = player;
      const score = minimaxScore(board, otherMark(player), 0);
      board[index] = null;

      const better = maximizing ? score > bestScore : score < bestScore;
      if (better) {
        bestScore = score;
        candidates = [index];
      } else if (score === bestScore) {
        candidates.push(index);
      }
    }

    return candidates.length ? randomFrom(candidates) : null;
  }

  function minimaxScore(board, turn, depth) {
    const result = evaluateBoard(board);
    if (result) {
      if (result.winner === houseMark()) return 10 - depth;
      if (result.winner === state.humanMark) return depth - 10;
      return 0;
    }

    const maximizing = turn === houseMark();
    let best = maximizing ? -Infinity : Infinity;

    for (const index of emptyIndices(board)) {
      board[index] = turn;
      const score = minimaxScore(board, otherMark(turn), depth + 1);
      board[index] = null;
      best = maximizing ? Math.max(best, score) : Math.min(best, score);
    }

    return best;
  }

  /* ---------- Win line & confetti ---------- */

  function drawWinLine(line) {
    const centers = {
      0: [50, 50], 1: [150, 50], 2: [250, 50],
      3: [50, 150], 4: [150, 150], 5: [250, 150],
      6: [50, 250], 7: [150, 250], 8: [250, 250]
    };

    const start = centers[line[0]];
    const end = centers[line[2]];
    const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
    const overhang = 13;

    const x1 = start[0] - Math.cos(angle) * overhang;
    const y1 = start[1] - Math.sin(angle) * overhang;
    const x2 = end[0] + Math.cos(angle) * overhang;
    const y2 = end[1] + Math.sin(angle) * overhang;

    ui.winPath.setAttribute("d", `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
    const length = ui.winPath.getTotalLength();

    ui.winPath.style.transition = "none";
    ui.winPath.style.strokeDasharray = `${length}`;
    ui.winPath.style.strokeDashoffset = `${length}`;
    ui.winPath.style.opacity = "0";
    ui.winLine.classList.add("is-visible");

    void ui.winPath.getBoundingClientRect();

    ui.winPath.style.transition = "stroke-dashoffset .5s cubic-bezier(.22,.68,0,1), opacity .15s ease";
    ui.winPath.style.strokeDashoffset = "0";
    ui.winPath.style.opacity = "0.8";

    if (reduceMotion.matches) {
      ui.winPath.style.transition = "none";
    }
  }

  function hideWinLine() {
    ui.winLine.classList.remove("is-visible");
    ui.winPath.style.transition = "none";
    ui.winPath.style.opacity = "0";
    ui.winPath.style.strokeDasharray = "";
    ui.winPath.style.strokeDashoffset = "";
    ui.winPath.setAttribute("d", "");
  }

  function celebrate() {
    if (reduceMotion.matches) return;
    window.clearTimeout(confettiTimer);
    ui.confetti.innerHTML = "";

    const colors = ["#3B3BFF", "#1A1A8C", "#000000", "#FFFEF0"];
    const pieces = 30;

    for (let i = 0; i < pieces; i += 1) {
      const piece = document.createElement("i");
      const angle = Math.random() * Math.PI * 2;
      const distance = 70 + Math.random() * 230;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance + 60;

      piece.style.setProperty("--c", colors[i % colors.length]);
      piece.style.setProperty("--dx", `${dx.toFixed(0)}px`);
      piece.style.setProperty("--dy", `${dy.toFixed(0)}px`);
      piece.style.setProperty("--rot", `${Math.round(Math.random() * 720 - 360)}deg`);
      piece.style.setProperty("--delay", `${(Math.random() * 0.12).toFixed(2)}s`);
      piece.style.width = `${5 + Math.random() * 4}px`;
      piece.style.height = `${8 + Math.random() * 7}px`;
      ui.confetti.appendChild(piece);
    }

    confettiTimer = window.setTimeout(() => {
      ui.confetti.innerHTML = "";
    }, 1500);
  }

  function clearConfetti() {
    window.clearTimeout(confettiTimer);
    ui.confetti.innerHTML = "";
  }

  /* ---------- Settings actions ---------- */

  function setMode(mode, { scroll = false } = {}) {
    if (!["cpu", "pvp"].includes(mode)) return;
    const changed = mode !== state.mode;
    state.mode = mode;
    saveSettings();

    if (changed) {
      state.round = 1;
      updateModeUi();
      startRound({ increment: false });
    } else {
      updateModeUi();
    }

    if (scroll) scrollToBoard();
  }

  function setHumanMark(mark) {
    if (!["X", "O"].includes(mark) || mark === state.humanMark) return;

    state.humanMark = mark;
    saveSettings();

    // Scores follow the person, not the mark, when sides are swapped.
    const cpuScores = state.scores.cpu;
    [cpuScores.x, cpuScores.o] = [cpuScores.o, cpuScores.x];
    persistScores();

    state.round = 1;
    updateModeUi();
    startRound({ increment: false });

    ui.sideTip.textContent = mark === "X"
      ? "Sides swapped. You are X. You open."
      : "Sides swapped. You are O. The house opens.";

    ui.swapButton.classList.remove("is-swapping");
    void ui.swapButton.offsetWidth;
    ui.swapButton.classList.add("is-swapping");
  }

  function setDifficulty(difficulty) {
    if (!["easy", "sharp", "ruthless"].includes(difficulty)) return;
    state.difficulty = difficulty;
    saveSettings();
    updateModeUi();

    if (!state.gameOver && !state.thinking && state.mode === "cpu" && state.current === state.humanMark) {
      setStatus("Your turn", `House skill: ${difficulty[0].toUpperCase()}${difficulty.slice(1)}. Pick a square.`, state.humanMark, state.humanMark);
    }
  }

  function resetScores() {
    state.scores = emptyScores();
    persistScores();
    renderScores();
    ui.sideTip.textContent = "Scoreboard wiped. The past is the past.";
  }

  /* ---------- Events ---------- */

  ui.cells.forEach((cell) => {
    cell.addEventListener("click", () => {
      attemptMove(Number(cell.dataset.index));
    });
  });

  ui.board.addEventListener("keydown", (event) => {
    const cell = event.target.closest(".cell");
    if (!cell) return;

    const index = Number(cell.dataset.index);
    let next = null;

    switch (event.key) {
      case "ArrowRight":
        if (index % 3 < 2) next = index + 1;
        break;
      case "ArrowLeft":
        if (index % 3 > 0) next = index - 1;
        break;
      case "ArrowUp":
        if (index >= 3) next = index - 3;
        break;
      case "ArrowDown":
        if (index < 6) next = index + 3;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 8;
        break;
      default:
        return;
    }

    if (next !== null) {
      event.preventDefault();
      ui.cells[next].focus();
    }
  });

  ui.modeButtons.forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  });

  ui.difficultyButtons.forEach((button) => {
    button.addEventListener("click", () => setDifficulty(button.dataset.difficulty));
  });

  ui.swapButton.addEventListener("click", () => {
    setHumanMark(state.humanMark === "X" ? "O" : "X");
  });

  ui.swapButton.addEventListener("animationend", (event) => {
    if (event.animationName === "swap-pop") ui.swapButton.classList.remove("is-swapping");
  });

  ui.newRoundButtons.forEach((button) => {
    button.addEventListener("click", () => {
      startRound({
        increment: true,
        scroll: !button.closest(".side")
      });
    });
  });

  ui.footerModeButtons.forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.setMode, { scroll: true }));
  });

  ui.resetScores.addEventListener("click", resetScores);

  const heroBoardLink = document.querySelector("[data-scroll-board]");
  if (heroBoardLink) {
    heroBoardLink.addEventListener("click", (event) => {
      event.preventDefault();
      scrollToBoard();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key.toLowerCase() !== "n") return;

    const tag = document.activeElement ? document.activeElement.tagName : "";
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;

    event.preventDefault();
    startRound({ increment: true });
  });

  /* ---------- Motion & atmosphere ---------- */

  const boardShell = document.querySelector(".board-shell");

  if ("IntersectionObserver" in window && boardShell) {
    const clockObserver = new IntersectionObserver((entries) => {
      boardInView = entries.some((entry) => entry.isIntersecting);
      if (boardInView) {
        resumeTempo();
        maybeStartPendingHouseMove();
      }
    }, { threshold: 0.15 });

    clockObserver.observe(boardShell);
  } else {
    boardInView = true;
    resumeTempo();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      resumeTempo();
      maybeStartPendingHouseMove();
    } else {
      pauseTempo();
    }
  });

  const revealItems = [...document.querySelectorAll("[data-reveal]")];

  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, {
      rootMargin: "0px 0px -7% 0px",
      threshold: 0.08
    });

    revealItems.forEach((item) => revealObserver.observe(item));
  }

  const hero = document.querySelector(".hero");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  if (hero && finePointer.matches && !reduceMotion.matches) {
    let frame = null;

    const setParallax = (x, y) => {
      hero.style.setProperty("--hero-px", x.toFixed(3));
      hero.style.setProperty("--hero-py", y.toFixed(3));
    };

    hero.addEventListener("pointermove", (event) => {
      const rect = hero.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;

      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        setParallax(x, y);
        frame = null;
      });
    });

    hero.addEventListener("pointerleave", () => {
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
        frame = null;
      }
      setParallax(0, 0);
    });
  }

  /* ---------- Offline support ---------- */

  // Register after first paint so it never competes with the game loading.
  // Once in place, the board opens offline on later visits.
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
        // Offline play is a nice-to-have. The game works fine without it.
      });
    });
  }

  /* ---------- Boot ---------- */

  updateModeUi();
  updateRoundPill();
  startRound({ increment: false });
  renderScores();
})();
