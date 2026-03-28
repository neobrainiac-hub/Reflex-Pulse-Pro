/* script.js */

// --- STATE AND ELEMENTS ---
const Els = {
    screens: document.querySelectorAll('.screen'),
    preloader: document.getElementById('preloader'),
    landing: document.getElementById('landing-screen'),
    game: document.getElementById('game-screen'),
    duoScreen: document.getElementById('duo-screen'),
    result: document.getElementById('result-screen'),
    
    // UI Elements
    btnStats: document.getElementById('btn-stats'),
    btnSettings: document.getElementById('btn-settings'),
    btnQuit: document.getElementById('btn-quit'),
    btnQuitDuo: document.getElementById('btn-quit-duo'),
    btnReplay: document.getElementById('btn-replay'),
    btnHome: document.getElementById('btn-home'),
    btnShare: document.getElementById('btn-share'),
    modeBtns: document.querySelectorAll('.mode-btn'),
    
    // Modals
    modalWrapper: document.getElementById('modal-wrapper'),
    modalStats: document.getElementById('modal-stats'),
    modalSettings: document.getElementById('modal-settings'),
    closeBtns: document.querySelectorAll('[data-close]'),
    themeBtns: document.querySelectorAll('.theme-btn'),
    toggleSound: document.getElementById('toggle-sound'),
    
    // Stats Screen
    statBest: document.getElementById('stat-best'),
    statAvg: document.getElementById('stat-avg'),
    statPlayed: document.getElementById('stat-played'),
    achievementsList: document.getElementById('achievements-list'),
    displayBestScore: document.getElementById('display-best-score'),
    
    // Single Player Game
    gameMessage: document.getElementById('game-message'),
    gameSubmessage: document.getElementById('game-submessage'),
    gameIcon: document.getElementById('game-icon'),
    hintText: document.getElementById('hint-text'),
    
    // Duo Mode
    p1Zone: document.getElementById('p1-zone'),
    p2Zone: document.getElementById('p2-zone'),
    p1Msg: document.getElementById('p1-message'),
    p2Msg: document.getElementById('p2-message'),
    p1Winner: document.getElementById('p1-winner'),
    p2Winner: document.getElementById('p2-winner'),
    
    // Result
    resultTitle: document.getElementById('result-title'),
    resultModeTag: document.getElementById('result-mode-tag'),
    reactionTime: document.getElementById('reaction-time'),
    resultFeedback: document.getElementById('result-feedback'),
    unit: document.querySelector('.unit')
};

const ACHIEVEMENTS = [
    { id: 'first_blood', name: 'First Try', desc: 'Play your first game', check: s => s.gamesPlayed >= 1 },
    { id: 'getting_started', name: 'Warming Up', desc: 'Play 10 games', check: s => s.gamesPlayed >= 10 },
    { id: 'sub_300', name: 'Lightning Reflexes', desc: 'React under 300ms', check: s => s.bestTime > 0 && s.bestTime < 300 },
    { id: 'sub_200', name: 'Super Human', desc: 'React under 200ms', check: s => s.bestTime > 0 && s.bestTime < 200 }
];

// --- STORAGE MANAGER ---
const StorageManager = {
    data: {
        bestTime: Infinity,
        avgTime: 0,
        gamesPlayed: 0,
        unlockedAchievements: [],
        theme: 'dark',
        sound: true
    },
    
    init() {
        const stored = localStorage.getItem('reflexPulseProData');
        if (stored) {
            this.data = { ...this.data, ...JSON.parse(stored) };
            if (!Array.isArray(this.data.unlockedAchievements)) {
                this.data.unlockedAchievements = [];
            }
        }
        this.save();
    },
    
    save() {
        localStorage.setItem('reflexPulseProData', JSON.stringify(this.data));
    },
    
    recordScore(score) {
        if (score < this.data.bestTime || this.data.bestTime === Infinity) {
            this.data.bestTime = score;
        }
        
        const totalTime = (this.data.avgTime * this.data.gamesPlayed) + score;
        this.data.gamesPlayed++;
        this.data.avgTime = Math.round(totalTime / this.data.gamesPlayed);
        
        this.checkAchievements();
        this.save();
        UIManager.updateStatsUI();
    },
    
    checkAchievements() {
        let newUnlock = false;
        ACHIEVEMENTS.forEach(ach => {
            if (!this.data.unlockedAchievements.includes(ach.id) && ach.check(this.data)) {
                this.data.unlockedAchievements.push(ach.id);
                newUnlock = true;
            }
        });
        if (newUnlock) this.save();
    }
};

// --- AUDIO / HAPTIC MANAGER ---
let audioCtx;
const AudioManager = {
    init() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            // Pre-warm audio to fix iOS 300ms latency on first note
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            gain.gain.value = 0;
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(0); osc.stop(0.01);
        }
    },
    
    play(type) {
        if (!StorageManager.data.sound) return;
        if (!audioCtx) this.init();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        const now = audioCtx.currentTime;
        
        if (type === 'click') {
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(300, now + 0.1);
            gain.gain.setValueAtTime(0.5, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now); osc.stop(now + 0.1);
        } else if (type === 'success') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, now); // C5
            osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
            osc.frequency.setValueAtTime(783.99, now + 0.2); // G5
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.4);
            osc.start(now); osc.stop(now + 0.4);
        } else if (type === 'error') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(50, now + 0.3);
            gain.gain.setValueAtTime(0.4, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
        } else if (type === 'fakeout') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, now);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.1);
            osc.start(now); osc.stop(now + 0.1);
        }
    },
    
    vibrate(type) {
        if (!navigator.vibrate) return;
        try {
            if (type === 'error') navigator.vibrate([50, 50, 50]);
            if (type === 'success') navigator.vibrate(50);
        } catch (e) {} // silently fail if not supported
    }
};

// --- UI / ANIMATION MANAGER ---
const UIManager = {
    currentScreen: Els.preloader,
    
    switchScreen(targetScreen, onComplete) {
        if (this.currentScreen === targetScreen) return;
        
        const tl = gsap.timeline({ onComplete });
        
        if (this.currentScreen) {
            tl.to(this.currentScreen, {
                opacity: 0,
                y: 20,
                scale: 0.96,
                duration: 0.4,
                ease: "power3.inOut",
                onComplete: () => { this.currentScreen.style.display = 'none'; }
            });
        }
        
        tl.call(() => {
            targetScreen.style.display = 'flex';
        });
        
        tl.fromTo(targetScreen, 
            { opacity: 0, y: -20, scale: 1.04 },
            { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: "expo.out" },
            "-=0.2" // Overlap the animations for fluidity
        );
        
        this.currentScreen = targetScreen;
    },
    
    openModal(modalId) {
        Els.modalWrapper.style.display = 'flex';
        Els.modalStats.style.display = 'none';
        Els.modalSettings.style.display = 'none';
        
        const targetModal = document.getElementById(modalId);
        targetModal.style.display = 'block';
        
        gsap.fromTo(Els.modalWrapper, { opacity: 0, backdropFilter: "blur(0px)" }, { opacity: 1, backdropFilter: "blur(5px)", duration: 0.3 });
        gsap.fromTo(targetModal, 
            { y: 80, scale: 0.9, opacity: 0 }, 
            { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "expo.out" }
        );
    },
    
    closeModal() {
        gsap.to(Els.modalWrapper, {
            opacity: 0, 
            duration: 0.2,
            onComplete: () => { Els.modalWrapper.style.display = 'none'; }
        });
    },

    updateStatsUI() {
        const d = StorageManager.data;
        Els.displayBestScore.textContent = d.bestTime === Infinity ? '-- ms' : `${d.bestTime} ms`;
        Els.statBest.textContent = d.bestTime === Infinity ? '-- ms' : `${d.bestTime} ms`;
        Els.statAvg.textContent = d.gamesPlayed > 0 ? `${d.avgTime} ms` : '-- ms';
        Els.statPlayed.textContent = d.gamesPlayed;
        
        Els.achievementsList.innerHTML = '';
        ACHIEVEMENTS.forEach(ach => {
            const li = document.createElement('li');
            const unlocked = d.unlockedAchievements.includes(ach.id);
            if (unlocked) li.classList.add('unlocked');
            li.innerHTML = `<span>${unlocked ? '✅' : '🔒'}</span> <div><strong>${ach.name}</strong><br><small>${ach.desc}</small></div>`;
            Els.achievementsList.appendChild(li);
        });
    },
    
    applyTheme(theme) {
        document.body.className = `theme-${theme}`;
        StorageManager.data.theme = theme;
        StorageManager.save();
        
        Els.themeBtns.forEach(btn => {
            if(btn.dataset.theme === theme) btn.classList.add('active');
            else btn.classList.remove('active');
        });
    },

    bindInteractions() {
        // High-end bouncy physical buttons
        const interactables = document.querySelectorAll('button, .tap-zone');
        interactables.forEach(btn => {
            btn.addEventListener('mousedown', () => gsap.to(btn, { scale: 0.92, duration: 0.4, ease: 'expo.out' }));
            btn.addEventListener('mouseup', () => gsap.to(btn, { scale: 1, duration: 0.8, ease: 'elastic.out(1.2, 0.4)' }));
            btn.addEventListener('mouseleave', () => gsap.to(btn, { scale: 1, duration: 0.4, ease: 'power2.out' }));
            
            btn.addEventListener('touchstart', () => gsap.to(btn, { scale: 0.92, duration: 0.4, ease: 'expo.out' }), {passive: true});
            btn.addEventListener('touchend', () => gsap.to(btn, { scale: 1, duration: 0.8, ease: 'elastic.out(1.2, 0.4)' }), {passive: true});
        });
    }
};

// --- GAME ENGINE ---
const GameState = { IDLE: 'idle', WAITING: 'waiting', READY: 'ready', FINISHED: 'finished', FAKEOUT: 'fakeout' };

const Engine = {
    mode: 'classic',
    state: GameState.IDLE,
    timeoutId: null,
    fakeoutId: null,
    startTime: 0,
    
    start(modeName) {
        this.mode = modeName;
        AudioManager.init();
        AudioManager.play('click');
        
        if (modeName === '2player') {
            UIManager.switchScreen(Els.duoScreen);
            this.resetDuo();
            this.startDuoSequence();
        } else {
            UIManager.switchScreen(Els.game);
            this.prepareSinglePlayer();
            this.startSequence();
        }
    },
    
    quit() {
        clearTimeout(this.timeoutId);
        clearTimeout(this.fakeoutId);
        AudioManager.play('click');
        UIManager.switchScreen(Els.landing);
    },
    
    // --- SINGLE PLAYER LOGIC ---
    prepareSinglePlayer() {
        Els.game.className = 'screen tap-zone bg-waiting';
        Els.gameIcon.style.display = 'block';
        Els.gameIcon.textContent = '⏳';
        Els.gameMessage.textContent = 'Wait for Green...';
        Els.gameSubmessage.style.display = 'block';
        Els.gameSubmessage.textContent = this.mode === 'zen' ? "No penalties in Zen Mode" : "Tap too early = penalty!";
        
        Els.hintText.style.opacity = this.mode === 'hardcore' ? '1' : '0';
    },
    
    startSequence() {
        this.state = GameState.WAITING;
        
        let minDelay = 2000;
        let maxDelay = 3000; // max total 5000
        
        if (this.mode === 'hardcore') {
            minDelay = 1000; maxDelay = 2000; // max total 3000
            // 40% chance of a fakeout
            if (Math.random() < 0.4) {
                const fakeTime = Math.random() * 1000 + 500;
                this.fakeoutId = setTimeout(() => this.triggerFakeout(), fakeTime);
            }
        }
        
        const delay = Math.floor(Math.random() * maxDelay) + minDelay;
        this.timeoutId = setTimeout(() => this.triggerReady(), delay);
    },
    
    triggerFakeout() {
        if (this.state !== GameState.WAITING) return;
        this.state = GameState.FAKEOUT;
        Els.game.className = 'screen tap-zone bg-warning';
        Els.gameMessage.textContent = 'WAIT!';
        AudioManager.play('fakeout');
        
        setTimeout(() => {
            if (this.state === GameState.FAKEOUT) {
                this.state = GameState.WAITING;
                Els.game.className = 'screen tap-zone bg-waiting';
                Els.gameMessage.textContent = 'Wait for Green...';
                // Add a subtle reset jiggle
                gsap.fromTo(Els.gameMessage, { x: -5 }, { x: 0, duration: 0.3, ease: "elastic.out(1, 0.3)" });
            }
        }, 500);
    },
    
    triggerReady() {
        if (this.state !== GameState.WAITING && this.state !== GameState.FAKEOUT) return;
        this.state = GameState.READY;
        Els.game.className = 'screen tap-zone bg-ready';
        Els.gameMessage.textContent = 'TAP NOW!';
        Els.gameIcon.style.display = 'none';
        Els.gameSubmessage.style.display = 'none';
        Els.hintText.style.opacity = '0';
        
        this.startTime = performance.now();
        // Dynamic explosion feel on ready
        gsap.fromTo(Els.gameMessage, 
            { scale: 0.5, opacity: 0, y: 50 }, 
            { scale: 1, opacity: 1, y: 0, duration: 0.6, ease: "elastic.out(1.2, 0.5)" }
        );
    },
    
    handleSingleTap() {
        if (this.state === GameState.IDLE || this.state === GameState.FINISHED) return;
        
        if (this.state === GameState.WAITING || this.state === GameState.FAKEOUT) {
            if (this.mode === 'zen') {
                AudioManager.play('error'); return;
            }
            
            clearTimeout(this.timeoutId);
            clearTimeout(this.fakeoutId);
            this.state = GameState.FINISHED;
            Els.game.className = 'screen tap-zone bg-error';
            AudioManager.play('error');
            AudioManager.vibrate('error');
            this.showResult('Too Soon!', null, 'You tapped before green.');
            
        } else if (this.state === GameState.READY) {
            const time = Math.round(performance.now() - this.startTime);
            this.state = GameState.FINISHED;
            AudioManager.play('success');
            AudioManager.vibrate('success');
            
            let feedback = "Nice reflex!";
            if (time < 200) feedback = "Insane Reflexes 🔥";
            else if (time < 250) feedback = "Lightning Fast ⚡";
            else if (time < 350) feedback = "Great Timing 👍";
            else if (time > 500) feedback = "A bit slow 🐢";
            
            if (this.mode !== 'zen') {
                StorageManager.recordScore(time);
            }
            
            Els.game.className = 'screen tap-zone bg-ready';
            setTimeout(() => this.showResult('Result', time, feedback), 400);
        }
    },
    
    showResult(title, time, feedback) {
        Els.resultTitle.textContent = title;
        Els.resultModeTag.textContent = this.mode.toUpperCase() + (this.mode === '2player' ? '' : ' MODE');
        
        if (time !== null) {
            Els.reactionTime.textContent = time;
            Els.reactionTime.style.display = 'inline';
            Els.unit.style.display = 'inline';
        } else {
            Els.reactionTime.style.display = 'none';
            Els.unit.style.display = 'none';
        }
        
        Els.resultFeedback.textContent = feedback;
        
        UIManager.switchScreen(Els.result, () => {
             // Premium cascade stagger for results
             gsap.fromTo("#result-screen .result-card > *", 
                { y: 30, opacity: 0, scale: 0.95 },
                { y: 0, opacity: 1, scale: 1, stagger: 0.08, duration: 0.7, ease: "expo.out" }
             );
        });
    },
    
    // --- 2-PLAYER LOGIC ---
    resetDuo() {
        Els.p1Zone.className = 'split-zone bottom-zone tap-zone bg-waiting';
        Els.p2Zone.className = 'split-zone top-zone tap-zone bg-waiting';
        Els.p1Msg.textContent = 'Wait...'; Els.p2Msg.textContent = 'Wait...';
        Els.p1Winner.style.display = 'none'; Els.p2Winner.style.display = 'none';
        
        this.state = GameState.WAITING;
    },
    
    startDuoSequence() {
        const delay = Math.floor(Math.random() * 3000) + 2000;
        this.timeoutId = setTimeout(() => {
            this.state = GameState.READY;
            Els.p1Zone.classList.replace('bg-waiting', 'bg-ready');
            Els.p2Zone.classList.replace('bg-waiting', 'bg-ready');
            Els.p1Msg.textContent = 'TAP!';
            Els.p2Msg.textContent = 'TAP!';
        }, delay);
    },
    
    handleDuoTap(player) {
        if (this.state === GameState.IDLE || this.state === GameState.FINISHED) return;
        
        if (this.state === GameState.WAITING) {
            clearTimeout(this.timeoutId);
            this.state = GameState.FINISHED;
            AudioManager.play('error');
            AudioManager.vibrate('error');
            
            if (player === 1) {
                Els.p1Zone.classList.replace('bg-waiting', 'bg-error');
                Els.p1Msg.textContent = 'TOO SOON';
                Els.p2Zone.classList.replace('bg-waiting', 'bg-ready');
                Els.p2Winner.style.display = 'block';
            } else {
                Els.p2Zone.classList.replace('bg-waiting', 'bg-error');
                Els.p2Msg.textContent = 'TOO SOON';
                Els.p1Zone.classList.replace('bg-waiting', 'bg-ready');
                Els.p1Winner.style.display = 'block';
            }
            
            setTimeout(() => this.showResult(`Player ${player===1?2:1} Wins!`, null, `Player ${player} tapped too early.`), 1500);
            
        } else if (this.state === GameState.READY) {
            this.state = GameState.FINISHED;
            AudioManager.play('success');
            AudioManager.vibrate('success');
            
            if (player === 1) {
                Els.p1Winner.style.display = 'block';
                Els.p2Zone.classList.replace('bg-ready', 'bg-error');
                Els.p2Msg.textContent = 'TOO SLOW';
            } else {
                Els.p2Winner.style.display = 'block';
                Els.p1Zone.classList.replace('bg-ready', 'bg-error');
                Els.p1Msg.textContent = 'TOO SLOW';
            }
            
            setTimeout(() => this.showResult(`Player ${player} Wins!`, null, 'Fastest reflex wins.'), 1500);
        }
    }
};

// --- INIT & EVENTS ---
document.addEventListener('DOMContentLoaded', () => {
    StorageManager.init();
    UIManager.updateStatsUI();
    UIManager.applyTheme(StorageManager.data.theme);
    Els.toggleSound.checked = StorageManager.data.sound;
    UIManager.bindInteractions();
    
    gsap.to(Els.preloader, {
        opacity: 0,
        delay: 1.0,
        duration: 0.5,
        onComplete: () => {
            Els.preloader.style.display = 'none';
            UIManager.currentScreen = null;
            UIManager.switchScreen(Els.landing, () => {
                gsap.from(".logo-container, .stats-card, .modes-grid > button", {
                    y: 40, opacity: 0, scale: 0.95, stagger: 0.08, duration: 0.8, ease: "expo.out"
                });
            });
        }
    });
});

Els.btnStats.addEventListener('click', () => { AudioManager.play('click'); UIManager.openModal('modal-stats'); });
Els.btnSettings.addEventListener('click', () => { AudioManager.play('click'); UIManager.openModal('modal-settings'); });
Els.closeBtns.forEach(btn => btn.addEventListener('click', () => { AudioManager.play('click'); UIManager.closeModal(); }));

Els.themeBtns.forEach(btn => btn.addEventListener('click', (e) => {
    AudioManager.play('click');
    UIManager.applyTheme(e.target.dataset.theme);
}));
Els.toggleSound.addEventListener('change', (e) => {
    StorageManager.data.sound = e.target.checked;
    StorageManager.save();
});

Els.modeBtns.forEach(btn => btn.addEventListener('click', (e) => {
    const mode = e.currentTarget.dataset.mode;
    Engine.start(mode);
}));

Els.btnQuit.addEventListener('click', (e) => { e.stopPropagation(); Engine.quit(); });
Els.btnQuitDuo.addEventListener('click', (e) => { e.stopPropagation(); Engine.quit(); });
Els.btnReplay.addEventListener('click', () => Engine.start(Engine.mode));
Els.btnHome.addEventListener('click', () => { AudioManager.play('click'); UIManager.switchScreen(Els.landing); });

Els.btnShare.addEventListener('click', async () => {
    AudioManager.play('click');
    const txt = Engine.mode === '2player' 
        ? `I just played a duo reflex battle on Reflex Pulse Pro!` 
        : `My Reflex Pulse Pro score is ${StorageManager.data.bestTime}ms! Can you beat it?`;
    
    if (navigator.share) {
        try { await navigator.share({ title: 'Reflex Pulse Pro', text: txt }); } 
        catch (err) { alert("Share this: " + txt); }
    } else {
        alert("Share this: " + txt);
    }
});

Els.game.addEventListener('mousedown', (e) => { if (e.button === 0) Engine.handleSingleTap(); });
Els.game.addEventListener('touchstart', (e) => { e.preventDefault(); Engine.handleSingleTap(); }, {passive: false});

Els.p1Zone.addEventListener('mousedown', (e) => { if(e.button === 0) Engine.handleDuoTap(1); });
Els.p1Zone.addEventListener('touchstart', (e) => { e.preventDefault(); Engine.handleDuoTap(1); }, {passive: false});

Els.p2Zone.addEventListener('mousedown', (e) => { if(e.button === 0) Engine.handleDuoTap(2); });
Els.p2Zone.addEventListener('touchstart', (e) => { e.preventDefault(); Engine.handleDuoTap(2); }, {passive: false});
