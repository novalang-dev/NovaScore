var SUPABASE_URL = 'https://svkspxcumzlrrpsitbmp.supabase.co';
var SUPABASE_KEY = 'sb_publishable_qYE2tRGTboTBdwjd0BFhcw_UZUIFuc5';

var swalTheme = { background: '#111827', color: '#f8fafc' };

function getUrlParam(name) {
    var search = window.location.search || '';
    if (search.charAt(0) === '?') search = search.substring(1);
    var parts = search.split('&');
    for (var i = 0; i < parts.length; i++) {
        var pair = parts[i].split('=');
        if (decodeURIComponent(pair[0] || '') === name) {
            return decodeURIComponent((pair[1] || '').replace(/\+/g, ' '));
        }
    }
    return '';
}

var joinedRoomCode = getUrlParam('room').replace(/\s+/g, '').toUpperCase();
var isViewerMode = getUrlParam('view') === '1' && joinedRoomCode.length > 0;

// ==========================================
// WEB AUDIO API - GERÇEKÇİ MAÇ SES EFEKTLERİ
// ==========================================
var soundEnabled = true;
var audioCtx = null;

function getAudioContext() {
    if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
            try { audioCtx = new Ctx(); } catch (e) {}
        }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        try { audioCtx.resume(); } catch (e) {}
    }
    return audioCtx;
}

function toggleSoundEffects() {
    soundEnabled = !soundEnabled;
    var btn = document.getElementById('soundToggleBtn');
    var icon = document.getElementById('soundToggleIcon');
    var text = document.getElementById('soundToggleText');

    if (soundEnabled) {
        btn.classList.remove('muted');
        icon.textContent = '🔊';
        text.textContent = 'Ses Açık';
        playMatchSound('whistle_short');
    } else {
        btn.classList.add('muted');
        icon.textContent = '🔇';
        text.textContent = 'Ses Kapalı';
    }
}

function synthWhistle(ctx, startTime, duration, baseFreq) {
    var freq = baseFreq || 2850;
    var osc1 = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    var gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 1.03, startTime);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(38, startTime);
    lfoGain.gain.setValueAtTime(95, startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.28, startTime + 0.03);
    gain.gain.setValueAtTime(0.26, startTime + duration - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(startTime);
    osc2.start(startTime);
    lfo.start(startTime);

    osc1.stop(startTime + duration + 0.02);
    osc2.stop(startTime + duration + 0.02);
    lfo.stop(startTime + duration + 0.02);
}

function synthGoalCelebration(ctx, now) {
    var hornFreqs = [220, 277.18, 329.63, 440];
    for (var i = 0; i < hornFreqs.length; i++) {
        var freq = hornFreqs[i];
        var osc = ctx.createOscillator();
        var filter = ctx.createBiquadFilter();
        var gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.35);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
        gain.gain.setValueAtTime(0.1, now + 0.95);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 1.5);
    }

    var bufferSize = ctx.sampleRate * 1.6;
    var noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    var output = noiseBuffer.getChannelData(0);
    for (var j = 0; j < bufferSize; j++) {
        output[j] = Math.random() * 2 - 1;
    }

    var whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    var bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(750, now);
    bandpass.Q.setValueAtTime(0.8, now);

    var crowdGain = ctx.createGain();
    crowdGain.gain.setValueAtTime(0.001, now);
    crowdGain.gain.exponentialRampToValueAtTime(0.24, now + 0.25);
    crowdGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);

    whiteNoise.connect(bandpass);
    bandpass.connect(crowdGain);
    crowdGain.connect(ctx.destination);

    whiteNoise.start(now);
    whiteNoise.stop(now + 1.6);
}

function synthInjurySound(ctx, now) {
    synthWhistle(ctx, now, 0.22, 2900);
    synthWhistle(ctx, now + 0.28, 0.22, 2900);

    var sirenOsc = ctx.createOscillator();
    var sirenGain = ctx.createGain();
    sirenOsc.type = 'triangle';
    var sirenStart = now + 0.56;
    sirenOsc.frequency.setValueAtTime(660, sirenStart);
    sirenOsc.frequency.linearRampToValueAtTime(880, sirenStart + 0.25);
    sirenOsc.frequency.linearRampToValueAtTime(660, sirenStart + 0.5);
    sirenOsc.frequency.linearRampToValueAtTime(880, sirenStart + 0.75);

    sirenGain.gain.setValueAtTime(0.001, sirenStart);
    sirenGain.gain.exponentialRampToValueAtTime(0.16, sirenStart + 0.05);
    sirenGain.gain.exponentialRampToValueAtTime(0.001, sirenStart + 0.8);

    sirenOsc.connect(sirenGain);
    sirenGain.connect(ctx.destination);
    sirenOsc.start(sirenStart);
    sirenOsc.stop(sirenStart + 0.82);
}

function synthCardSound(ctx, now, isRedOrSecondYellow) {
    synthWhistle(ctx, now, 0.34, 2850);
    var toneStart = now + 0.4;
    var notes = isRedOrSecondYellow ? [440, 311.13, 220] : [523.25, 392];
    for (var i = 0; i < notes.length; i++) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var t = toneStart + i * 0.16;
        osc.type = isRedOrSecondYellow ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(notes[i], t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.16);
    }
}

function synthChime(ctx, now, freqs) {
    for (var i = 0; i < freqs.length; i++) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var t = now + i * 0.12;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqs[i], t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
    }
}

function playMatchSound(type) {
    if (!soundEnabled) return;
    var ctx = getAudioContext();
    if (!ctx) return;
    var now = ctx.currentTime;

    if (type === 'goal') synthGoalCelebration(ctx, now);
    else if (type === 'foul') synthWhistle(ctx, now, 0.55, 2850);
    else if (type === 'whistle_short') synthWhistle(ctx, now, 0.28, 2900);
    else if (type === 'period_start') synthWhistle(ctx, now, 0.65, 2820);
    else if (type === 'period_end') {
        synthWhistle(ctx, now, 0.24, 2850);
        synthWhistle(ctx, now + 0.32, 0.24, 2850);
        synthWhistle(ctx, now + 0.64, 0.68, 2780);
    } else if (type === 'yellow_card') synthCardSound(ctx, now, false);
    else if (type === 'red_card' || type === 'second_yellow') synthCardSound(ctx, now, true);
    else if (type === 'injury') synthInjurySound(ctx, now);
    else if (type === 'sub') synthChime(ctx, now, [587.33, 440, 659.25]);
    else if (type === 'assist') synthChime(ctx, now, [523.25, 659.25, 783.99]);
    else if (type === 'stoppage') synthChime(ctx, now, [659.25, 880]);
    else if (type === 'var_check') synthChime(ctx, now, [440, 554.37, 659.25, 880]);
    else if (type === 'var_cancel') {
        synthWhistle(ctx, now, 0.42, 2750);
        synthChime(ctx, now + 0.48, [392, 311.13, 246.94]);
    }
}

// ==========================================
// 4. HAKEM LED TABELASI VE VAR OVERLAY
// ==========================================
var boardHideTimeout = null;
var varHideTimeout = null;
var lastSeenVisualEventId = null;
var isInitialCloudLoad = true;

function padTwo(n) {
    var s = String(n);
    return s.length < 2 ? '0' + s : s;
}

function showFourthOfficialBoard(teamName, inNum, inName, outNum, outName) {
    var board = document.getElementById('fourthOfficialBoard');
    document.getElementById('boardTeamName').textContent = (teamName || 'TAKIM').toUpperCase();
    document.getElementById('boardInNumber').textContent = padTwo(inNum);
    document.getElementById('boardInName').textContent = inName || '';
    document.getElementById('boardOutNumber').textContent = padTwo(outNum);
    document.getElementById('boardOutName').textContent = outName || '';

    board.classList.add('active');
    clearTimeout(boardHideTimeout);
    boardHideTimeout = setTimeout(function () {
        board.classList.remove('active');
    }, 8500);
}

function showVarBanner(mode, title, subtitle, timeStr, durationMs) {
    var overlay = document.getElementById('varBroadcastOverlay');
    overlay.classList.remove('decision-goal', 'decision-cancel', 'decision-penalty');

    if (mode === 'goal') overlay.classList.add('decision-goal');
    else if (mode === 'cancel') overlay.classList.add('decision-cancel');
    else if (mode === 'penalty') overlay.classList.add('decision-penalty');

    document.getElementById('varMinuteBadge').textContent = timeStr || getCurrentTimeString();
    document.getElementById('varOverlayTitle').textContent = title;
    document.getElementById('varOverlaySubtitle').textContent = subtitle;

    overlay.classList.add('active');
    clearTimeout(varHideTimeout);
    if (durationMs > 0) {
        varHideTimeout = setTimeout(function () {
            overlay.classList.remove('active');
        }, durationMs);
    }
}

var timerInterval = null;
var viewerTickInterval = null;
var viewerPollInterval = null;
var lastFrameTime = null;
var viewerLastFrameTime = null;

var totalSeconds = 0;
var lastSyncedWholeSecond = 0;
var isRunning = false;
var stoppageMinutes = 0;
var currentPeriod = 1;

var singleHalfMinutes = 45;
var totalMatchMinutes = 90;
var halfTimeMinutes = 15;

var visibilityMode = 'private';
var roomCode = '';
var teamLogos = { A: '', B: '' };
var syncTimeout = null;

var superLigDatabase = {
    "Galatasaray (2026/27)": [
        { number: "1", name: "Uğurcan Çakır" }, { number: "90", name: "Wilfried Singo" },
        { number: "6", name: "Davinson Sánchez" }, { number: "42", name: "Abdülkerim Bardakcı" },
        { number: "4", name: "İsmail Jakobs" }, { number: "34", name: "Lucas Torreira" },
        { number: "20", name: "Gabriel Sara" }, { number: "11", name: "Yunus Akgün" },
        { number: "10", name: "Aleksey Batrakov" }, { number: "53", name: "Barış Alper Yılmaz" },
        { number: "45", name: "Victor Osimhen" }, { number: "19", name: "Günay Güvenç" },
        { number: "3", name: "El Chadaille Bitshiabu" }, { number: "88", name: "Eren Elmalı" },
        { number: "99", name: "Mario Lemina" }, { number: "9", name: "Mauro Icardi" }
    ],
    "Trabzonspor (2026/27)": [
        { number: "24", name: "André Onana" }, { number: "20", name: "Wagner Pina" },
        { number: "15", name: "Stefan Savić" }, { number: "44", name: "Arseniy Batagov" },
        { number: "19", name: "Mustafa Eskihellaç" }, { number: "3", name: "Batista Mendy" },
        { number: "6", name: "Fabinho" }, { number: "7", name: "Ernest Muçi" },
        { number: "10", name: "Muhammed Salah" }, { number: "70", name: "Noah Saviolo" },
        { number: "9", name: "Franculino Djú" }, { number: "25", name: "Onuralp Çevikkan" },
        { number: "4", name: "Samet Akaydin" }, { number: "39", name: "Cenk Özkacar" },
        { number: "27", name: "Chibuike Nwaiwu" }, { number: "55", name: "Sidny Lopes Cabral" },
        { number: "5", name: "Okay Yokuşlu" }, { number: "8", name: "Benjamin Bouchouari" },
        { number: "26", name: "Tim Jabol-Folcarelli" }, { number: "17", name: "Ruslan Malinovski" },
        { number: "11", name: "Ozan Tufan" }, { number: "30", name: "Paul Onuachu" },
        { number: "14", name: "Umut Nayir" }
    ],
    "Amed SFK (2026/27)": [
        { number: "40", name: "Alban Lafont" }, { number: "3", name: "Miraç Acer" },
        { number: "4", name: "David Bates" }, { number: "5", name: "Lumbardh Dellova" },
        { number: "17", name: "Cengiz Umut Meraş" }, { number: "6", name: "Cem Üstündağ" },
        { number: "8", name: "Furkan Soyalp" }, { number: "10", name: "Samuel Ballet" },
        { number: "11", name: "Yira Collins Sor" }, { number: "7", name: "Ermal Krasniqi" },
        { number: "45", name: "Mbaye Diagne" }, { number: "27", name: "Mustafa Burak Bozan" },
        { number: "22", name: "Rayan Raveloson" }
    ],
    "Beşiktaş (2026/27)": [
        { number: "1", name: "Alexander Nübel" }, { number: "62", name: "Michael Murillo" },
        { number: "12", name: "Emmanuel Agbadou" }, { number: "53", name: "Emirhan Topçu" },
        { number: "33", name: "Rıdvan Yılmaz" }, { number: "4", name: "Wilfred Ndidi" },
        { number: "10", name: "Orkun Kökçü" }, { number: "7", name: "Milot Rashica" },
        { number: "18", name: "Václav Černý" }, { number: "19", name: "Leandro Trossard" },
        { number: "28", name: "Dušan Vlahović" }, { number: "80", name: "Doğan Alemdar" },
        { number: "35", name: "Tiago Djaló" }, { number: "50", name: "Ümit Akdağ" },
        { number: "11", name: "Kassoum Ouattara" }, { number: "6", name: "Salih Özcan" },
        { number: "21", name: "Fabio Miretti" }, { number: "15", name: "Junior Olaitan" },
        { number: "8", name: "Kartal Kayra Yılmaz" }, { number: "17", name: "Ernest Poku" },
        { number: "9", name: "Oh Hyeon-gyu" }, { number: "90", name: "Semih Kılıçsoy" }
    ],
    "Fenerbahçe (2026/27)": [
        { number: "40", name: "Mert Günok" }, { number: "18", name: "Mert Müldür" },
        { number: "37", name: "Milan Škriniar" }, { number: "15", name: "Nathan Aké" },
        { number: "3", name: "Archie Brown" }, { number: "5", name: "İsmail Yüksek" },
        { number: "6", name: "Mattéo Guendouzi" }, { number: "11", name: "Mason Greenwood" },
        { number: "10", name: "Marco Asensio" }, { number: "7", name: "Kerem Aktürkoğlu" },
        { number: "9", name: "Romelu Lukaku" }, { number: "13", name: "Tarık Çetin" },
        { number: "4", name: "Çağlar Söyüncü" }, { number: "14", name: "Yiğit Efe Demir" },
        { number: "8", name: "Mert Hakan Yandaş" }, { number: "17", name: "İrfan Can Kahveci" }
    ],
    "Göztepe (2026/27)": [
        { number: "1", name: "Mateusz Lis" }, { number: "30", name: "Nazım Sangaré" },
        { number: "4", name: "Taha Altıkardeş" }, { number: "26", name: "Malcom Bokele" },
        { number: "75", name: "Amin Cherni" }, { number: "6", name: "Anthony Dennis" },
        { number: "8", name: "Ahmed Ildız" }, { number: "10", name: "David Tijanić" },
        { number: "7", name: "Matsuki Kuryu" }, { number: "11", name: "Juan" },
        { number: "9", name: "Rômulo" }, { number: "25", name: "Luka Gugeshashvili" },
        { number: "19", name: "Noah Sonko Sundberg" }
    ],
    "Çorum FK (2026/27)": [
        { number: "1", name: "Hasan Hüseyin Akınay" }, { number: "22", name: "Kerem Kalafat" },
        { number: "4", name: "Zargo Touré" }, { number: "19", name: "Landry Dimata" },
        { number: "5", name: "Erkan Kaş" }, { number: "6", name: "Atakan Akkaynak" },
        { number: "8", name: "Ferhat Yazgan" }, { number: "10", name: "Fredy" },
        { number: "17", name: "Cengiz Ünder" }, { number: "7", name: "Geraldo" },
        { number: "9", name: "Thomas Verheydt" }, { number: "34", name: "Mahmut Eren Güler" },
        { number: "20", name: "Suat Kaya" }
    ],
    "Kasımpaşa (2026/27)": [
        { number: "1", name: "Andreas Gianniotis" }, { number: "22", name: "Cláudio Winck" },
        { number: "4", name: "Kenneth Omeruo" }, { number: "5", name: "Yasin Özcan" },
        { number: "12", name: "Murtaza bin Yunus" }, { number: "6", name: "Gökhan Gül" },
        { number: "14", name: "Aytaç Kara" }, { number: "8", name: "Haris Hajradinović" },
        { number: "7", name: "Mamadou Fall" }, { number: "11", name: "Mortadha Ben Ouanes" },
        { number: "9", name: "Nuno Da Costa" }, { number: "25", name: "Ali Emre Yanar" }
    ],
    "İstanbul Başakşehir (2026/27)": [
        { number: "16", name: "Muhammed Şengezer" }, { number: "42", name: "Ömer Ali Şahiner" },
        { number: "5", name: "Léo Duarte" }, { number: "27", name: "Ousseynou Ba" },
        { number: "3", name: "Lucas Lima" }, { number: "6", name: "Onur Ergün" },
        { number: "8", name: "Olivier Kemen" }, { number: "10", name: "Berkay Özcan" },
        { number: "7", name: "Serdar Gürler" }, { number: "23", name: "Deniz Türüç" },
        { number: "9", name: "Krzysztof Piątek" }, { number: "1", name: "Volkan Babacan" }
    ],
    "Kocaelispor (2026/27)": [
        { number: "1", name: "Gökhan Değirmenci" }, { number: "32", name: "Mehmet Yılmaz" },
        { number: "5", name: "Aaron Appindangoyé" }, { number: "4", name: "Tarkan Serbest" },
        { number: "14", name: "Muharrem Cinan" }, { number: "6", name: "Josip Vuković" },
        { number: "8", name: "Yusuf Cihat Çelik" }, { number: "10", name: "Pedrinho" },
        { number: "7", name: "Oğulcan Çağlayan" }, { number: "11", name: "Ryan Mendes" },
        { number: "9", name: "Bruno Petković" }, { number: "99", name: "Markao" }
    ],
    "Çaykur Rizespor (2026/27)": [
        { number: "1", name: "Tarık Çetin" }, { number: "37", name: "Muhammet Taha Şahin" },
        { number: "4", name: "Attila Mocsi" }, { number: "27", name: "Khusniddin Alikulov" },
        { number: "5", name: "Casper Højer" }, { number: "8", name: "Taylan Antalyalı" },
        { number: "6", name: "İbrahim Olawoyin" }, { number: "10", name: "Dal Varešanović" },
        { number: "7", name: "Benhur Keser" }, { number: "11", name: "Gustavo Sauer" },
        { number: "9", name: "Ali Sowe" }, { number: "23", name: "Gökhan Akkan" }
    ],
    "Erzurumspor FK (2026/27)": [
        { number: "1", name: "Göktuğ Bakırbaş" }, { number: "4", name: "Orhan Ovacıklı" },
        { number: "53", name: "Mustafa Yumlu" }, { number: "11", name: "Toni Borevković" },
        { number: "23", name: "Cengizhan Bayrak" }, { number: "6", name: "Giovanni Crociata" },
        { number: "8", name: "Sefa Akgün" }, { number: "10", name: "Mikhail Rosheuvel" },
        { number: "7", name: "Streli Mamba" }, { number: "17", name: "Furkan Özhan" },
        { number: "9", name: "Eren Tozlu" }, { number: "20", name: "Tonio Teklić" }
    ],
    "Gençlerbirliği (2026/27)": [
        { number: "1", name: "İrfan Can Eğribayat" }, { number: "2", name: "Fıratcan Üzüm" },
        { number: "4", name: "Žarko Tomašević" }, { number: "5", name: "Alperen Babacan" },
        { number: "3", name: "Yasin Güreler" }, { number: "8", name: "Peter Etebo" },
        { number: "6", name: "Mikail Okyar" }, { number: "10", name: "Aksel Aktaş" },
        { number: "7", name: "Amilton" }, { number: "11", name: "Metehan Mimaroğlu" },
        { number: "9", name: "Mustafa Çeçenoğlu" }, { number: "25", name: "Erhan Erentürk" }
    ],
    "Alanyaspor (2026/27)": [
        { number: "1", name: "Ertuğrul Taşkıran" }, { number: "94", name: "Florent Hadergjonaj" },
        { number: "4", name: "Fidan Aliti" }, { number: "3", name: "Nuno Lima" },
        { number: "88", name: "Yusuf Özdemir" }, { number: "6", name: "Richard Candido Coelho" },
        { number: "8", name: "Efecan Karaca" }, { number: "10", name: "Nicolas Janvier" },
        { number: "17", name: "Emre Demir" }, { number: "11", name: "Hwang Ui-jo" },
        { number: "9", name: "Sergio Córdova" }, { number: "99", name: "Yusuf Karagöz" }
    ],
    "Konyaspor (2026/27)": [
        { number: "1", name: "Jakub Słowik" }, { number: "22", name: "Uğurcan Yazğılı" },
        { number: "4", name: "Adil Demirbağ" }, { number: "15", name: "Josip Ćalušić" },
        { number: "12", name: "Guilherme Haubert" }, { number: "6", name: "Marko Jevtović" },
        { number: "16", name: "Oğulcan Ülgün" }, { number: "10", name: "Pedrinho" },
        { number: "7", name: "Louka Prip" }, { number: "11", name: "Yusuf Erdoğan" },
        { number: "8", name: "Blaž Kramer" }, { number: "9", name: "Umut Nayir" }
    ],
    "Samsunspor (2026/27)": [
        { number: "1", name: "Okan Kocuk" }, { number: "18", name: "Zeki Yavru" },
        { number: "37", name: "Ľubomír Šatka" }, { number: "4", name: "Rick van Drongelen" },
        { number: "28", name: "Soner Gönül" }, { number: "6", name: "Youssef Aït Bennasser" },
        { number: "10", name: "Olivier Ntcham" }, { number: "21", name: "Carlo Holse" },
        { number: "11", name: "Emre Kılınç" }, { number: "7", name: "Arbnor Muja" },
        { number: "9", name: "Marius Mouandilmadji" }, { number: "64", name: "Halil Yeral" }
    ],
    "Gaziantep FK (2026/27)": [
        { number: "1", name: "Burak Bozan" }, { number: "17", name: "Ömürcan Artan" },
        { number: "4", name: "Arda Kızıldağ" }, { number: "27", name: "Ertuğrul Ersoy" },
        { number: "3", name: "Emre Taşdemir" }, { number: "8", name: "Badou Ndiaye" },
        { number: "44", name: "Alexandru Maxim" }, { number: "6", name: "Deian Sorescu" },
        { number: "11", name: "Christopher Lungoyi" }, { number: "7", name: "Kenan Kodro" },
        { number: "9", name: "Denis Drăguș" }, { number: "10", name: "Kacper Kozłowski" }
    ],
    "Eyüpspor (2026/27)": [
        { number: "1", name: "Berke Özer" }, { number: "2", name: "Lucas Calegari" },
        { number: "4", name: "Luccas Claro" }, { number: "5", name: "Robin Yalçın" },
        { number: "88", name: "Caner Erkin" }, { number: "6", name: "Melis Mehmet" },
        { number: "8", name: "Emre Akbaba" }, { number: "10", name: "Samu Sáiz" },
        { number: "7", name: "Halil Akbunar" }, { number: "11", name: "Ahmed Kutucu" },
        { number: "9", name: "Mame Thiam" }, { number: "99", name: "Gianni Bruno" }
    ]
};

var players = { A: [], B: [] };
var matchEvents = [];

function getTimeSpeedMultiplier() {
    if (currentPeriod === 1 && singleHalfMinutes > 0) return 45 / singleHalfMinutes;
    if (currentPeriod === 2 && totalMatchMinutes > singleHalfMinutes) {
        return 45 / (totalMatchMinutes - singleHalfMinutes);
    }
    if (totalMatchMinutes > 0) return 90 / totalMatchMinutes;
    return 1;
}

function getTeamName(team) {
    var el = document.getElementById('name' + team);
    return el.textContent.replace('✏️', '').trim();
}

function setTeamName(team, name) {
    document.getElementById('name' + team).textContent = name + ' ✏️';
}

function updateTeamLogosDisplay() {
    var teams = ['A', 'B'];
    for (var i = 0; i < teams.length; i++) {
        var team = teams[i];
        var identity = document.getElementById('identity' + team);
        var img = document.getElementById('logoImg' + team);
        var src = teamLogos[team];

        if (src) {
            img.src = src;
            img.alt = getTeamName(team);
            identity.classList.add('has-logo');
        } else {
            img.removeAttribute('src');
            identity.classList.remove('has-logo');
        }
    }
}

function changeTeamLogo(team) {
    if (isViewerMode) return;
    var teamLabel = getTeamName(team);

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: teamLabel + ' Arması',
        showCancelButton: true,
        showDenyButton: Boolean(teamLogos[team]),
        confirmButtonText: 'Armayı Kaydet',
        denyButtonText: 'Armayı Kaldır',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#10b981',
        denyButtonColor: '#f43f5e',
        cancelButtonColor: '#334155',
        html:
            '<div class="settings-form">' +
                '<div class="settings-group">' +
                    '<label>Arma Görsel URL</label>' +
                    '<input id="quickLogoUrl" type="text" class="settings-input" placeholder="https://.../arma.png" value="' + (teamLogos[team].indexOf('data:') === 0 ? '' : teamLogos[team]) + '">' +
                '</div>' +
                '<div class="settings-group" style="margin-bottom:0;">' +
                    '<label>veya Cihazdan Görsel Seç</label>' +
                    '<input id="quickLogoFile" type="file" accept="image/*" class="settings-file">' +
                '</div>' +
            '</div>',
        preConfirm: function () {
            var urlVal = document.getElementById('quickLogoUrl').value.trim();
            var fileInput = document.getElementById('quickLogoFile');
            return new Promise(function (resolve) {
                if (fileInput.files && fileInput.files[0]) {
                    var reader = new FileReader();
                    reader.onload = function () { resolve(reader.result); };
                    reader.readAsDataURL(fileInput.files[0]);
                } else {
                    resolve(urlVal);
                }
            });
        }
    }).then(function (res) {
        if (res.isDenied) {
            teamLogos[team] = '';
            updateTeamLogosDisplay();
            syncPublicRoomCloud(true);
        } else if (res.value !== undefined) {
            teamLogos[team] = res.value;
            updateTeamLogosDisplay();
            syncPublicRoomCloud(true);
        }
    });
}

function getPeriodName(p) {
    if (p === 1) return '1. Devre';
    if (p === 2) return '2. Devre';
    if (p === 3) return '1. Uzatma Devresi';
    if (p === 4) return '2. Uzatma Devresi';
    return p + '. Devre';
}

function generateSixDigitCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var code = '';
    for (var i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

function updateDurationSummaryDisplay() {
    var mult = (90 / (totalMatchMinutes || 90)).toFixed(2).replace(/\.00$/, '');
    var speedBadge = totalMatchMinutes === 90 ? '' : ' (' + mult + 'x hız)';
    document.getElementById('matchDurationInfo').textContent =
        'Maç: ' + totalMatchMinutes + ' dk' + speedBadge + ' • Tek Devre: ' + singleHalfMinutes + ' dk • Arası: ' + halfTimeMinutes + ' dk';
}

function updateRoomBadge() {
    var pill = document.getElementById('roomCodePill');
    var codeText = document.getElementById('roomCodeText');
    var activeCode = isViewerMode ? joinedRoomCode : (visibilityMode === 'public' ? roomCode : '');

    if (activeCode) {
        codeText.textContent = 'CANLI ODA: ' + activeCode;
        pill.style.display = 'inline-flex';
    } else {
        pill.style.display = 'none';
    }
}

function getShareUrl(code) {
    var base = window.location.href.split('?')[0];
    return base + '?room=' + encodeURIComponent(code) + '&view=1';
}

function copyShareLink() {
    var activeCode = isViewerMode ? joinedRoomCode : roomCode;
    if (!activeCode) return;
    var link = getShareUrl(activeCode);
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link);
    }
    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'İzleme Linki Kopyalandı!',
        text: link,
        icon: 'success',
        timer: 1600,
        showConfirmButton: false
    });
}

// ==========================================
// SAF SUPABASE REST API (TV BOX UYUMLU)
// ==========================================
function syncPublicRoomCloud(immediate) {
    if (isViewerMode || visibilityMode !== 'public' || !roomCode) return;

    var pushToSupabase = function () {
        var payload = {
            code: roomCode,
            sport_type: 'Futbol',
            target_page: 'football.html',
            team_a: getTeamName('A'),
            team_b: getTeamName('B'),
            logo_a: teamLogos.A || '',
            logo_b: teamLogos.B || '',
            score_a: parseInt(document.getElementById('scoreA').textContent, 10) || 0,
            score_b: parseInt(document.getElementById('scoreB').textContent, 10) || 0,
            total_seconds: Math.floor(totalSeconds),
            is_running: isRunning,
            stoppage_minutes: stoppageMinutes,
            period_name: getPeriodName(currentPeriod),
            single_half_minutes: singleHalfMinutes,
            total_match_minutes: totalMatchMinutes,
            half_time_minutes: halfTimeMinutes,
            events: matchEvents,
            updated_at: new Date().toISOString()
        };

        var xhr = new XMLHttpRequest();
        xhr.open('POST', SUPABASE_URL + '/rest/v1/nova_rooms?on_conflict=code', true);
        xhr.setRequestHeader('apikey', SUPABASE_KEY);
        xhr.setRequestHeader('Authorization', 'Bearer ' + SUPABASE_KEY);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.setRequestHeader('Prefer', 'resolution=merge-duplicates');
        xhr.send(JSON.stringify(payload));
    };

    if (immediate) {
        clearTimeout(syncTimeout);
        pushToSupabase();
    } else {
        clearTimeout(syncTimeout);
        syncTimeout = setTimeout(pushToSupabase, 400);
    }
}

function deletePublicRoomCloud(codeToDelete) {
    if (!codeToDelete) return;
    var xhr = new XMLHttpRequest();
    xhr.open('DELETE', SUPABASE_URL + '/rest/v1/nova_rooms?code=eq.' + encodeURIComponent(codeToDelete), true);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('Authorization', 'Bearer ' + SUPABASE_KEY);
    xhr.send();
}

function handleViewerVisualTriggers(eventsList) {
    if (!eventsList || !eventsList.length) {
        isInitialCloudLoad = false;
        return;
    }

    var latest = eventsList[0];
    if (!latest || !latest.visualId) {
        isInitialCloudLoad = false;
        return;
    }

    if (isInitialCloudLoad) {
        lastSeenVisualEventId = latest.visualId;
        isInitialCloudLoad = false;
        return;
    }

    if (latest.visualId === lastSeenVisualEventId) return;
    lastSeenVisualEventId = latest.visualId;

    if (latest.visualType === 'sub') {
        showFourthOfficialBoard(latest.teamName, latest.inNum, latest.inName, latest.outNum, latest.outName);
        playMatchSound('sub');
    } else if (latest.visualType === 'var_check') {
        showVarBanner('checking', latest.varTitle, latest.varSubtitle, latest.time, 0);
        playMatchSound('var_check');
    } else if (latest.visualType === 'var_decision') {
        showVarBanner(latest.varMode, latest.varTitle, latest.varSubtitle, latest.time, 7500);
        if (latest.varSound) playMatchSound(latest.varSound);
    }
}

function applyCloudRoomData(data) {
    if (!data) return;

    if (data.team_a) setTeamName('A', data.team_a);
    if (data.team_b) setTeamName('B', data.team_b);
    teamLogos.A = data.logo_a || '';
    teamLogos.B = data.logo_b || '';

    document.getElementById('scoreA').textContent = String(data.score_a !== null && data.score_a !== undefined ? data.score_a : 0);
    document.getElementById('scoreB').textContent = String(data.score_b !== null && data.score_b !== undefined ? data.score_b : 0);

    var serverSec = data.total_seconds || 0;
    if (!isRunning || Math.abs(totalSeconds - serverSec) > 3) {
        totalSeconds = serverSec;
    }

    stoppageMinutes = data.stoppage_minutes || 0;
    singleHalfMinutes = data.single_half_minutes || 45;
    totalMatchMinutes = data.total_match_minutes || 90;
    halfTimeMinutes = (data.half_time_minutes !== null && data.half_time_minutes !== undefined) ? data.half_time_minutes : 15;
    matchEvents = Array.isArray(data.events) ? data.events : [];
    isRunning = Boolean(data.is_running);

    if (data.period_name) {
        document.getElementById('periodDisplay').textContent = data.period_name;
    }

    updateTeamLogosDisplay();
    updateDurationSummaryDisplay();
    renderTimerNumbers();
    renderTimeline();

    if (isViewerMode) {
        handleViewerVisualTriggers(matchEvents);
    }

    clearInterval(viewerTickInterval);
    if (isViewerMode && isRunning) {
        viewerLastFrameTime = new Date().getTime();
        viewerTickInterval = setInterval(function () {
            var now = new Date().getTime();
            var deltaSec = (now - viewerLastFrameTime) / 1000;
            viewerLastFrameTime = now;
            var mult = totalMatchMinutes > 0 ? 90 / totalMatchMinutes : 1;
            totalSeconds += deltaSec * mult;
            renderTimerNumbers();
        }, 200);
    }
}

function fetchRoomStateRest(code, callback) {
    var url = SUPABASE_URL + '/rest/v1/nova_rooms?select=*&code=eq.' + encodeURIComponent(code) + '&limit=1';
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('Authorization', 'Bearer ' + SUPABASE_KEY);
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        if (xhr.status >= 200 && xhr.status < 300) {
            try {
                var rows = JSON.parse(xhr.responseText);
                callback(null, rows && rows.length > 0 ? rows[0] : null);
            } catch (e) {
                callback('parse_error', null);
            }
        } else {
            callback('http_' + xhr.status, null);
        }
    };
    xhr.onerror = function () { callback('net_error', null); };
    xhr.send();
}

function initViewerMode(code) {
    fetchRoomStateRest(code, function (err, data) {
        if (err || !data) {
            if (typeof Swal !== 'undefined' && Swal.fire) {
                Swal.fire({
                    background: '#111827',
                    color: '#f8fafc',
                    title: 'Oda Bulunamadı veya Kapatıldı',
                    text: '"' + code + '" kodlu canlı yayın aktif değil.',
                    icon: 'error',
                    confirmButtonText: 'Ana Sayfaya Dön',
                    confirmButtonColor: '#38bdf8'
                }).then(function () {
                    window.location.href = 'skorbord.html';
                });
            } else {
                alert('Oda bulunamadı: ' + code);
                window.location.href = 'skorbord.html';
            }
            return;
        }

        applyCloudRoomData(data);

        // TV Box ve tüm cihazlar için 1.5 saniyede bir kesintisiz canlı senkronizasyon
        viewerPollInterval = setInterval(function () {
            fetchRoomStateRest(code, function (pollErr, freshData) {
                if (pollErr) return;
                if (!freshData) {
                    clearInterval(viewerPollInterval);
                    clearInterval(viewerTickInterval);
                    alert('Canlı yayın sona erdi.');
                    window.location.href = 'skorbord.html';
                    return;
                }
                applyCloudRoomData(freshData);
            });
        }, 1500);
    });
}

function renderTimerNumbers() {
    var wholeSec = Math.floor(totalSeconds);
    var minutes = Math.floor(wholeSec / 60);
    var seconds = wholeSec % 60;
    document.getElementById('timerDisplay').textContent = padTwo(minutes) + ':' + padTwo(seconds);
    document.getElementById('stoppageDisplay').textContent = stoppageMinutes > 0 ? ' (+' + stoppageMinutes + ')' : '';
}

function updateTimerDisplay() {
    renderTimerNumbers();

    if (!isViewerMode) {
        if (currentPeriod === 1 && totalSeconds >= 45 * 60) {
            totalSeconds = 45 * 60;
            renderTimerNumbers();
            pauseTimerAtMilestone(
                '1. Devre Bitti (45:00)',
                'Gerçek ' + singleHalfMinutes + ' dakika tamamlandı (Devre arası: ' + halfTimeMinutes + ' dk).'
            );
        } else if (currentPeriod === 2 && totalSeconds >= 90 * 60) {
            totalSeconds = 90 * 60;
            renderTimerNumbers();
            pauseTimerAtMilestone(
                '90 Dakika Tamamlandı! (90:00)',
                'Gerçek ' + totalMatchMinutes + ' dakikalık maç süresi doldu.'
            );
        }

        var wholeSec = Math.floor(totalSeconds);
        if (wholeSec - lastSyncedWholeSecond >= 4) {
            lastSyncedWholeSecond = wholeSec;
            syncPublicRoomCloud(false);
        }
    }
}

function pauseTimerAtMilestone(title, text) {
    clearInterval(timerInterval);
    isRunning = false;
    document.getElementById('startBtn').textContent = '▶️ Başlat';
    playMatchSound('period_end');
    syncPublicRoomCloud(true);

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: title,
        text: text,
        icon: 'info',
        confirmButtonColor: '#38bdf8'
    });
}

function openSettingsModal() {
    if (isViewerMode) return;
    var previousRoomCode = roomCode;
    var teamAName = getTeamName('A');
    var teamBName = getTeamName('B');

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'Skorbord Ayarları',
        width: 540,
        showCancelButton: true,
        confirmButtonText: 'Kaydet',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#334155',
        html:
            '<div class="settings-form">' +
                '<div class="settings-grid-3">' +
                    '<div class="settings-group"><label>Tek Devre (dk)</label><input id="swalSingleHalf" type="number" min="1" max="120" class="settings-input" value="' + singleHalfMinutes + '"></div>' +
                    '<div class="settings-group"><label>Maç Süresi (dk)</label><input id="swalTotalMatch" type="number" min="1" max="240" class="settings-input" value="' + totalMatchMinutes + '"></div>' +
                    '<div class="settings-group"><label>Devre Arası (dk)</label><input id="swalHalfTime" type="number" min="0" max="60" class="settings-input" value="' + halfTimeMinutes + '"></div>' +
                '</div>' +
                '<div class="settings-grid-2">' +
                    '<div class="settings-group"><label>' + teamAName + ' Arması</label><input id="swalLogoUrlA" type="text" class="settings-input" placeholder="Arma URL..." value="' + (teamLogos.A.indexOf('data:') === 0 ? '' : teamLogos.A) + '"><input id="swalLogoFileA" type="file" accept="image/*" class="settings-file"></div>' +
                    '<div class="settings-group"><label>' + teamBName + ' Arması</label><input id="swalLogoUrlB" type="text" class="settings-input" placeholder="Arma URL..." value="' + (teamLogos.B.indexOf('data:') === 0 ? '' : teamLogos.B) + '"><input id="swalLogoFileB" type="file" accept="image/*" class="settings-file"></div>' +
                '</div>' +
                '<div class="settings-group">' +
                    '<label>Bulut Erişim Türü</label>' +
                    '<select id="swalVisibility" class="settings-select">' +
                        '<option value="private"' + (visibilityMode === 'private' ? ' selected' : '') + '>Özel (Yalnızca Bu Cihaz)</option>' +
                        '<option value="public"' + (visibilityMode === 'public' ? ' selected' : '') + '>Herkese Açık (Canlı Bulut Odası)</option>' +
                    '</select>' +
                    '<div id="swalCodePreview" class="settings-code-box" style="display:' + (visibilityMode === 'public' ? 'block' : 'none') + ';">KOD: <span id="swalCodeValue">' + (roomCode || 'BEKLENİYOR') + '</span></div>' +
                    '<button type="button" id="swalCopyLinkBtn" class="settings-copy-btn" style="display:' + (visibilityMode === 'public' ? 'inline-flex' : 'none') + ';">🔗 Canlı İzleme Linkini Kopyala</button>' +
                '</div>' +
            '</div>',
        didOpen: function () {
            var singleInput = document.getElementById('swalSingleHalf');
            var totalInput = document.getElementById('swalTotalMatch');
            var visSelect = document.getElementById('swalVisibility');
            var codeBox = document.getElementById('swalCodePreview');
            var codeVal = document.getElementById('swalCodeValue');
            var copyBtn = document.getElementById('swalCopyLinkBtn');

            singleInput.oninput = function () {
                var val = parseInt(singleInput.value, 10);
                if (!isNaN(val) && val > 0) totalInput.value = val * 2;
            };

            visSelect.onchange = function () {
                if (visSelect.value === 'public') {
                    if (!codeVal.textContent || codeVal.textContent === 'BEKLENİYOR') {
                        codeVal.textContent = roomCode || generateSixDigitCode();
                    }
                    codeBox.style.display = 'block';
                    copyBtn.style.display = 'inline-flex';
                } else {
                    codeBox.style.display = 'none';
                    copyBtn.style.display = 'none';
                }
            };

            copyBtn.onclick = function () {
                var c = codeVal.textContent.trim();
                if (c && c !== 'BEKLENİYOR' && navigator.clipboard) {
                    navigator.clipboard.writeText(getShareUrl(c));
                    copyBtn.textContent = '✅ Link Kopyalandı!';
                }
            };
        },
        preConfirm: function () {
            var parsedSingle = parseInt(document.getElementById('swalSingleHalf').value, 10);
            var parsedTotal = parseInt(document.getElementById('swalTotalMatch').value, 10);
            var parsedHalf = parseInt(document.getElementById('swalHalfTime').value, 10);
            var vis = document.getElementById('swalVisibility').value;
            var codeVal = document.getElementById('swalCodeValue').textContent.trim();

            var readLogo = function (urlId, fileId, currentVal) {
                return new Promise(function (resolve) {
                    var urlText = document.getElementById(urlId).value.trim();
                    var fileInput = document.getElementById(fileId);
                    if (fileInput.files && fileInput.files[0]) {
                        var reader = new FileReader();
                        reader.onload = function () { resolve(reader.result); };
                        reader.readAsDataURL(fileInput.files[0]);
                    } else if (urlText) {
                        resolve(urlText);
                    } else {
                        resolve(currentVal);
                    }
                });
            };

            return Promise.all([
                readLogo('swalLogoUrlA', 'swalLogoFileA', teamLogos.A),
                readLogo('swalLogoUrlB', 'swalLogoFileB', teamLogos.B)
            ]).then(function (logos) {
                var safeSingle = isNaN(parsedSingle) || parsedSingle < 1 ? 45 : parsedSingle;
                var safeTotal = isNaN(parsedTotal) || parsedTotal < 1 ? safeSingle * 2 : parsedTotal;
                var safeHalf = isNaN(parsedHalf) || parsedHalf < 0 ? 15 : parsedHalf;

                return {
                    singleHalfMinutes: safeSingle,
                    totalMatchMinutes: safeTotal,
                    halfTimeMinutes: safeHalf,
                    logoA: logos[0],
                    logoB: logos[1],
                    visibilityMode: vis,
                    roomCode: vis === 'public' ? (codeVal && codeVal !== 'BEKLENİYOR' ? codeVal : (roomCode || generateSixDigitCode())) : ''
                };
            });
        }
    }).then(function (res) {
        if (!res.value) return;
        var result = res.value;
        singleHalfMinutes = result.singleHalfMinutes;
        totalMatchMinutes = result.totalMatchMinutes;
        halfTimeMinutes = result.halfTimeMinutes;
        teamLogos.A = result.logoA;
        teamLogos.B = result.logoB;
        visibilityMode = result.visibilityMode;
        roomCode = result.roomCode;

        if (visibilityMode === 'private' && previousRoomCode) {
            deletePublicRoomCloud(previousRoomCode);
        }

        updateDurationSummaryDisplay();
        updateTeamLogosDisplay();
        updateRoomBadge();
        syncPublicRoomCloud(true);

        Swal.fire({
            background: '#111827',
            color: '#f8fafc',
            title: 'Ayarlar Kaydedildi',
            text: visibilityMode === 'public' ? 'Bulut yayını aktif! Oda Kodunuz: ' + roomCode : 'Süre ayarları güncellendi.',
            icon: 'success',
            timer: 1800,
            showConfirmButton: false
        });
    });
}

// ==========================================
// VAR İNCELEME VE KARAR PANELİ
// ==========================================
function openVarPanel() {
    var timeStr = getCurrentTimeString();
    var teamAName = getTeamName('A');
    var teamBName = getTeamName('B');

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: '📺 VAR İncelemesi Başlat',
        input: 'select',
        inputOptions: {
            'Gol İncelemesi (Ofsayt / Faul)': '⚽ Gol İncelemesi (Ofsayt / Faul)',
            'Penaltı Pozisyonu İncelemesi': '🎯 Penaltı Pozisyonu İncelemesi',
            'Olası Kırmızı Kart İncelemesi': '🟥 Olası Kırmızı Kart İncelemesi',
            'Genel Pozisyon İncelemesi': '🔍 Genel Pozisyon İncelemesi'
        },
        showCancelButton: true,
        confirmButtonText: 'Monitöre Git & İncele',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#6366f1',
        cancelButtonColor: '#334155'
    }).then(function (selRes) {
        var checkSubject = selRes.value;
        if (!checkSubject) return;

        playMatchSound('var_check');
        showVarBanner('checking', 'VAR İNCELEMESİ DEVAM EDİYOR', checkSubject, timeStr, 0);

        matchEvents.unshift({
            time: timeStr,
            text: '📺 [' + timeStr + '] VAR İncelemesi Başladı: ' + checkSubject,
            visualId: 'var_chk_' + new Date().getTime(),
            visualType: 'var_check',
            varTitle: 'VAR İNCELEMESİ DEVAM EDİYOR',
            varSubtitle: checkSubject
        });
        renderTimeline();
        syncPublicRoomCloud(true);

        Swal.fire({
            background: '#111827',
            color: '#f8fafc',
            title: '📺 VAR Monitörü — Hakem Kararı',
            width: 520,
            html:
                '<div style="font-size:14px; color:#cbd5e1; margin-bottom:12px;">İncelenen Konu: <strong>' + checkSubject + '</strong> (' + timeStr + ')</div>' +
                '<div style="margin-bottom:12px; text-align:left;">' +
                    '<label style="display:block; font-size:12px; color:#94a3b8; margin-bottom:4px;">Kararın İlgili Olduğu Takım:</label>' +
                    '<select id="varTargetTeam" class="settings-select">' +
                        '<option value="A">' + teamAName + '</option>' +
                        '<option value="B">' + teamBName + '</option>' +
                    '</select>' +
                '</div>' +
                '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
                    '<button type="button" id="varGoalValidBtn" style="padding:11px; border-radius:10px; background:#10b981; color:#04130d; font-weight:800;">⚽ GOL GEÇERLİ (+1)</button>' +
                    '<button type="button" id="varOffsideBtn" style="padding:11px; border-radius:10px; background:#f43f5e; color:#ffffff; font-weight:800;">🚫 OFSAYT / GOL İPTAL</button>' +
                    '<button type="button" id="varPenaltyBtn" style="padding:11px; border-radius:10px; background:#fbbf24; color:#111827; font-weight:800;">🎯 PENALTI VERİLDİ</button>' +
                    '<button type="button" id="varRedCardBtn" style="padding:11px; border-radius:10px; background:#991b1b; color:#fecaca; font-weight:800;">🟥 KIRMIZI KART</button>' +
                '</div>',
            showConfirmButton: false,
            showCancelButton: true,
            cancelButtonText: 'İncelemeyi Kapat',
            cancelButtonColor: '#334155',
            didOpen: function () {
                var getSelectedTeam = function () { return document.getElementById('varTargetTeam').value; };
                document.getElementById('varGoalValidBtn').onclick = function () { var t = getSelectedTeam(); Swal.close(); applyVarDecision(t, 'goal_valid'); };
                document.getElementById('varOffsideBtn').onclick = function () { var t = getSelectedTeam(); Swal.close(); applyVarDecision(t, 'offside_cancel'); };
                document.getElementById('varPenaltyBtn').onclick = function () { var t = getSelectedTeam(); Swal.close(); applyVarDecision(t, 'penalty'); };
                document.getElementById('varRedCardBtn').onclick = function () { var t = getSelectedTeam(); Swal.close(); applyVarDecision(t, 'red_card'); };
            }
        }).then(function (res) {
            if (res.dismiss === Swal.DismissReason.cancel) {
                document.getElementById('varBroadcastOverlay').classList.remove('active');
            }
        });
    });
}

function applyVarDecision(team, decisionType) {
    var timeStr = getCurrentTimeString();
    var teamName = getTeamName(team);
    var visualId = 'var_dec_' + new Date().getTime();

    if (decisionType === 'goal_valid') {
        changeScore(team, 1, false);
        playMatchSound('goal');
        var title = 'VAR KARARI: GOL GEÇERLİ! (' + teamName + ')';
        var sub = 'İnceleme tamamlandı — Gol kararı onaylandı.';
        showVarBanner('goal', title, sub, timeStr, 7500);

        matchEvents.unshift({
            time: timeStr,
            text: '📺⚽ [' + timeStr + '] VAR KARARI: GOL GEÇERLİ! (' + teamName + ')',
            visualId: visualId,
            visualType: 'var_decision',
            varMode: 'goal',
            varSound: 'goal',
            varTitle: title,
            varSubtitle: sub
        });
        renderTimeline();
        syncPublicRoomCloud(true);
    } else if (decisionType === 'offside_cancel') {
        playMatchSound('var_cancel');
        var titleO = 'VAR KARARI: OFSAYT — GOL İPTAL!';
        var subO = teamName + ' takımının golü ofsayt gerekçesiyle iptal edildi.';
        showVarBanner('cancel', titleO, subO, timeStr, 7500);

        matchEvents.unshift({
            time: timeStr,
            text: '📺🚫 [' + timeStr + '] VAR KARARI: OFSAYT — Gol İptal Edildi (' + teamName + ')',
            visualId: visualId,
            visualType: 'var_decision',
            varMode: 'cancel',
            varSound: 'var_cancel',
            varTitle: titleO,
            varSubtitle: subO
        });
        renderTimeline();
        syncPublicRoomCloud(true);
    } else if (decisionType === 'penalty') {
        playMatchSound('foul');
        var titleP = 'VAR KARARI: PENALTI! (' + teamName + ')';
        var subP = 'VAR incelemesi sonrası ' + teamName + ' lehine penaltı kararı verildi.';
        showVarBanner('penalty', titleP, subP, timeStr, 7500);

        matchEvents.unshift({
            time: timeStr,
            text: '📺🎯 [' + timeStr + '] VAR KARARI: PENALTI VERİLDİ (' + teamName + ')',
            visualId: visualId,
            visualType: 'var_decision',
            varMode: 'penalty',
            varSound: 'foul',
            varTitle: titleP,
            varSubtitle: subP
        });
        renderTimeline();
        syncPublicRoomCloud(true);
    } else if (decisionType === 'red_card') {
        playMatchSound('red_card');
        var titleR = 'VAR KARARI: KIRMIZI KART! (' + teamName + ')';
        var subR = 'VAR incelemesi sonrası ' + teamName + ' oyuncusuna kırmızı kart!';
        showVarBanner('cancel', titleR, subR, timeStr, 7500);

        matchEvents.unshift({
            time: timeStr,
            text: '📺🟥 [' + timeStr + '] VAR KARARI: KIRMIZI KART (' + teamName + ')',
            visualId: visualId,
            visualType: 'var_decision',
            varMode: 'cancel',
            varSound: 'red_card',
            varTitle: titleR,
            varSubtitle: subR
        });
        renderTimeline();
        syncPublicRoomCloud(true);
    }
}

function blowRefereeWhistle() {
    playMatchSound('foul');
    var timeStr = getCurrentTimeString();
    matchEvents.unshift({
        time: timeStr,
        text: '📣 [' + timeStr + '] Faul Düdüğü Çalındı'
    });
    renderTimeline();
    syncPublicRoomCloud(true);
}

function addStoppageTime() {
    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'Duraklama Dakikası Ekle (+DK)',
        input: 'number',
        inputLabel: 'Uzatma süresini dakika olarak giriniz:',
        inputValue: stoppageMinutes || 3,
        showCancelButton: true,
        confirmButtonText: 'Kaydet',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#334155'
    }).then(function (res) {
        if (res.value !== undefined) {
            stoppageMinutes = parseInt(res.value, 10) || 0;
            renderTimerNumbers();
            if (stoppageMinutes > 0) {
                playMatchSound('stoppage');
                matchEvents.unshift({
                    time: getCurrentTimeString(),
                    text: '⏱️ Maçın sonuna +' + stoppageMinutes + ' dakika duraklama süresi eklendi.'
                });
                renderTimeline();
            }
            syncPublicRoomCloud(true);
        }
    });
}

function setPeriod() {
    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'Devre / Periyot Seçin',
        input: 'select',
        inputOptions: {
            '1': '1. Devre (00:00)',
            '2': '2. Devre (45:00 — Devre Arası: ' + halfTimeMinutes + ' dk)',
            '3': '1. Uzatma Devresi (90:00)',
            '4': '2. Uzatma Devresi (105:00)'
        },
        inputValue: currentPeriod,
        showCancelButton: true,
        confirmButtonText: 'Devreye Geç',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#38bdf8',
        cancelButtonColor: '#334155'
    }).then(function (res) {
        if (!res.value) return;
        currentPeriod = parseInt(res.value, 10);
        stoppageMinutes = 0;

        if (currentPeriod === 1) totalSeconds = 0;
        else if (currentPeriod === 2) totalSeconds = 45 * 60;
        else if (currentPeriod === 3) totalSeconds = 90 * 60;
        else if (currentPeriod === 4) totalSeconds = 105 * 60;

        lastSyncedWholeSecond = Math.floor(totalSeconds);
        lastFrameTime = new Date().getTime();

        document.getElementById('periodDisplay').textContent = getPeriodName(currentPeriod);
        renderTimerNumbers();
        playMatchSound('period_start');

        matchEvents.unshift({
            time: getCurrentTimeString(),
            text: '🚩 --- ' + getPeriodName(currentPeriod) + ' Başladı ---'
        });
        renderTimeline();
        syncPublicRoomCloud(true);
    });
}

function toggleTimer() {
    var startBtn = document.getElementById('startBtn');
    if (!isRunning) {
        isRunning = true;
        lastFrameTime = new Date().getTime();
        startBtn.textContent = '⏸️ Duraklat';
        playMatchSound('whistle_short');
        syncPublicRoomCloud(true);
        timerInterval = setInterval(function () {
            var now = new Date().getTime();
            var deltaSec = (now - lastFrameTime) / 1000;
            lastFrameTime = now;
            totalSeconds += deltaSec * getTimeSpeedMultiplier();
            updateTimerDisplay();
        }, 150);
    } else {
        isRunning = false;
        startBtn.textContent = '▶️ Devam Et';
        clearInterval(timerInterval);
        playMatchSound('whistle_short');
        syncPublicRoomCloud(true);
    }
}

function selectRealTeam(team) {
    var teamOptions = {};
    var keys = Object.keys(superLigDatabase);
    for (var i = 0; i < keys.length; i++) {
        teamOptions[keys[i]] = keys[i];
    }

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: '2026/27 Süper Lig Takımı Seçin',
        input: 'select',
        inputOptions: teamOptions,
        inputPlaceholder: 'Takım seçiniz...',
        showCancelButton: true,
        confirmButtonText: 'İlk 11 & Yedekleri Yükle',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#fbbf24',
        cancelButtonColor: '#334155'
    }).then(function (res) {
        var selectedTeam = res.value;
        if (!selectedTeam) return;
        var cleanTeamName = selectedTeam.replace(' (2026/27)', '');
        setTeamName(team, cleanTeamName);

        var roster = superLigDatabase[selectedTeam];
        players[team] = [];
        for (var j = 0; j < roster.length; j++) {
            players[team].push({
                id: new Date().getTime() + Math.random() + j,
                number: roster[j].number,
                name: roster[j].name,
                role: j < 11 ? 'starter' : 'bench',
                subbedInTime: '',
                subbedOutTime: '',
                events: []
            });
        }

        renderPlayers(team);
        syncPublicRoomCloud(true);
    });
}

function getCurrentTimeString() {
    var wholeSec = Math.floor(totalSeconds);
    var minutes = Math.floor(wholeSec / 60);
    var seconds = wholeSec % 60;
    return padTwo(minutes) + ':' + padTwo(seconds);
}

function getCurrentMinuteLabel() {
    return (Math.floor(Math.floor(totalSeconds) / 60) + 1) + "'";
}

function changeScore(team, amount, playGoalAudio) {
    var scoreElement = document.getElementById('score' + team);
    var score = parseInt(scoreElement.textContent, 10) + amount;
    if (score < 0) score = 0;
    scoreElement.textContent = score;
    if (amount > 0 && playGoalAudio) playMatchSound('goal');
    syncPublicRoomCloud(true);
}

function addPlayer(team) {
    var starterCount = 0;
    for (var i = 0; i < players[team].length; i++) {
        if (players[team][i].role === 'starter') starterCount++;
    }
    var defaultRole = starterCount < 11 ? 'starter' : 'bench';

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'Yeni Oyuncu Ekle',
        html:
            '<div class="settings-form">' +
                '<div class="settings-group"><label>Forma Numarası</label><input id="swal-input1" class="settings-input" placeholder="Ör: 10"></div>' +
                '<div class="settings-group"><label>Oyuncu Adı Soyadı</label><input id="swal-input2" class="settings-input" placeholder="Ör: Arda Güler"></div>' +
                '<div class="settings-group" style="margin-bottom:0;"><label>Kadro Konumu</label><select id="swal-input3" class="settings-select"><option value="starter"' + (defaultRole === 'starter' ? ' selected' : '') + '>İlk 11 (Sahada)</option><option value="bench"' + (defaultRole === 'bench' ? ' selected' : '') + '>Yedek Kulübesi</option></select></div>' +
            '</div>',
        showCancelButton: true,
        confirmButtonText: 'Ekle',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#334155',
        preConfirm: function () {
            var number = document.getElementById('swal-input1').value.trim();
            var name = document.getElementById('swal-input2').value.trim();
            var role = document.getElementById('swal-input3').value;
            if (!number || !name) {
                Swal.showValidationMessage('Lütfen forma numarası ve isim giriniz!');
                return false;
            }
            return { number: number, name: name, role: role };
        }
    }).then(function (res) {
        if (!res.value) return;
        players[team].push({
            id: new Date().getTime(),
            number: res.value.number,
            name: res.value.name,
            role: res.value.role,
            subbedInTime: '',
            subbedOutTime: '',
            events: []
        });
        renderPlayers(team);
    });
}

function createPlayerListItem(team, player) {
    var li = document.createElement('li');
    var isInjured = false;
    var goals = 0, assists = 0, yellowCards = 0, redCards = 0;

    for (var i = 0; i < player.events.length; i++) {
        var t = player.events[i].type;
        if (t === 'sakatlik') isInjured = true;
        else if (t === 'gol') goals++;
        else if (t === 'asist') assists++;
        else if (t === 'sari') yellowCards++;
        else if (t === 'kirmizi') redCards++;
    }

    li.className = 'player-item' + (player.subbedOutTime ? ' subbed-out' : '') + (isInjured ? ' injured-player' : '');

    var statsHtml = '';
    if (player.subbedInTime) statsHtml += '<span class="sub-tag-in">⬆️' + player.subbedInTime + '</span>';
    if (player.subbedOutTime) statsHtml += '<span class="sub-tag-out">⬇️' + player.subbedOutTime + '</span>';
    if (goals > 0) statsHtml += '⚽ ' + goals + ' ';
    if (assists > 0) statsHtml += '🅰️ ' + assists + ' ';
    if (yellowCards > 0) statsHtml += '🟨 ' + yellowCards + ' ';
    if (redCards > 0) statsHtml += '🟥 ';
    if (isInjured) statsHtml += '🚑 ';

    li.innerHTML = '<span><strong>#' + player.number + '</strong> ' + player.name + '</span><span class="player-stats">' + statsHtml + '</span>';
    li.onclick = function () { openPlayerMenu(team, player); };
    return li;
}

function renderPlayers(team) {
    var starterListEl = document.getElementById('starterList' + team);
    var benchListEl = document.getElementById('benchList' + team);
    var starterCountEl = document.getElementById('starterCount' + team);
    var benchCountEl = document.getElementById('benchCount' + team);

    starterListEl.innerHTML = '';
    benchListEl.innerHTML = '';

    var starters = [];
    var bench = [];
    for (var i = 0; i < players[team].length; i++) {
        if (players[team][i].role === 'starter') starters.push(players[team][i]);
        else bench.push(players[team][i]);
    }

    starterCountEl.textContent = starters.length + '/11';
    benchCountEl.textContent = String(bench.length);

    if (starters.length === 0) {
        starterListEl.innerHTML = '<li class="player-empty-note">Henüz İlk 11 oyuncusu eklenmedi.</li>';
    } else {
        for (var s = 0; s < starters.length; s++) starterListEl.appendChild(createPlayerListItem(team, starters[s]));
    }

    if (bench.length === 0) {
        benchListEl.innerHTML = '<li class="player-empty-note">Yedek oyuncu yok.</li>';
    } else {
        for (var b = 0; b < bench.length; b++) benchListEl.appendChild(createPlayerListItem(team, bench[b]));
    }
}

function logEvent(team, player, eventType, icon, textLabel) {
    var timeStr = getCurrentTimeString();
    var teamName = getTeamName(team);

    player.events.push({ type: eventType, time: timeStr });
    matchEvents.unshift({
        time: timeStr,
        text: icon + ' [' + timeStr + '] ' + player.name + ' (#' + player.number + ') - ' + textLabel + ' (' + teamName + ')'
    });

    renderPlayers(team);
    renderTimeline();
    syncPublicRoomCloud(true);
}

function renderTimeline() {
    var timelineList = document.getElementById('matchTimeline');
    if (matchEvents.length === 0) {
        timelineList.innerHTML = '<li class="timeline-item">Henüz bir olay gerçekleşmedi.</li>';
        return;
    }
    var html = '';
    for (var i = 0; i < matchEvents.length; i++) {
        html += '<li class="timeline-item">' + matchEvents[i].text + '</li>';
    }
    timelineList.innerHTML = html;
}

function makeSubstitution(team, outgoingPlayer) {
    var availableBench = [];
    for (var i = 0; i < players[team].length; i++) {
        var p = players[team][i];
        if (p.role === 'bench' && !p.subbedOutTime) availableBench.push(p);
    }

    if (availableBench.length === 0) {
        Swal.fire({ background: '#111827', color: '#f8fafc', title: 'Uygun Yedek Yok', icon: 'info', confirmButtonColor: '#38bdf8' });
        return;
    }

    var benchOptions = {};
    for (var j = 0; j < availableBench.length; j++) {
        benchOptions[availableBench[j].id] = '#' + availableBench[j].number + ' ' + availableBench[j].name;
    }

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: '🔄 Oyuncu Değişikliği (' + getTeamName(team) + ')',
        text: 'Oyundan Çıkan: #' + outgoingPlayer.number + ' ' + outgoingPlayer.name,
        input: 'select',
        inputOptions: benchOptions,
        inputPlaceholder: 'Oyuna girecek yedeği seçin...',
        showCancelButton: true,
        confirmButtonText: 'Değişikliği Onayla',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#334155'
    }).then(function (res) {
        var incomingId = res.value;
        if (!incomingId) return;

        var incomingPlayer = null;
        for (var k = 0; k < availableBench.length; k++) {
            if (String(availableBench[k].id) === String(incomingId)) {
                incomingPlayer = availableBench[k];
                break;
            }
        }
        if (!incomingPlayer) return;

        var timeStr = getCurrentTimeString();
        var minuteMark = getCurrentMinuteLabel();
        var teamName = getTeamName(team);

        outgoingPlayer.role = 'bench';
        outgoingPlayer.subbedOutTime = minuteMark;

        incomingPlayer.role = 'starter';
        incomingPlayer.subbedInTime = minuteMark;

        playMatchSound('sub');
        showFourthOfficialBoard(teamName, incomingPlayer.number, incomingPlayer.name, outgoingPlayer.number, outgoingPlayer.name);

        matchEvents.unshift({
            time: timeStr,
            text: '🔄 [' + timeStr + '] Oyuncu Değişikliği (' + teamName + '): ⬆️ #' + incomingPlayer.number + ' ' + incomingPlayer.name + ' ⇄ ⬇️ #' + outgoingPlayer.number + ' ' + outgoingPlayer.name,
            visualId: 'sub_' + new Date().getTime(),
            visualType: 'sub',
            teamName: teamName,
            inNum: incomingPlayer.number,
            inName: incomingPlayer.name,
            outNum: outgoingPlayer.number,
            outName: outgoingPlayer.name
        });

        renderPlayers(team);
        renderTimeline();
        syncPublicRoomCloud(true);
    });
}

function handlePlayerInjury(team, player) {
    playMatchSound('injury');
    logEvent(team, player, 'sakatlik', '🚑', 'Sakatlandı');

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: '🚑 ' + player.name + ' Sakatlandı!',
        text: 'Sakatlanan oyuncunun yerine şimdi değişiklik yapmak ister misiniz?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: '🔄 Oyuncu Değiştir',
        cancelButtonText: 'Oyuna Devam Ediyor',
        confirmButtonColor: '#a855f7',
        cancelButtonColor: '#334155'
    }).then(function (res) {
        if (res.isConfirmed) makeSubstitution(team, player);
    });
}

function openPlayerMenu(team, player) {
    var currentTime = getCurrentTimeString();

    if (player.role === 'bench') {
        Swal.fire({
            background: '#111827',
            color: '#f8fafc',
            title: '#' + player.number + ' ' + player.name + ' (Yedek)',
            text: 'Süre: ' + currentTime,
            showCancelButton: true,
            showDenyButton: true,
            confirmButtonText: '👕 İlk 11\'e Al',
            denyButtonText: '🟨/🟥 Kart İşlemi',
            cancelButtonText: 'İptal',
            confirmButtonColor: '#10b981',
            denyButtonColor: '#fbbf24',
            cancelButtonColor: '#334155'
        }).then(function (result) {
            if (result.isConfirmed) {
                player.role = 'starter';
                renderPlayers(team);
            } else if (result.isDenied) {
                openCardMenu(team, player);
            }
        });
        return;
    }

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: '#' + player.number + ' ' + player.name + ' (İlk 11)',
        html:
            '<div style="font-size:14px; color:#cbd5e1; margin-bottom:14px;">Süre: <strong>' + currentTime + '</strong> — Yapılacak işlemi seçin:</div>' +
            '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
                '<button type="button" id="actGoalBtn" style="padding:10px; border-radius:10px; background:#10b981; color:#04130d; font-weight:800;">⚽ Gol Ekle</button>' +
                '<button type="button" id="actAssistBtn" style="padding:10px; border-radius:10px; background:#38bdf8; color:#04130d; font-weight:800;">🅰️ Asist Ekle</button>' +
                '<button type="button" id="actSubBtn" style="padding:10px; border-radius:10px; background:#a855f7; color:#ffffff; font-weight:700;">🔄 Oyuncu Değiştir</button>' +
                '<button type="button" id="actCardBtn" style="padding:10px; border-radius:10px; background:#fbbf24; color:#111827; font-weight:700;">🟨/🟥 Kart İşlemi</button>' +
                '<button type="button" id="actInjuryBtn" style="padding:10px; border-radius:10px; background:#f43f5e; color:#ffffff; font-weight:700;">🚑 Sakatlanma</button>' +
                '<button type="button" id="actFoulBtn" style="padding:10px; border-radius:10px; background:#334155; color:#f8fafc; font-weight:700;">📣 Faul Yaptı</button>' +
            '</div>',
        showConfirmButton: false,
        showCancelButton: true,
        cancelButtonText: 'Kapat',
        cancelButtonColor: '#334155',
        didOpen: function () {
            document.getElementById('actGoalBtn').onclick = function () { Swal.close(); playMatchSound('goal'); logEvent(team, player, 'gol', '⚽', 'GOL!'); changeScore(team, 1, false); };
            document.getElementById('actAssistBtn').onclick = function () { Swal.close(); playMatchSound('assist'); logEvent(team, player, 'asist', '🅰️', 'Asist'); };
            document.getElementById('actSubBtn').onclick = function () { Swal.close(); makeSubstitution(team, player); };
            document.getElementById('actCardBtn').onclick = function () { Swal.close(); openCardMenu(team, player); };
            document.getElementById('actInjuryBtn').onclick = function () { Swal.close(); handlePlayerInjury(team, player); };
            document.getElementById('actFoulBtn').onclick = function () { Swal.close(); playMatchSound('foul'); logEvent(team, player, 'faul', '📣', 'Faul'); };
        }
    });
}

function openCardMenu(team, player) {
    var existingYellows = 0;
    for (var i = 0; i < player.events.length; i++) {
        if (player.events[i].type === 'sari') existingYellows++;
    }

    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'Kart Türü Seçin',
        showCancelButton: true,
        showDenyButton: true,
        confirmButtonText: existingYellows >= 1 ? '🟨🟥 İkinci Sarıdan Kırmızı' : '🟨 Sarı Kart',
        denyButtonText: '🟥 Direkt Kırmızı Kart',
        cancelButtonText: 'İptal',
        confirmButtonColor: existingYellows >= 1 ? '#f97316' : '#fbbf24',
        denyButtonColor: '#f43f5e',
        cancelButtonColor: '#334155'
    }).then(function (cardResult) {
        if (cardResult.isConfirmed) {
            if (existingYellows >= 1) {
                playMatchSound('second_yellow');
                logEvent(team, player, 'sari', '🟨', '2. Sarı Kart');
                logEvent(team, player, 'kirmizi', '🟥', 'Çift Sarıdan Kırmızı Kart!');
            } else {
                playMatchSound('yellow_card');
                logEvent(team, player, 'sari', '🟨', 'Sarı Kart');
            }
        } else if (cardResult.isDenied) {
            playMatchSound('red_card');
            logEvent(team, player, 'kirmizi', '🟥', 'Kırmızı Kart');
        }
    });
}

function confirmResetScores() {
    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'Tüm Veriler Sıfırlansın mı?',
        text: 'Skorlar, oyuncular ve olay geçmişi sıfırlanacaktır.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#f43f5e',
        cancelButtonColor: '#38bdf8',
        confirmButtonText: 'Evet, Sıfırla',
        cancelButtonText: 'İptal'
    }).then(function (result) {
        if (!result.isConfirmed) return;
        clearInterval(timerInterval);
        isRunning = false;
        totalSeconds = 0;
        lastSyncedWholeSecond = 0;
        stoppageMinutes = 0;
        currentPeriod = 1;

        document.getElementById('scoreA').textContent = '0';
        document.getElementById('scoreB').textContent = '0';
        players.A = [];
        players.B = [];
        matchEvents = [];

        document.getElementById('periodDisplay').textContent = '1. Devre';
        document.getElementById('startBtn').textContent = '▶️ Başlat';
        document.getElementById('fourthOfficialBoard').classList.remove('active');
        document.getElementById('varBroadcastOverlay').classList.remove('active');
        renderTimerNumbers();
        renderPlayers('A');
        renderPlayers('B');
        renderTimeline();
        syncPublicRoomCloud(true);
    });
}

function changeTeamName(team) {
    if (isViewerMode) return;
    Swal.fire({
        background: '#111827',
        color: '#f8fafc',
        title: 'Takım İsmini Değiştir',
        input: 'text',
        inputValue: getTeamName(team),
        showCancelButton: true,
        confirmButtonText: 'Kaydet',
        cancelButtonText: 'İptal',
        confirmButtonColor: '#38bdf8',
        cancelButtonColor: '#334155'
    }).then(function (res) {
        if (res.value) {
            setTeamName(team, res.value);
            syncPublicRoomCloud(true);
        }
    });
}

function toggleFullScreen() {
    var doc = document;
    var el = document.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        if (el.requestFullscreen) el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else {
        if (doc.exitFullscreen) doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
}

if (isViewerMode) {
    document.body.classList.add('viewer-mode');
    updateRoomBadge();
    initViewerMode(joinedRoomCode);
} else {
    updateDurationSummaryDisplay();
    updateTeamLogosDisplay();
    updateRoomBadge();
    renderPlayers('A');
    renderPlayers('B');
}