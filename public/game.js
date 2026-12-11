import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  query,
  orderBy,
  limit,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';

(() => {
  'use strict';

  const firebaseConfig = {
    apiKey: 'AIzaSyCv2JF2bpaV0vZvxDmHZk9xojig8FIx9So',
    authDomain: 'street-rider-2206d.firebaseapp.com',
    projectId: 'street-rider-2206d',
    storageBucket: 'street-rider-2206d.firebasestorage.app',
    messagingSenderId: '728361021827',
    appId: '1:728361021827:web:af750893f2775cac6a06b6',
    measurementId: 'G-ZBGL19TK8L',
  };

  /**
   * StorageService
   * Local persistence for nickname, personal best, and mute preference.
   */
  const StorageService = {
    KEYS: {
      NICKNAME: 'street_ride_nickname',
      BEST_SCORE: 'street_ride_best_score',
      MUTED: 'street_ride_muted',
    },

    getNickname() {
      return localStorage.getItem(this.KEYS.NICKNAME) || '';
    },

    setNickname(name) {
      localStorage.setItem(this.KEYS.NICKNAME, name);
    },

    getBestScore() {
      const val = parseInt(localStorage.getItem(this.KEYS.BEST_SCORE), 10);
      return Number.isFinite(val) ? val : 0;
    },

    setBestScore(score) {
      localStorage.setItem(this.KEYS.BEST_SCORE, String(score));
    },

    isMuted() {
      return localStorage.getItem(this.KEYS.MUTED) === 'true';
    },

    setMuted(muted) {
      localStorage.setItem(this.KEYS.MUTED, String(muted));
    },
  };

  /**
   * CloudService
   * Firebase Anonymous Auth + Cloud Firestore real-time leaderboard.
   * Gracefully falls back to OFFLINE mode if connection fails.
   */
  class CloudService {
    constructor(onStatusChange, onLeaderboardUpdate) {
      this.onStatusChange = onStatusChange;
      this.onLeaderboardUpdate = onLeaderboardUpdate;
      this.uid = null;
      this.db = null;
      this.auth = null;
      this.unsubscribeLeaderboard = null;
      this.isOnline = false;
    }

    init() {
      try {
        const app = initializeApp(firebaseConfig);
        this.auth = getAuth(app);
        this.db = getFirestore(app);

        onAuthStateChanged(this.auth, (user) => {
          if (user) {
            this.uid = user.uid;
            this.setOnline(true);
            this.subscribeLeaderboard();
          } else {
            this.uid = null;
            this.setOnline(false);
          }
        });

        signInAnonymously(this.auth).catch((err) => {
          console.warn('Firebase anonymous auth failed, running offline:', err);
          this.setOnline(false);
        });
      } catch (err) {
        console.warn('Firebase initialization failed, running offline:', err);
        this.setOnline(false);
      }
    }

    setOnline(online) {
      this.isOnline = online;
      if (this.onStatusChange) {
        this.onStatusChange(online);
      }
    }

    subscribeLeaderboard() {
      if (!this.db || this.unsubscribeLeaderboard) return;

      const q = query(
        collection(this.db, 'leaderboard'),
        orderBy('bestScore', 'desc'),
        limit(10)
      );

      this.unsubscribeLeaderboard = onSnapshot(
        q,
        (snapshot) => {
          this.setOnline(true);
          const entries = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            entries.push({
              uid: docSnap.id,
              playerName: data.playerName || 'PLAYER',
              bestScore: data.bestScore || 0,
            });
          });
          if (this.onLeaderboardUpdate) {
            this.onLeaderboardUpdate(entries);
          }
        },
        (err) => {
          console.warn('Firestore leaderboard listener error:', err);
          this.setOnline(false);
        }
      );
    }

    async submitBestScore(playerName, score) {
      if (!this.db || !this.uid || score <= 0) return;

      const userRef = doc(this.db, 'leaderboard', this.uid);
      try {
        await runTransaction(this.db, async (transaction) => {
          const snap = await transaction.get(userRef);
          if (snap.exists()) {
            const currentBest = snap.data().bestScore || 0;
            if (score <= currentBest) {
              return;
            }
          }
          transaction.set(userRef, {
            playerName,
            bestScore: score,
            updatedAt: serverTimestamp(),
          });
        });
        this.setOnline(true);
      } catch (err) {
        console.warn('Failed to update cloud leaderboard:', err);
        this.setOnline(false);
      }
    }
  }

  /**
   * SoundEngine
   * Retro 8-bit Web Audio API synthesizer.
   */
  class SoundEngine {
    constructor() {
      this.muted = StorageService.isMuted();
      this.ctx = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    playTone(freq, duration, type = 'square', volume = 0.08, slideTo = null) {
      if (this.muted) return;
      this.ensureContext();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }

      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    }

    steer() {
      this.playTone(260, 0.06, 'triangle', 0.06, 340);
    }

    score() {
      this.playTone(660, 0.07, 'square', 0.06);
      setTimeout(() => this.playTone(880, 0.1, 'square', 0.06), 60);
    }

    hit() {
      this.playTone(160, 0.25, 'sawtooth', 0.11, 45);
    }

    toggleMute() {
      this.muted = !this.muted;
      StorageService.setMuted(this.muted);
      return this.muted;
    }
  }

  /**
   * StreetRideGame
   * Top-down retro street racer with 3-lane steering, oncoming traffic,
   * increasing speed, and real-time cloud leaderboard.
   */
  class StreetRideGame {
    constructor() {
      this.canvas = document.getElementById('gameCanvas');
      this.ctx = this.canvas.getContext('2d');
      this.width = this.canvas.width;
      this.height = this.canvas.height;

      // Road geometry
      this.roadMargin = 54;
      this.roadWidth = this.width - this.roadMargin * 2;
      this.laneCount = 3;
      this.laneWidth = this.roadWidth / this.laneCount;

      // UI Elements
      this.nicknameOverlay = document.getElementById('nicknameOverlay');
      this.startOverlay = document.getElementById('startOverlay');
      this.gameOverOverlay = document.getElementById('gameOverOverlay');
      this.nicknameForm = document.getElementById('nicknameForm');
      this.nicknameInput = document.getElementById('nicknameInput');
      this.nicknameError = document.getElementById('nicknameError');
      this.playerBadge = document.getElementById('playerBadge');
      this.muteBtn = document.getElementById('muteBtn');
      this.startBest = document.getElementById('startBest');
      this.finalScore = document.getElementById('finalScore');
      this.finalBest = document.getElementById('finalBest');
      this.medalDisplay = document.getElementById('medalDisplay');
      this.leaderboardList = document.getElementById('leaderboardList');
      this.cloudStatusBadge = document.getElementById('cloudStatusBadge');

      this.sound = new SoundEngine();
      this.nickname = StorageService.getNickname();
      this.bestScore = StorageService.getBestScore();

      this.state = 'NICKNAME'; // NICKNAME | START | PLAYING | GAMEOVER
      this.score = 0;
      this.lastTime = 0;
      this.roadOffset = 0;
      this.traffic = [];
      this.spawnTimer = 0;

      this.player = {
        lane: 1,
        x: this.getLaneCenter(1),
        targetX: this.getLaneCenter(1),
        y: this.height - 105,
        width: 44,
        height: 74,
        tilt: 0,
      };

      this.cloud = new CloudService(
        (online) => this.updateCloudStatusUI(online),
        (entries) => this.renderLeaderboard(entries)
      );

      this.bindEvents();
      this.updateMuteUI();
      this.cloud.init();

      if (this.nickname) {
        this.setPlayer(this.nickname);
        this.showStartScreen();
      } else {
        this.showNicknameScreen();
      }

      requestAnimationFrame((t) => this.loop(t));
    }

    getLaneCenter(lane) {
      return this.roadMargin + this.laneWidth * lane + this.laneWidth / 2;
    }

    bindEvents() {
      this.nicknameForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = this.nicknameInput.value.trim().toUpperCase();
        if (raw.length < 3 || raw.length > 12) {
          this.nicknameError.textContent = 'USE 3 TO 12 CHARACTERS';
          return;
        }
        this.nicknameError.textContent = '';
        StorageService.setNickname(raw);
        this.setPlayer(raw);
        this.showStartScreen();
      });

      document.getElementById('startPlayBtn').addEventListener('click', () => {
        this.startGame();
      });

      document.getElementById('restartBtn').addEventListener('click', () => {
        this.startGame();
      });

      document.getElementById('changeNickFromStartBtn').addEventListener('click', () => {
        this.showNicknameScreen();
      });

      document.getElementById('changeNickFromOverBtn').addEventListener('click', () => {
        this.showNicknameScreen();
      });

      this.muteBtn.addEventListener('click', () => {
        this.sound.toggleMute();
        this.updateMuteUI();
      });

      window.addEventListener('keydown', (e) => {
        if (this.state === 'NICKNAME') return;

        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          if (this.state === 'PLAYING') this.moveLane(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          if (this.state === 'PLAYING') this.moveLane(1);
        } else if (e.code === 'Space' || e.code === 'Enter') {
          if (this.state === 'START' || this.state === 'GAMEOVER') {
            e.preventDefault();
            this.startGame();
          }
        }
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING') return;
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        if (clickX < rect.width / 2) {
          this.moveLane(-1);
        } else {
          this.moveLane(1);
        }
      });
    }

    setPlayer(name) {
      this.nickname = name;
      this.playerBadge.textContent = `PLAYER: ${name}`;
      this.playerBadge.classList.remove('hidden');
    }

    updateMuteUI() {
      this.muteBtn.textContent = this.sound.muted ? 'SFX: OFF' : 'SFX: ON';
    }

    updateCloudStatusUI(online) {
      this.cloudStatusBadge.textContent = online ? 'CLOUD' : 'OFFLINE';
      this.cloudStatusBadge.className = `local-tag ${online ? 'cloud' : 'offline'}`;
    }

    showNicknameScreen() {
      this.state = 'NICKNAME';
      this.nicknameInput.value = this.nickname;
      this.nicknameOverlay.classList.remove('hidden');
      this.startOverlay.classList.add('hidden');
      this.gameOverOverlay.classList.add('hidden');
      setTimeout(() => this.nicknameInput.focus(), 50);
    }

    showStartScreen() {
      this.state = 'START';
      this.resetEntities();
      this.startBest.textContent = String(this.bestScore);
      this.nicknameOverlay.classList.add('hidden');
      this.startOverlay.classList.remove('hidden');
      this.gameOverOverlay.classList.add('hidden');
    }

    startGame() {
      this.resetEntities();
      this.state = 'PLAYING';
      this.nicknameOverlay.classList.add('hidden');
      this.startOverlay.classList.add('hidden');
      this.gameOverOverlay.classList.add('hidden');
    }

    resetEntities() {
      this.score = 0;
      this.traffic = [];
      this.spawnTimer = 0.5;
      this.player.lane = 1;
      this.player.x = this.getLaneCenter(1);
      this.player.targetX = this.player.x;
      this.player.tilt = 0;
    }

    moveLane(dir) {
      const nextLane = Math.max(0, Math.min(this.laneCount - 1, this.player.lane + dir));
      if (nextLane !== this.player.lane) {
        this.player.lane = nextLane;
        this.player.targetX = this.getLaneCenter(nextLane);
        this.player.tilt = dir * 0.16;
        this.sound.steer();
      }
    }

    getDifficulty() {
      const level = Math.min(this.score, 45);
      return {
        roadSpeed: 280 + level * 7,
        trafficSpeed: 220 + level * 6,
        spawnInterval: Math.max(0.48, 1.05 - level * 0.012),
      };
    }

    spawnTraffic() {
      const colors = ['#ef476f', '#118ab2', '#ffd166', '#06d6a0', '#9b5de5'];
      const lane = Math.floor(Math.random() * this.laneCount);
      const color = colors[Math.floor(Math.random() * colors.length)];

      const tooClose = this.traffic.some(
        (car) => car.lane === lane && car.y < 140
      );
      if (tooClose) return;

      this.traffic.push({
        lane,
        x: this.getLaneCenter(lane),
        y: -90,
        width: 44,
        height: 74,
        color,
        passed: false,
      });
    }

    update(dt) {
      const diff = this.getDifficulty();

      if (this.state === 'START') {
        this.roadOffset = (this.roadOffset + 220 * dt) % 60;
        return;
      }

      if (this.state !== 'PLAYING') return;

      this.roadOffset = (this.roadOffset + diff.roadSpeed * dt) % 60;

      const dx = this.player.targetX - this.player.x;
      this.player.x += dx * Math.min(1, dt * 16);
      this.player.tilt *= Math.max(0, 1 - dt * 10);

      this.spawnTimer += dt;
      if (this.spawnTimer >= diff.spawnInterval) {
        this.spawnTimer = 0;
        this.spawnTraffic();
      }

      for (let i = this.traffic.length - 1; i >= 0; i--) {
        const car = this.traffic[i];
        car.y += diff.trafficSpeed * dt;

        if (!car.passed && car.y > this.player.y + this.player.height / 2) {
          car.passed = true;
          this.score += 1;
          this.sound.score();
        }

        const hitX = Math.abs(this.player.x - car.x) < (this.player.width + car.width) * 0.42;
        const hitY = Math.abs(this.player.y - car.y) < (this.player.height + car.height) * 0.44;
        if (hitX && hitY) {
          this.triggerGameOver();
          return;
        }

        if (car.y > this.height + 100) {
          this.traffic.splice(i, 1);
        }
      }
    }

    getMedal(score) {
      if (score >= 40) return { label: 'PLATINUM', cls: 'platinum' };
      if (score >= 30) return { label: 'GOLD', cls: 'gold' };
      if (score >= 20) return { label: 'SILVER', cls: 'silver' };
      if (score >= 10) return { label: 'BRONZE', cls: 'bronze' };
      return { label: 'NONE', cls: 'none' };
    }

    triggerGameOver() {
      this.state = 'GAMEOVER';
      this.sound.hit();

      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        StorageService.setBestScore(this.bestScore);
        this.cloud.submitBestScore(this.nickname, this.bestScore);
      }

      const medal = this.getMedal(this.score);
      this.finalScore.textContent = String(this.score);
      this.finalBest.textContent = String(this.bestScore);
      this.medalDisplay.textContent = medal.label;
      this.medalDisplay.className = `medal-badge ${medal.cls}`;

      this.gameOverOverlay.classList.remove('hidden');
    }

    renderLeaderboard(entries = []) {
      this.leaderboardList.innerHTML = '';

      if (entries.length === 0) {
        const li = document.createElement('li');
        li.className = 'empty-row';
        li.textContent = 'NO SCORES YET';
        this.leaderboardList.appendChild(li);
        return;
      }

      entries.forEach((entry, idx) => {
        const li = document.createElement('li');
        const left = document.createElement('span');
        left.className = 'lb-name';

        const rank = document.createElement('span');
        rank.className = 'lb-rank';
        rank.textContent = `#${idx + 1}`;

        const name = document.createTextNode(entry.playerName);
        left.appendChild(rank);
        left.appendChild(name);

        const score = document.createElement('span');
        score.className = 'lb-score';
        score.textContent = String(entry.bestScore);

        li.appendChild(left);
        li.appendChild(score);
        this.leaderboardList.appendChild(li);
      });
    }

    drawCar(x, y, width, height, bodyColor, isPlayer = false, tilt = 0) {
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);

      // Tires
      ctx.fillStyle = '#090b12';
      ctx.fillRect(-width / 2 - 4, -height / 2 + 10, 6, 16);
      ctx.fillRect(width / 2 - 2, -height / 2 + 10, 6, 16);
      ctx.fillRect(-width / 2 - 4, height / 2 - 26, 6, 16);
      ctx.fillRect(width / 2 - 2, height / 2 - 26, 6, 16);

      // Car body
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.strokeRect(-width / 2, -height / 2, width, height);

      // Windshield
      ctx.fillStyle = '#1b263b';
      if (isPlayer) {
        ctx.fillRect(-width / 2 + 6, -height / 2 + 16, width - 12, 16);
        ctx.fillStyle = '#ffec27';
        ctx.fillRect(-width / 2 + 4, -height / 2 + 2, 10, 5);
        ctx.fillRect(width / 2 - 14, -height / 2 + 2, 10, 5);
        ctx.fillStyle = '#fff';
        ctx.fillRect(-4, -height / 2 + 34, 8, height - 40);
      } else {
        ctx.fillRect(-width / 2 + 6, height / 2 - 32, width - 12, 16);
        ctx.fillStyle = '#ffec27';
        ctx.fillRect(-width / 2 + 4, height / 2 - 7, 10, 5);
        ctx.fillRect(width / 2 - 14, height / 2 - 7, 10, 5);
      }

      ctx.restore();
    }

    draw() {
      const ctx = this.ctx;

      // Sidewalks / grass shoulders
      ctx.fillStyle = '#1b4332';
      ctx.fillRect(0, 0, this.width, this.height);

      // Curbs
      ctx.fillStyle = '#e63946';
      ctx.fillRect(this.roadMargin - 8, 0, 8, this.height);
      ctx.fillRect(this.width - this.roadMargin, 0, 8, this.height);

      ctx.fillStyle = '#f1faee';
      for (let y = -60 + this.roadOffset; y < this.height; y += 60) {
        ctx.fillRect(this.roadMargin - 8, y, 8, 30);
        ctx.fillRect(this.width - this.roadMargin, y, 8, 30);
      }

      // Asphalt road
      ctx.fillStyle = '#2b2d42';
      ctx.fillRect(this.roadMargin, 0, this.roadWidth, this.height);

      // Dashed lane dividers
      ctx.fillStyle = '#ffd166';
      for (let lane = 1; lane < this.laneCount; lane++) {
        const lx = this.roadMargin + lane * this.laneWidth - 3;
        for (let y = -60 + this.roadOffset; y < this.height; y += 60) {
          ctx.fillRect(lx, y, 6, 32);
        }
      }

      // Oncoming traffic
      for (const car of this.traffic) {
        this.drawCar(car.x, car.y, car.width, car.height, car.color, false, 0);
      }

      // Player car
      this.drawCar(
        this.player.x,
        this.player.y,
        this.player.width,
        this.player.height,
        '#4ce0b3',
        true,
        this.player.tilt
      );

      // Live Score HUD
      if (this.state === 'PLAYING') {
        ctx.font = '22px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText(String(this.score), this.width / 2 + 3, 45);
        ctx.fillStyle = '#fff';
        ctx.fillText(String(this.score), this.width / 2, 42);
      }
    }

    loop(timestamp) {
      if (!this.lastTime) this.lastTime = timestamp;
      const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05);
      this.lastTime = timestamp;

      this.update(dt);
      this.draw();

      requestAnimationFrame((t) => this.loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    new StreetRideGame();
  });
})();
