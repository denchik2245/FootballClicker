(function () {
  'use strict';

  const STORAGE_KEY = 'football67-save-v1';
  let ysdk = null;
  let player = null;
  let initialized = false;
  let saveTimer = null;

  function isLocal() {
    return location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  }

  function loadSdk() {
    if (window.YaGames || isLocal()) return Promise.resolve();
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://yandex.ru/games/sdk/v2';
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        console.warn('[Football67] Could not load Yandex Games SDK.');
        resolve();
      };
      document.head.appendChild(script);
    });
  }

  async function init() {
    if (initialized) return { ysdk, player };
    initialized = true;

    try {
      await loadSdk();
      if (window.YaGames) {
        ysdk = await window.YaGames.init();
        try {
          player = await ysdk.getPlayer();
        } catch (error) {
          console.warn('[Football67] Player is unavailable:', error);
        }
      }
    } catch (error) {
      console.warn('[Football67] Yandex SDK is unavailable, local mode enabled:', error);
    }

    return { ysdk, player };
  }

  function getLanguage() {
    const sdkLang = ysdk?.environment?.i18n?.lang;
    const browserLang = navigator.language?.slice(0, 2);
    return sdkLang === 'ru' || browserLang === 'ru' ? 'ru' : 'en';
  }

  function readLocal() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (error) {
      console.warn('[Football67] Could not read local save:', error);
      return null;
    }
  }

  async function readCloud() {
    if (!player) return null;
    try {
      const data = await player.getData(['football67']);
      return data?.football67 || null;
    } catch (error) {
      console.warn('[Football67] Could not read cloud save:', error);
      return null;
    }
  }

  async function load() {
    const local = readLocal();
    const cloud = await readCloud();
    if (!local) return cloud;
    if (!cloud) return local;
    return Number(cloud.savedAt || 0) > Number(local.savedAt || 0) ? cloud : local;
  }

  function writeLocal(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('[Football67] Could not write local save:', error);
    }
  }

  async function writeCloud(state) {
    if (!player) return;
    try {
      await player.setData({ football67: state }, true);
    } catch (error) {
      console.warn('[Football67] Could not write cloud save:', error);
    }
  }

  function save(state, immediate) {
    writeLocal(state);
    window.clearTimeout(saveTimer);
    if (immediate) {
      void writeCloud(state);
      return;
    }
    saveTimer = window.setTimeout(() => void writeCloud(state), 2500);
  }

  function gameplayStart() {
    try { ysdk?.features?.GameplayAPI?.start(); } catch (error) { console.warn(error); }
  }

  function gameplayStop() {
    try { ysdk?.features?.GameplayAPI?.stop(); } catch (error) { console.warn(error); }
  }

  function ready() {
    try { ysdk?.features?.LoadingAPI?.ready(); } catch (error) { console.warn(error); }
  }

  function showRewarded() {
    if (!ysdk?.adv?.showRewardedVideo) return Promise.resolve(isLocal());

    gameplayStop();
    return new Promise((resolve) => {
      let rewarded = false;
      ysdk.adv.showRewardedVideo({
        callbacks: {
          onRewarded: () => { rewarded = true; },
          onClose: () => { gameplayStart(); resolve(rewarded); },
          onError: (error) => { console.warn('[Football67] Rewarded ad error:', error); gameplayStart(); resolve(false); }
        }
      });
    });
  }

  function showFullscreen() {
    if (!ysdk?.adv?.showFullscreenAdv) return Promise.resolve(isLocal());

    gameplayStop();
    return new Promise((resolve) => {
      ysdk.adv.showFullscreenAdv({
        callbacks: {
          onClose: (wasShown) => { gameplayStart(); resolve(Boolean(wasShown)); },
          onError: (error) => { console.warn('[Football67] Fullscreen ad error:', error); gameplayStart(); resolve(false); }
        }
      });
    });
  }

  window.F67_PLATFORM = {
    init,
    getLanguage,
    load,
    save,
    ready,
    gameplayStart,
    gameplayStop,
    showRewarded,
    showFullscreen,
    isLocal
  };
})();
