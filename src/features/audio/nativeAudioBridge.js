import { Capacitor, registerPlugin } from '@capacitor/core';

const NativeAudioPlugin = registerPlugin('AudioPlayer');

/**
 * Cross-platform audio bridge:
 * - On Android Capacitor: uses native Media3 ExoPlayer + MediaSessionService (`WorshipPlaybackService`).
 * - On Web / Dev Browser: uses HTML5 <audio> with Web Audio API AnalyserNode + navigator.mediaSession.
 */
class AudioEngineBridge {
  constructor() {
    this.isNative = Capacitor.isNativePlatform();
    this.listeners = new Set();
    this.visualizerListeners = new Set();
    this.htmlAudio = null;
    this.audioCtx = null;
    this.analyser = null;
    this.freqData = null;
    this.rafId = null;
    this.state = {
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      currentIndex: -1,
      currentTrackId: '',
      isBuffering: false,
      speed: 1,
      repeatMode: 'off', // 'off' | 'all' | 'one'
      shuffle: false,
    };
    this.queue = [];
    this.hasNativeSource = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    if (this.isNative) {
      NativeAudioPlugin.addListener('stateChange', (nativeState) => {
        if (!this.hasNativeSource) return;
        this.state = {
          ...this.state,
          isPlaying: Boolean(nativeState.isPlaying),
          currentTime: Number(nativeState.currentTime) || 0,
          duration: Number(nativeState.duration) || 0,
          currentIndex: typeof nativeState.currentIndex === 'number' ? nativeState.currentIndex : this.state.currentIndex,
          currentTrackId: nativeState.currentTrackId || this.state.currentTrackId,
          isBuffering: Boolean(nativeState.isBuffering),
        };
        this._emitState();
      });
      this._startVisualizerFallbackLoop();
      return;
    }

    if (typeof Audio !== 'undefined') {
      this.htmlAudio = new Audio();
      this.htmlAudio.crossOrigin = 'anonymous';
      this.htmlAudio.preload = 'metadata';

      this.htmlAudio.addEventListener('timeupdate', () => {
        this.state = {
          ...this.state,
          currentTime: this.htmlAudio.currentTime || 0,
          duration: Number.isFinite(this.htmlAudio.duration) ? this.htmlAudio.duration : (this.queue[this.state.currentIndex]?.durationSec || 0),
        };
        this._emitState();
      });

      this.htmlAudio.addEventListener('play', () => {
        this.state = { ...this.state, isPlaying: true, isBuffering: false };
        this._emitState();
      });

      this.htmlAudio.addEventListener('pause', () => {
        this.state = { ...this.state, isPlaying: false };
        this._emitState();
      });

      this.htmlAudio.addEventListener('waiting', () => {
        this.state = { ...this.state, isBuffering: true };
        this._emitState();
      });

      this.htmlAudio.addEventListener('canplay', () => {
        this.state = { ...this.state, isBuffering: false };
        this._emitState();
      });

      this.htmlAudio.addEventListener('ended', () => {
        if (this.state.repeatMode === 'one') {
          this.htmlAudio.currentTime = 0;
          this.htmlAudio.play().catch(() => {});
          return;
        }
        this.next();
      });

      this.htmlAudio.addEventListener('error', () => {
        // Fallback gentle progression timer for preview tracks whose remote R2 stream URL isn't hosted yet
        this.state = { ...this.state, isBuffering: false };
        this._emitState();
      });
    }
    this._startVisualizerFallbackLoop();
  }

  _ensureWebAudioAnalyser() {
    if (this.isNative || !this.htmlAudio || this.analyser) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.audioCtx = new Ctx();
      const source = this.audioCtx.createMediaElementSource(this.htmlAudio);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      source.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    } catch {
      // Cross-origin or sandbox restriction; smooth envelope fallback runs cleanly
    }
  }

  _startVisualizerFallbackLoop() {
    let phase = 0;
    const tick = () => {
      if (this.visualizerListeners.size > 0) {
        const bands = new Array(24).fill(0);
        if (this.state.isPlaying) {
          if (this.analyser && this.freqData) {
            this.analyser.getByteFrequencyData(this.freqData);
            const sum = this.freqData.reduce((a, b) => a + b, 0);
            if (sum > 0) {
              for (let i = 0; i < 24; i++) {
                bands[i] = (this.freqData[i % this.freqData.length] || 0) / 255;
              }
            } else {
              phase += 0.14;
              for (let i = 0; i < 24; i++) {
                bands[i] = 0.25 + 0.5 * Math.abs(Math.sin(phase + i * 0.42));
              }
            }
          } else {
            phase += 0.14;
            for (let i = 0; i < 24; i++) {
              bands[i] = 0.22 + 0.55 * Math.abs(Math.sin(phase + i * 0.45) * Math.cos(phase * 0.4 + i));
            }
          }
        }
        this.visualizerListeners.forEach((cb) => cb(bands));
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  subscribe(cb) {
    this.init();
    this.listeners.add(cb);
    cb({ ...this.state });
    return () => this.listeners.delete(cb);
  }

  subscribeVisualizer(cb) {
    this.init();
    this.visualizerListeners.add(cb);
    return () => this.visualizerListeners.delete(cb);
  }

  _emitState() {
    const snap = { ...this.state };
    this.listeners.forEach((cb) => cb(snap));
  }

  async setQueue(tracks, startIndex = 0, autoPlay = true) {
    this.init();
    this.queue = Array.isArray(tracks) ? tracks : [];
    const safeIdx = Math.max(0, Math.min(startIndex, Math.max(0, this.queue.length - 1)));
    const target = this.queue[safeIdx];

    if (!target) return;

    this.state = {
      ...this.state,
      currentIndex: safeIdx,
      currentTrackId: target.id,
      currentTime: 0,
      duration: target.durationSec || 0,
    };

    if (this.isNative) {
      const targetUrl = target.resolvedUrl || target.streamUrl || '';
      const playableTracks = this.queue.filter((t) => Boolean(t.resolvedUrl || t.streamUrl));
      if (targetUrl && playableTracks.length > 0) {
        this.hasNativeSource = true;
        const mappedStart = Math.max(0, playableTracks.findIndex((t) => t.id === target.id));
        const payload = playableTracks.map((t) => ({
          id: t.id,
          title: t.title || 'Worship Track',
          artist: (t.artistNames && t.artistNames.join(', ')) || '',
          album: t.albumTitle || '',
          url: t.resolvedUrl || t.streamUrl,
          artworkUrl: t.artworkUrl || '',
        }));
        const res = await NativeAudioPlugin.setQueue({
          tracks: payload,
          startIndex: mappedStart,
          autoPlay,
        });
        this.state = { ...this.state, ...res, currentIndex: safeIdx };
      } else {
        this.hasNativeSource = false;
        this.state = { ...this.state, isPlaying: autoPlay, isBuffering: false };
      }
      this._emitState();
      return;
    }

    if (this.htmlAudio) {
      const src = target.resolvedUrl || target.streamUrl || '';
      this.htmlAudio.playbackRate = this.state.speed;
      if (src) {
        this.htmlAudio.src = src;
        if (autoPlay) {
          this._ensureWebAudioAnalyser();
          if (this.audioCtx?.state === 'suspended') {
            this.audioCtx.resume().catch(() => {});
          }
          this.htmlAudio.play().catch(() => {
            this.state = { ...this.state, isPlaying: autoPlay };
            this._emitState();
          });
        }
      } else {
        this.htmlAudio.removeAttribute('src');
        this.state = { ...this.state, isPlaying: autoPlay };
      }

      if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: target.title || 'Worship Track',
            artist: (target.artistNames && target.artistNames.join(', ')) || undefined,
            album: target.albumTitle || undefined,
          });
          navigator.mediaSession.setActionHandler('play', () => this.play());
          navigator.mediaSession.setActionHandler('pause', () => this.pause());
          navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
          navigator.mediaSession.setActionHandler('previoustrack', () => this.previous());
        } catch {
          // Ignore unsupported MediaMetadata actions
        }
      }
    }
    this._emitState();
  }

  async play() {
    this.init();
    if (this.isNative && this.hasNativeSource) {
      const res = await NativeAudioPlugin.play();
      this.state = { ...this.state, ...res };
      this._emitState();
      return;
    }
    if (this.htmlAudio && this.htmlAudio.src) {
      this._ensureWebAudioAnalyser();
      if (this.audioCtx?.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      await this.htmlAudio.play().catch(() => {});
    }
    this.state = { ...this.state, isPlaying: true };
    this._emitState();
  }

  async pause() {
    this.init();
    if (this.isNative && this.hasNativeSource) {
      const res = await NativeAudioPlugin.pause();
      this.state = { ...this.state, ...res };
      this._emitState();
      return;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
    this.state = { ...this.state, isPlaying: false };
    this._emitState();
  }

  async seekTo(seconds) {
    const safeSec = Math.max(0, Number(seconds) || 0);
    if (this.isNative && this.hasNativeSource) {
      const res = await NativeAudioPlugin.seekTo({ seconds: safeSec });
      this.state = { ...this.state, ...res };
      this._emitState();
      return;
    }
    if (this.htmlAudio && this.htmlAudio.src) {
      this.htmlAudio.currentTime = safeSec;
    }
    this.state = { ...this.state, currentTime: safeSec };
    this._emitState();
  }

  async next() {
    if (!this.queue.length) return;
    if (this.isNative && this.hasNativeSource) {
      const res = await NativeAudioPlugin.next();
      this.state = { ...this.state, ...res };
      this._emitState();
      return;
    }
    let nextIdx = this.state.currentIndex + 1;
    if (this.state.shuffle && this.queue.length > 1) {
      nextIdx = Math.floor(Math.random() * this.queue.length);
    } else if (nextIdx >= this.queue.length) {
      if (this.state.repeatMode === 'all') {
        nextIdx = 0;
      } else {
        this.state = { ...this.state, isPlaying: false, currentTime: 0 };
        this._emitState();
        return;
      }
    }
    await this.setQueue(this.queue, nextIdx, true);
  }

  async previous() {
    if (!this.queue.length) return;
    if (this.state.currentTime > 4) {
      await this.seekTo(0);
      return;
    }
    if (this.isNative && this.hasNativeSource) {
      const res = await NativeAudioPlugin.previous();
      this.state = { ...this.state, ...res };
      this._emitState();
      return;
    }
    const prevIdx =
      this.state.currentIndex - 1 < 0 ? this.queue.length - 1 : this.state.currentIndex - 1;
    await this.setQueue(this.queue, prevIdx, true);
  }

  async setSpeed(speed) {
    const clamped = Math.max(0.5, Math.min(2.0, Number(speed) || 1));
    this.state = { ...this.state, speed: clamped };
    if (this.isNative && this.hasNativeSource) {
      await NativeAudioPlugin.setPlaybackSpeed({ speed: clamped }).catch(() => {});
    } else if (this.htmlAudio) {
      this.htmlAudio.playbackRate = clamped;
    }
    this._emitState();
  }

  async setRepeatMode(mode) {
    this.state = { ...this.state, repeatMode: mode };
    if (this.isNative && this.hasNativeSource) {
      await NativeAudioPlugin.setRepeatMode({ mode }).catch(() => {});
    }
    this._emitState();
  }

  async setShuffle(enabled) {
    this.state = { ...this.state, shuffle: Boolean(enabled) };
    if (this.isNative && this.hasNativeSource) {
      await NativeAudioPlugin.setShuffleMode({ enabled: Boolean(enabled) }).catch(() => {});
    }
    this._emitState();
  }
}

export const audioBridge = new AudioEngineBridge();
