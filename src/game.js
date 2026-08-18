(function () {
  'use strict';

  const DATA = window.F67_DATA;
  const PLATFORM = window.F67_PLATFORM;
  const MAX_TIER = DATA.tiers.length - 1;
  const SAVE_VERSION = 2;
  const EVENT_EVERY = 67;
  const EVENT_DURATION = 4800;
  const BOOST_DURATION = 30000;
  const PERIOD_DURATION = 30000;

  const els = {};
  let state = null;
  let modalOpen = null;
  let eventPlaying = false;
  let pendingDaily = false;
  let audioContext = null;
  let uiTimer = null;
  let matchSession = null;
  let matchClockTimer = null;
  let botClickTimer = null;
  let countdownTimer = null;
  let adaptiveBotTimers = [];
  let achievementTimer = null;
  let nameResizeFrame = null;
  const SIX_SEVEN_AUDIO_PATH = window.F67_AUDIO?.sixSeven || '';

  function todayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  }

  function createDefaultState() {
    return {
      version: SAVE_VERSION,
      players: Object.fromEntries(DATA.players.map((player) => [player.id, { tier: 0, progress: 0 }])),
      selectedId: 'st',
      totalTaps: 0,
      leagueIndex: 0,
      matchesWon: 0,
      boostUntil: 0,
      soundOn: true,
      tutorialDone: false,
      unlockedAchievements: [],
      lastDaily: todayKey(),
      lastSeen: Date.now(),
      savedAt: Date.now()
    };
  }

  function hydrateState(raw) {
    const clean = createDefaultState();
    if (!raw || typeof raw !== 'object' || Number(raw.version) !== SAVE_VERSION) return clean;

    clean.selectedId = DATA.players.some((player) => player.id === raw.selectedId) ? raw.selectedId : clean.selectedId;
    clean.totalTaps = Math.max(0, Number(raw.totalTaps) || 0);
    clean.leagueIndex = Math.min(DATA.leagues.length - 1, Math.max(0, Number(raw.leagueIndex) || 0));
    clean.matchesWon = Math.max(0, Number(raw.matchesWon) || 0);
    clean.boostUntil = Math.max(0, Number(raw.boostUntil) || 0);
    clean.soundOn = raw.soundOn !== false;
    clean.tutorialDone = Boolean(raw.tutorialDone);
    clean.unlockedAchievements = Array.isArray(raw.unlockedAchievements)
      ? raw.unlockedAchievements.filter((id) => DATA.achievements.some((achievement) => achievement.id === id))
      : [];
    clean.lastDaily = typeof raw.lastDaily === 'string' ? raw.lastDaily : clean.lastDaily;
    clean.lastSeen = Math.max(0, Number(raw.lastSeen) || Date.now());
    clean.savedAt = Math.max(0, Number(raw.savedAt) || Date.now());

    DATA.players.forEach((player) => {
      const incoming = raw.players?.[player.id];
      if (!incoming) return;
      const tier = Math.min(MAX_TIER, Math.max(0, Number(incoming.tier) || 0));
      clean.players[player.id] = {
        tier,
        progress: tier === MAX_TIER ? 0 : Math.max(0, Number(incoming.progress) || 0)
      };
    });

    return clean;
  }

  function cacheElements() {
    [
      'game', 'players', 'pitch', 'teamPower', 'leagueBadge', 'leagueName', 'matchTarget', 'selectedAvatar',
      'selectedPosition', 'selectedName', 'selectedTier', 'selectedRating', 'progressLabel', 'progressCurrent',
      'progressGoal', 'progressFill', 'rewardButton', 'matchButton', 'matchButtonHint', 'soundButton', 'settingsButton',
      'tapsToFever', 'feverProgress', 'tutorial', 'tapBurstLayer', 'boostPill', 'boostTimer', 'feverOverlay',
      'toastLayer', 'modalBackdrop', 'evolutionModal', 'evolutionAvatar', 'evolutionTitle', 'evolutionTier',
      'evolutionRating', 'evolutionContinue', 'matchModal', 'matchTitle', 'periodNumber', 'matchScore',
      'periodTimer', 'playerClicks', 'botClicks', 'botName', 'matchBallButton', 'matchCountdown', 'duelMeterFill',
      'matchComment', 'matchContinue', 'dailyModal', 'dailyClaim', 'settingsModal', 'settingsSoundButton',
      'settingsSoundValue', 'resetProgressButton', 'resetConfirm', 'resetCancelButton', 'resetConfirmButton',
      'settingsCloseButton', 'leagueRoad', 'nextTierText', 'playerPath', 'achievementCount', 'achievementBadges',
      'achievementPopup', 'achievementPopupIcon', 'achievementPopupName', 'achievementPopupText', 'botPace',
      'cupCelebration', 'loadingScreen'
    ].forEach((id) => { els[id] = document.getElementById(id); });
  }

  function getPlayerData(id = state.selectedId) {
    return DATA.players.find((player) => player.id === id) || DATA.players[0];
  }

  function getTeamPower() {
    return DATA.players.reduce((sum, player, index) => {
      const tier = DATA.tiers[state.players[player.id].tier];
      return sum + tier.rating + (index % 3);
    }, 0);
  }

  function getTapPower() {
    return Date.now() < state.boostUntil ? 2 : 1;
  }

  function serializeState() {
    state.lastSeen = Date.now();
    state.savedAt = Date.now();
    return JSON.parse(JSON.stringify(state));
  }

  function save(immediate = false) {
    PLATFORM.save(serializeState(), immediate);
  }

  function createPlayerToken(player) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'player-token';
    button.dataset.playerId = player.id;
    button.setAttribute('aria-label', `${player.role} ${player.name}`);
    button.style.setProperty('--x', `${player.x}%`);
    button.style.setProperty('--y', `${player.y}%`);
    button.style.setProperty('--hue', player.hue);
    button.style.setProperty('--skin', player.skin);
    button.style.setProperty('--hair', player.hair);
    button.innerHTML = `
      <span class="player-figure" aria-hidden="true">
        <span class="player-head"></span>
        <span class="player-jersey"><span class="player-mark">${player.mark}</span></span>
        <span class="player-legs"></span>
      </span>
      <span class="player-rating">42</span>
      <span class="player-mini-progress"><i></i><b>50</b></span>
      <span class="player-position">${player.position}</span>
    `;
    button.addEventListener('click', (event) => handlePlayerClick(player.id, event.clientX, event.clientY));
    return button;
  }

  function buildRoster() {
    els.players.textContent = '';
    DATA.players.forEach((player) => els.players.appendChild(createPlayerToken(player)));
  }

  function styleAvatar(element, player, tierIndex) {
    element.style.setProperty('--hue', player.hue);
    element.style.setProperty('--skin', player.skin);
    element.style.setProperty('--hair', player.hair);
    element.dataset.mark = tierIndex === MAX_TIER ? '♛' : player.mark;
  }

  function fitNameToWidth(element, minimumSize = 22) {
    if (!element || element.hidden || element.clientWidth <= 0) return;
    element.style.fontSize = '';
    let size = Number.parseFloat(window.getComputedStyle(element).fontSize);
    while (size > minimumSize && element.scrollWidth > element.clientWidth) {
      size -= 1;
      element.style.fontSize = `${size}px`;
    }
    element.dataset.fittedName = element.textContent;
    element.dataset.fittedWidth = String(element.clientWidth);
  }

  function setFittedName(element, name, minimumSize = 22) {
    const changed = element.textContent !== name;
    if (changed) element.textContent = name;
    if (!changed && element.dataset.fittedName === name && element.dataset.fittedWidth === String(element.clientWidth)) return;
    window.requestAnimationFrame(() => fitNameToWidth(element, minimumSize));
  }

  function refitVisibleNames() {
    window.cancelAnimationFrame(nameResizeFrame);
    nameResizeFrame = window.requestAnimationFrame(() => {
      fitNameToWidth(els.selectedName, 22);
      if (!els.evolutionModal.hidden) fitNameToWidth(els.evolutionTitle, 24);
    });
  }

  function renderRoster() {
    els.players.querySelectorAll('.player-token').forEach((token) => {
      const id = token.dataset.playerId;
      const tier = DATA.tiers[state.players[id].tier];
      token.classList.toggle('is-selected', id === state.selectedId);
      token.dataset.tier = tier.id;
      token.querySelector('.player-rating').textContent = tier.rating;
      const miniProgress = token.querySelector('.player-mini-progress');
      const miniFill = miniProgress.querySelector('i');
      const miniText = miniProgress.querySelector('b');
      if (state.players[id].tier === MAX_TIER) {
        miniFill.style.width = '100%';
        miniText.textContent = 'МАКС';
      } else {
        const goal = tier.goal;
        const progress = Math.min(goal, state.players[id].progress);
        miniFill.style.width = `${(progress / goal) * 100}%`;
        miniText.textContent = `${Math.max(0, goal - progress)}`;
      }
      token.setAttribute('aria-pressed', id === state.selectedId ? 'true' : 'false');
    });
  }

  function renderSelected() {
    const player = getPlayerData();
    const playerState = state.players[player.id];
    const tier = DATA.tiers[playerState.tier];
    const isMax = playerState.tier === MAX_TIER;
    const goal = tier.goal || 1;
    const progress = isMax ? 1 : Math.min(goal, playerState.progress);

    styleAvatar(els.selectedAvatar, player, playerState.tier);
    els.selectedPosition.textContent = player.role;
    setFittedName(els.selectedName, player.name, 22);
    els.selectedTier.textContent = tier.name;
    els.selectedRating.textContent = tier.rating;
    els.progressLabel.textContent = isMax ? 'МАКСИМАЛЬНЫЙ УРОВЕНЬ' : 'КЛИКИ ДО УЛУЧШЕНИЯ';
    els.progressCurrent.textContent = isMax ? '★' : Math.floor(progress);
    els.progressGoal.textContent = isMax ? '★' : goal;
    els.progressFill.style.width = `${(progress / goal) * 100}%`;
    if (isMax) {
      els.nextTierText.textContent = 'ПУТЬ ЗАВЕРШЁН — ФУТБОЛИСТ СТАЛ ЛЕГЕНДОЙ';
    } else {
      const nextTier = DATA.tiers[playerState.tier + 1];
      els.nextTierText.textContent = `СЛЕДУЮЩИЙ УРОВЕНЬ: ${nextTier.name} · ОСТАЛОСЬ ${Math.max(0, goal - progress)}`;
    }
    renderPlayerPath(playerState.tier);
  }

  function renderPlayerPath(currentTier) {
    els.playerPath.textContent = '';
    DATA.tiers.forEach((tier, index) => {
      const step = document.createElement('span');
      step.className = 'player-path__step';
      step.classList.toggle('is-done', index < currentTier);
      step.classList.toggle('is-current', index === currentTier);
      step.textContent = tier.name;
      els.playerPath.appendChild(step);
    });
  }

  function renderLeagueRoad() {
    els.leagueRoad.textContent = '';
    DATA.leagues.forEach((league, index) => {
      const item = document.createElement('div');
      item.className = 'league-road__item';
      item.classList.toggle('is-done', index < state.leagueIndex);
      item.classList.toggle('is-current', index === state.leagueIndex);
      item.innerHTML = `<b>${index < state.leagueIndex ? '✓' : index + 1}</b><span>${league.name}</span>`;
      els.leagueRoad.appendChild(item);
    });
  }

  function renderAchievements() {
    els.achievementBadges.textContent = '';
    els.achievementCount.textContent = `${state.unlockedAchievements.length} / ${DATA.achievements.length}`;
    DATA.achievements.forEach((achievement) => {
      const badge = document.createElement('div');
      const unlocked = state.unlockedAchievements.includes(achievement.id);
      badge.className = `achievement-badge${unlocked ? ' is-unlocked' : ''}`;
      badge.title = `${achievement.name}: ${achievement.text}`;
      badge.innerHTML = `<span>${unlocked ? achievement.icon : '🔒'}</span><small>${achievement.clicks}</small>`;
      els.achievementBadges.appendChild(badge);
    });
  }

  function renderLeague() {
    const league = DATA.leagues[state.leagueIndex];
    const power = getTeamPower();
    els.teamPower.textContent = power;
    els.leagueBadge.textContent = state.leagueIndex + 1;
    els.leagueBadge.style.background = league.color;
    els.leagueName.textContent = league.name;

    if (league.target === null) {
      els.matchTarget.textContent = '★';
      els.matchButton.disabled = true;
      els.matchButtonHint.textContent = 'ВЫ — ЧЕМПИОНЫ!';
      return;
    }

    const ready = power >= league.target;
    els.matchTarget.textContent = Math.max(0, league.target - power);
    els.matchButton.disabled = !ready;
    els.matchButtonHint.textContent = ready ? `ПРОТИВ БОТА «${league.botName}»` : `НУЖНО ${league.target} СИЛЫ`;
  }

  function renderCounters() {
    const eventProgress = state.totalTaps % EVENT_EVERY;
    const remaining = eventProgress === 0 && state.totalTaps > 0 ? EVENT_EVERY : EVENT_EVERY - eventProgress;
    els.tapsToFever.textContent = remaining;
    els.feverProgress.style.width = `${(eventProgress / EVENT_EVERY) * 100}%`;

    const boostLeft = Math.max(0, state.boostUntil - Date.now());
    els.boostPill.hidden = boostLeft <= 0;
    if (boostLeft > 0) {
      const seconds = Math.ceil(boostLeft / 1000);
      els.boostTimer.textContent = `0:${String(seconds).padStart(2, '0')}`;
    }

    els.soundButton.classList.toggle('is-muted', !state.soundOn);
    els.soundButton.setAttribute('aria-label', state.soundOn ? 'Выключить звук' : 'Включить звук');
    els.settingsSoundValue.textContent = state.soundOn ? 'ВКЛЮЧЁН' : 'ВЫКЛЮЧЕН';
  }

  function render() {
    renderRoster();
    renderSelected();
    renderLeague();
    renderLeagueRoad();
    renderAchievements();
    renderCounters();
  }

  function animateToken(playerId) {
    const token = els.players.querySelector(`[data-player-id="${playerId}"]`);
    if (!token) return;
    token.classList.remove('is-tapped');
    void token.offsetWidth;
    token.classList.add('is-tapped');
    window.setTimeout(() => token.classList.remove('is-tapped'), 200);
  }

  function spawnBurst(amount, playerId, clientX, clientY) {
    const pitchRect = els.pitch.getBoundingClientRect();
    const token = els.players.querySelector(`[data-player-id="${playerId}"]`);
    const tokenRect = token?.getBoundingClientRect();
    const fallbackX = tokenRect ? tokenRect.left + tokenRect.width / 2 - pitchRect.left : pitchRect.width / 2;
    const fallbackY = tokenRect ? tokenRect.top + tokenRect.height / 2 - pitchRect.top : pitchRect.height / 2;
    const x = Number.isFinite(clientX) && clientX > 0 ? clientX - pitchRect.left : fallbackX;
    const y = Number.isFinite(clientY) && clientY > 0 ? clientY - pitchRect.top : fallbackY;
    const burst = document.createElement('span');
    burst.className = 'tap-burst';
    burst.textContent = `+${amount}`;
    burst.style.left = `${x}px`;
    burst.style.top = `${y}px`;
    els.tapBurstLayer.appendChild(burst);
    window.setTimeout(() => burst.remove(), 760);
  }

  function handlePlayerClick(playerId, clientX, clientY) {
    if (modalOpen || eventPlaying || matchSession?.running) return;
    unlockAudio();

    if (state.selectedId !== playerId) {
      state.selectedId = playerId;
      playSound('select');
      render();
      save();
      return;
    }

    if (!state.tutorialDone) {
      state.tutorialDone = true;
      els.tutorial.hidden = true;
    }

    const playerState = state.players[playerId];
    if (playerState.tier === MAX_TIER) {
      toast('ЭТОТ ФУТБОЛИСТ УЖЕ ЛЕГЕНДА!');
      return;
    }

    state.totalTaps += 1;
    const amount = getTapPower();
    const upgrade = applyTraining(playerId, amount);
    animateToken(playerId);
    spawnBurst(amount, playerId, clientX, clientY);
    playSound('tap');
    render();
    checkAchievements();
    save(Boolean(upgrade));

    if (state.totalTaps % EVENT_EVERY === 0) {
      playEvent67();
    } else if (upgrade) {
      showEvolution(playerId, upgrade.tier);
    }
  }

  function applyTraining(playerId, amount) {
    const playerState = state.players[playerId];
    if (playerState.tier >= MAX_TIER) return null;

    playerState.progress += amount;
    let latestTier = null;
    while (playerState.tier < MAX_TIER) {
      const goal = DATA.tiers[playerState.tier].goal;
      if (playerState.progress < goal) break;
      playerState.progress -= goal;
      playerState.tier += 1;
      latestTier = playerState.tier;
    }
    if (playerState.tier === MAX_TIER) playerState.progress = 0;
    return latestTier === null ? null : { playerId, tier: latestTier };
  }

  function playEvent67() {
    if (eventPlaying) return;
    eventPlaying = true;
    els.feverOverlay.hidden = false;
    els.feverOverlay.classList.remove('is-playing');
    void els.feverOverlay.offsetWidth;
    els.feverOverlay.classList.add('is-playing');
    PLATFORM.gameplayStop();
    playSixSevenAudio();
    if (navigator.vibrate) navigator.vibrate([50, 35, 85]);

    window.setTimeout(() => {
      const upgrade = applyTraining(state.selectedId, 7);
      els.feverOverlay.hidden = true;
      els.feverOverlay.classList.remove('is-playing');
      eventPlaying = false;
      render();
      save(true);
      PLATFORM.gameplayStart();
      toast('+7 КЛИКОВ ВЫБРАННОМУ ФУТБОЛИСТУ!');
      if (upgrade) showEvolution(upgrade.playerId, upgrade.tier);
    }, EVENT_DURATION);
  }

  function playSixSevenAudio() {
    if (!SIX_SEVEN_AUDIO_PATH) {
      playSound('event');
      return;
    }
    const audio = new Audio(SIX_SEVEN_AUDIO_PATH);
    audio.volume = state.soundOn ? 0.9 : 0;
    audio.play().catch(() => playSound('event'));
  }

  function checkAchievements() {
    const unlockedNow = DATA.achievements.filter((achievement) =>
      state.totalTaps >= achievement.clicks && !state.unlockedAchievements.includes(achievement.id)
    );
    unlockedNow.forEach((achievement, index) => {
      state.unlockedAchievements.push(achievement.id);
      window.setTimeout(() => showAchievement(achievement), index * 2900);
    });
    if (unlockedNow.length) {
      renderAchievements();
      save(true);
    }
  }

  function showAchievement(achievement) {
    window.clearTimeout(achievementTimer);
    els.achievementPopupIcon.textContent = achievement.icon;
    els.achievementPopupName.textContent = achievement.name;
    els.achievementPopupText.textContent = achievement.text;
    els.achievementPopup.hidden = false;
    els.achievementPopup.style.animation = 'none';
    void els.achievementPopup.offsetWidth;
    els.achievementPopup.style.animation = '';
    playSound('achievement');
    achievementTimer = window.setTimeout(() => { els.achievementPopup.hidden = true; }, 2850);
  }

  function showEvolution(playerId, tierIndex) {
    const player = getPlayerData(playerId);
    const tier = DATA.tiers[tierIndex];
    styleAvatar(els.evolutionAvatar, player, tierIndex);
    els.evolutionTitle.textContent = player.name;
    els.evolutionTier.textContent = tier.name;
    els.evolutionRating.textContent = tier.rating;
    playSound('upgrade');
    if (navigator.vibrate) navigator.vibrate([35, 30, 35]);
    openModal(els.evolutionModal);
    window.requestAnimationFrame(() => fitNameToWidth(els.evolutionTitle, 24));
  }

  function openModal(modal) {
    if (modalOpen && modalOpen !== modal) closeModal(modalOpen, false);
    modalOpen = modal;
    els.modalBackdrop.hidden = false;
    modal.hidden = false;
    PLATFORM.gameplayStop();
  }

  function closeModal(modal, resume = true) {
    modal.hidden = true;
    els.modalBackdrop.hidden = true;
    if (modalOpen === modal) modalOpen = null;
    if (resume) PLATFORM.gameplayStart();
  }

  function toast(message) {
    const item = document.createElement('div');
    item.className = 'toast';
    item.textContent = message;
    els.toastLayer.appendChild(item);
    window.setTimeout(() => item.remove(), 2500);
  }

  async function activateBoost() {
    if (els.rewardButton.disabled) return;
    els.rewardButton.disabled = true;
    const rewarded = await PLATFORM.showRewarded();
    els.rewardButton.disabled = false;
    if (!rewarded) {
      toast('РЕКЛАМА СЕЙЧАС НЕДОСТУПНА');
      return;
    }
    state.boostUntil = Date.now() + BOOST_DURATION;
    toast('×2 К КЛИКАМ НА 30 СЕКУНД!');
    playSound('upgrade');
    renderCounters();
    save(true);
  }

  function clearMatchTimers() {
    window.clearInterval(matchClockTimer);
    window.clearTimeout(botClickTimer);
    window.clearInterval(countdownTimer);
    matchClockTimer = null;
    botClickTimer = null;
    countdownTimer = null;
    adaptiveBotTimers.forEach((timer) => window.clearTimeout(timer));
    adaptiveBotTimers = [];
  }

  function startMatch() {
    const league = DATA.leagues[state.leagueIndex];
    if (league.target === null || getTeamPower() < league.target || modalOpen || eventPlaying) return;

    clearMatchTimers();
    matchSession = {
      leagueIndex: state.leagueIndex,
      league,
      period: 1,
      playerGoals: 0,
      botGoals: 0,
      playerClicks: 0,
      botClicks: 0,
      totalPlayerClicks: 0,
      totalBotClicks: 0,
      playerClickTimes: [],
      running: false,
      finished: false,
      victory: false,
      periodEndsAt: 0
    };

    els.matchTitle.innerHTML = `КОМАНДА 67 <span>ПРОТИВ</span> ${league.opponent}`;
    els.botName.textContent = league.botName.toUpperCase();
    openModal(els.matchModal);
    preparePeriod();
  }

  function preparePeriod() {
    clearMatchTimers();
    matchSession.playerClicks = 0;
    matchSession.botClicks = 0;
    matchSession.running = false;
    els.matchBallButton.disabled = true;
    els.matchContinue.hidden = true;
    els.cupCelebration.hidden = true;
    els.matchCountdown.hidden = false;
    els.matchComment.textContent = 'ПРИГОТОВЬСЯ КЛИКАТЬ ПО МЯЧУ!';
    updateMatchDisplay();

    let count = 3;
    els.matchCountdown.textContent = count;
    playSound('count');
    countdownTimer = window.setInterval(() => {
      count -= 1;
      if (count > 0) {
        els.matchCountdown.textContent = count;
        playSound('count');
        return;
      }
      window.clearInterval(countdownTimer);
      countdownTimer = null;
      els.matchCountdown.textContent = 'СТАРТ!';
      playSound('whistle');
      window.setTimeout(beginPeriod, 450);
    }, 750);
  }

  function beginPeriod() {
    if (!matchSession || matchSession.finished) return;
    els.matchCountdown.hidden = true;
    els.matchBallButton.disabled = false;
    els.matchComment.textContent = 'НАЖИМАЙ НА МЯЧ БЫСТРЕЕ БОТА!';
    matchSession.running = true;
    matchSession.periodEndsAt = Date.now() + PERIOD_DURATION;
    PLATFORM.gameplayStart();

    matchClockTimer = window.setInterval(() => {
      if (!matchSession?.running) return;
      const left = Math.max(0, matchSession.periodEndsAt - Date.now());
      els.periodTimer.textContent = (left / 1000).toFixed(1);
      if (left <= 0) finishPeriod();
    }, 100);
    scheduleBotClick();
  }

  function scheduleBotClick() {
    if (!matchSession?.running) return;
    const baseDelay = 1000 / matchSession.league.botRate;
    const randomDelay = baseDelay * (0.68 + Math.random() * 0.64);
    botClickTimer = window.setTimeout(() => {
      if (!matchSession?.running) return;
      matchSession.botClicks += 1;
      matchSession.totalBotClicks += 1;
      pulseSide('.duel-side--bot');
      updateMatchDisplay();
      playSound('bot');
      scheduleBotClick();
    }, randomDelay);
  }

  function handleMatchBallClick() {
    if (!matchSession?.running) return;
    matchSession.playerClicks += 1;
    matchSession.totalPlayerClicks += 1;
    const clickNow = Date.now();
    matchSession.playerClickTimes.push(clickNow);
    matchSession.playerClickTimes = matchSession.playerClickTimes.filter((time) => clickNow - time <= 2000);
    if (Math.random() < matchSession.league.adaptChance) scheduleAdaptiveBotClick();
    els.matchBallButton.classList.remove('is-hit');
    void els.matchBallButton.offsetWidth;
    els.matchBallButton.classList.add('is-hit');
    window.setTimeout(() => els.matchBallButton.classList.remove('is-hit'), 80);
    pulseSide('.duel-side--player');
    updateMatchDisplay();
    playSound('matchTap');
  }

  function scheduleAdaptiveBotClick() {
    const delay = 100 + Math.random() * 360;
    const timer = window.setTimeout(() => {
      adaptiveBotTimers = adaptiveBotTimers.filter((item) => item !== timer);
      if (!matchSession?.running) return;
      matchSession.botClicks += 1;
      matchSession.totalBotClicks += 1;
      pulseSide('.duel-side--bot');
      updateMatchDisplay();
      playSound('bot');
    }, delay);
    adaptiveBotTimers.push(timer);
  }

  function pulseSide(selector) {
    const side = els.matchModal.querySelector(selector);
    side.classList.add('is-pulsing');
    window.setTimeout(() => side.classList.remove('is-pulsing'), 110);
  }

  function updateMatchDisplay() {
    if (!matchSession) return;
    els.periodNumber.textContent = `${matchSession.period} / 2`;
    els.matchScore.textContent = `${matchSession.playerGoals} : ${matchSession.botGoals}`;
    els.playerClicks.textContent = matchSession.playerClicks;
    els.botClicks.textContent = matchSession.botClicks;
    if (!matchSession.running) els.periodTimer.textContent = '30.0';
    const total = matchSession.playerClicks + matchSession.botClicks;
    const playerShare = total === 0 ? 50 : Math.round((matchSession.playerClicks / total) * 100);
    els.duelMeterFill.style.width = `${playerShare}%`;
    const elapsed = Math.max(0.1, (PERIOD_DURATION - Math.max(0, matchSession.periodEndsAt - Date.now())) / 1000);
    const botPace = matchSession.running ? matchSession.botClicks / elapsed : 0;
    els.botPace.textContent = `ТЕМП ${botPace.toFixed(1)}/С`;
  }

  function finishPeriod() {
    if (!matchSession?.running) return;
    matchSession.running = false;
    clearMatchTimers();
    PLATFORM.gameplayStop();
    els.matchBallButton.disabled = true;
    els.periodTimer.textContent = '0.0';

    const playerWon = matchSession.playerClicks >= matchSession.botClicks;
    if (playerWon) {
      matchSession.playerGoals += 1;
      els.matchComment.textContent = `ТАЙМ ЗА ТОБОЙ! ${matchSession.playerClicks} : ${matchSession.botClicks}`;
      playSound('goal');
    } else {
      matchSession.botGoals += 1;
      els.matchComment.textContent = `БОТ ЗАБРАЛ ТАЙМ! ${matchSession.playerClicks} : ${matchSession.botClicks}`;
      playSound('lose');
    }
    updateMatchDisplay();
    els.periodTimer.textContent = '0.0';

    if (matchSession.period < 2) {
      els.matchContinue.textContent = 'ВТОРОЙ ТАЙМ';
      els.matchContinue.hidden = false;
      return;
    }

    finishMatch();
  }

  function finishMatch() {
    matchSession.finished = true;
    matchSession.victory = matchSession.playerGoals > matchSession.botGoals;

    if (matchSession.victory) {
      const isCurrentLeague = state.leagueIndex === matchSession.leagueIndex;
      if (isCurrentLeague) {
        state.leagueIndex = Math.min(DATA.leagues.length - 1, state.leagueIndex + 1);
        state.matchesWon += 1;
      }
      els.matchComment.textContent = `ПОБЕДА ${matchSession.playerGoals}:${matchSession.botGoals}! НОВАЯ ЛИГА ОТКРЫТА`;
      els.matchContinue.textContent = 'ЗАБРАТЬ КУБОК';
      playSound('upgrade');
      render();
      save(true);
      playCupCelebration();
    } else {
      const isDraw = matchSession.playerGoals === matchSession.botGoals;
      els.matchComment.textContent = isDraw
        ? `НИЧЬЯ ${matchSession.playerGoals}:${matchSession.botGoals}. ДЛЯ КУБКА НУЖНА ПОБЕДА!`
        : `ПОРАЖЕНИЕ ${matchSession.playerGoals}:${matchSession.botGoals}. ПОПРОБУЙ ЕЩЁ РАЗ!`;
      els.matchContinue.textContent = 'ВЕРНУТЬСЯ К КОМАНДЕ';
      els.matchContinue.hidden = false;
    }
  }

  function playCupCelebration() {
    els.matchContinue.hidden = true;
    els.cupCelebration.hidden = false;
    els.cupCelebration.classList.remove('is-playing');
    void els.cupCelebration.offsetWidth;
    els.cupCelebration.classList.add('is-playing');
    playSound('cup');
    window.setTimeout(() => {
      els.cupCelebration.hidden = true;
      els.cupCelebration.classList.remove('is-playing');
      els.matchContinue.hidden = false;
    }, 4300);
  }

  function handleMatchContinue() {
    if (!matchSession) return;
    if (!matchSession.finished) {
      matchSession.period += 1;
      preparePeriod();
      return;
    }
    const won = matchSession.victory;
    const wonCount = state.matchesWon;
    clearMatchTimers();
    matchSession = null;
    closeModal(els.matchModal);
    if (won && wonCount > 1) void PLATFORM.showFullscreen();
  }

  function openSettings() {
    els.resetConfirm.hidden = true;
    els.settingsCloseButton.hidden = false;
    renderCounters();
    openModal(els.settingsModal);
  }

  function askReset() {
    els.resetConfirm.hidden = false;
    els.settingsCloseButton.hidden = true;
  }

  function cancelReset() {
    els.resetConfirm.hidden = true;
    els.settingsCloseButton.hidden = false;
  }

  function resetProgress() {
    const soundOn = state.soundOn;
    state = createDefaultState();
    state.soundOn = soundOn;
    eventPlaying = false;
    matchSession = null;
    clearMatchTimers();
    els.feverOverlay.hidden = true;
    closeModal(els.settingsModal);
    render();
    els.tutorial.hidden = false;
    save(true);
    toast('ПРОГРЕСС ПОЛНОСТЬЮ СБРОШЕН');
    playSound('reset');
  }

  function claimDaily() {
    state.lastDaily = todayKey();
    const upgrade = applyTraining(state.selectedId, 67);
    closeModal(els.dailyModal);
    toast('+67 КЛИКОВ ВЫБРАННОМУ ФУТБОЛИСТУ!');
    playSound('upgrade');
    render();
    save(true);
    if (upgrade) showEvolution(upgrade.playerId, upgrade.tier);
  }

  function unlockAudio() {
    if (audioContext) {
      if (audioContext.state === 'suspended') void audioContext.resume();
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (Context) audioContext = new Context();
  }

  function tone(frequency, duration, type = 'square', volume = 0.035, delay = 0) {
    if (!state.soundOn || !audioContext) return;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const start = audioContext.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function playSound(kind) {
    if (!state?.soundOn || !audioContext) return;
    if (kind === 'tap') tone(185 + Math.random() * 28, .065, 'square', .024);
    if (kind === 'select') tone(280, .08, 'triangle', .025);
    if (kind === 'matchTap') tone(240 + Math.random() * 40, .055, 'square', .022);
    if (kind === 'bot') tone(115, .045, 'triangle', .012);
    if (kind === 'count') tone(470, .12, 'square', .025);
    if (kind === 'whistle') { tone(1600, .22, 'sine', .025); tone(2100, .2, 'sine', .02, .18); }
    if (kind === 'goal') { [220, 277, 330, 440].forEach((note, index) => tone(note, .4, 'square', .03, index * .07)); }
    if (kind === 'lose') { tone(210, .25, 'sawtooth', .025); tone(150, .35, 'sawtooth', .025, .2); }
    if (kind === 'upgrade') { tone(330, .14, 'square', .04); tone(495, .14, 'square', .035, .11); tone(660, .3, 'triangle', .04, .22); }
    if (kind === 'event') { [220, 330, 440, 660].forEach((note, index) => tone(note, .28, 'sawtooth', .03, index * .1)); }
    if (kind === 'achievement') { tone(620, .15, 'square', .035); tone(820, .25, 'triangle', .04, .12); }
    if (kind === 'cup') { [262, 330, 392, 523, 659].forEach((note, index) => tone(note, .55, 'square', .03, index * .11)); }
    if (kind === 'reset') { tone(300, .18, 'square', .025); tone(150, .3, 'triangle', .025, .16); }
  }

  function toggleSound() {
    state.soundOn = !state.soundOn;
    unlockAudio();
    if (state.soundOn) playSound('select');
    renderCounters();
    save(true);
  }

  function bindEvents() {
    els.rewardButton.addEventListener('click', activateBoost);
    els.matchButton.addEventListener('click', startMatch);
    els.matchBallButton.addEventListener('click', handleMatchBallClick);
    els.matchContinue.addEventListener('click', handleMatchContinue);
    els.soundButton.addEventListener('click', toggleSound);
    els.settingsButton.addEventListener('click', openSettings);
    els.settingsSoundButton.addEventListener('click', toggleSound);
    els.resetProgressButton.addEventListener('click', askReset);
    els.resetCancelButton.addEventListener('click', cancelReset);
    els.resetConfirmButton.addEventListener('click', resetProgress);
    els.settingsCloseButton.addEventListener('click', () => closeModal(els.settingsModal));
    els.evolutionContinue.addEventListener('click', () => closeModal(els.evolutionModal));
    els.dailyClaim.addEventListener('click', claimDaily);
    document.addEventListener('contextmenu', (event) => event.preventDefault());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        PLATFORM.gameplayStop();
        save(true);
      } else if (!modalOpen && !eventPlaying) {
        PLATFORM.gameplayStart();
      }
    });
    window.addEventListener('resize', refitVisibleNames, { passive: true });
    window.addEventListener('beforeunload', () => save(true));
  }

  async function init() {
    cacheElements();
    await PLATFORM.init();
    const rawSave = await PLATFORM.load();
    state = hydrateState(rawSave);
    pendingDaily = state.lastDaily !== todayKey();

    buildRoster();
    bindEvents();
    render();
    uiTimer = window.setInterval(renderCounters, 250);

    window.setTimeout(() => {
      els.loadingScreen.classList.add('is-done');
      els.game.classList.remove('is-loading');
      PLATFORM.ready();
      PLATFORM.gameplayStart();
      if (!state.tutorialDone) els.tutorial.hidden = false;
      if (pendingDaily) {
        pendingDaily = false;
        openModal(els.dailyModal);
      }
    }, 900);
  }

  init().catch((error) => {
    console.error('[Команда 67] Ошибка запуска:', error);
    els.loadingScreen?.classList.add('is-done');
    els.game?.classList.remove('is-loading');
  });
})();
