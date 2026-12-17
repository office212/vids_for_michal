(() => {
    'use strict';

    /* ============================================================
       עזרים
       ============================================================ */
    const $ = (sel, root = document) => root.querySelector(sel);
    const PROGRESS_KEY = 'vfm:progress';
    const PREFS_KEY = 'vfm:prefs';
    const NEW_DAYS = 14;

    const ICON_PLAY = '<svg viewBox="0 0 24 24"><path class="fill" d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>';

    function el(tag, attrs = {}, ...children) {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(attrs)) {
            if (value == null || value === false) continue;
            if (key === 'class') node.className = value;
            else if (key === 'html') node.innerHTML = value; // רק עבור אייקונים קבועים
            else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
            else node.setAttribute(key, value === true ? '' : value);
        }
        for (const child of children.flat()) {
            if (child == null || child === false) continue;
            node.append(child.nodeType ? child : document.createTextNode(String(child)));
        }
        return node;
    }

    const readJSON = (key, fallback) => {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
    };
    const writeJSON = (key, value) => {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* אחסון חסום */ }
    };

    const thumb = (id, quality = 'hqdefault') => `https://i.ytimg.com/vi/${id}/${quality}.jpg`;

    // יוטיוב מחזיר תמונת placeholder קטנה (120px) כשאין גרסת maxres — מזהים ונופלים לאיכות נמוכה יותר
    function smartThumb(img, id, qualities = ['maxresdefault', 'sddefault', 'hqdefault']) {
        let i = 0;
        const next = () => { if (i < qualities.length) img.src = thumb(id, qualities[i++]); };
        img.addEventListener('load', () => {
            if (img.naturalWidth <= 120 && i < qualities.length) next();
            else img.classList.add('is-loaded');
        });
        img.addEventListener('error', next);
        next();
    }

    function formatTime(sec) {
        sec = Math.max(0, Math.floor(sec || 0));
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = String(sec % 60).padStart(2, '0');
        return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
    }

    const isNew = (video) => {
        const t = Date.parse(video.addedAt || '');
        return Number.isFinite(t) && Date.now() - t < NEW_DAYS * 864e5;
    };

    /* ============================================================
       מצב
       ============================================================ */
    const state = { videos: [], filter: 'all', query: '' };
    const progress = readJSON(PROGRESS_KEY, {});
    const prefs = Object.assign({ volume: 100, muted: false }, readJSON(PREFS_KEY, {}));

    const progressOf = (id) => {
        const p = progress[id];
        if (!p || !p.d) return null;
        const ratio = p.t / p.d;
        return ratio > 0.02 && ratio < 0.95 && p.t > 10 ? { ...p, ratio } : null;
    };

    /* ============================================================
       טעינת נתונים
       ============================================================ */
    async function loadVideos() {
        const res = await fetch(`videos.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.videos || [];
        const seen = new Set();
        return list.filter((v) => {
            if (!v || typeof v.id !== 'string' || !/^[\w-]{11}$/.test(v.id) || seen.has(v.id)) return false;
            seen.add(v.id);
            v.title = String(v.title || '').replace(/\*+/g, ' ').replace(/\s+/g, ' ').trim() || 'ללא כותרת';
            return true;
        });
    }

    /* ============================================================
       רינדור
       ============================================================ */
    function renderHero() {
        const hero = $('#hero');
        hero.classList.remove('hero--skeleton');
        hero.removeAttribute('aria-busy');
        hero.replaceChildren();

        const video = state.videos[0];
        if (!video) {
            hero.append(el('div', { class: 'hero__bg' }), el('div', { class: 'hero__content' },
                el('div', { class: 'hero__eyebrow' }, 'ברוכים הבאים'),
                el('h1', { class: 'hero__title' }, 'הספרייה עדיין ריקה'),
                el('p', { class: 'hero__desc' }, 'הוסיפו את הסרטון הראשון מדף הניהול והוא יופיע כאן.'),
                el('div', { class: 'hero__actions' }, el('a', { class: 'btn btn--primary', href: 'admin.html' }, 'לדף הניהול'))
            ));
            return;
        }

        const bgImg = el('img', { alt: '', crossorigin: 'anonymous' });
        smartThumb(bgImg, video.id);
        bgImg.addEventListener('load', () => applyAmbient(bgImg));

        const resume = progressOf(video.id);
        const meta = [];
        if (isNew(video)) meta.push(el('span', { class: 'chip chip--new' }, 'חדש'));
        if (video.category) meta.push(el('span', { class: 'chip' }, video.category));
        if (video.channel) meta.push(el('span', { dir: 'auto' }, video.channel));
        if (resume) meta.push(el('span', { class: 'dot' }), el('span', {}, `נותרו ${formatTime(resume.d - resume.t)}`));

        hero.append(
            el('div', { class: 'hero__bg' }, bgImg),
            el('div', { class: 'hero__content' },
                el('div', { class: 'hero__eyebrow' }, 'מומלץ לצפייה'),
                el('h1', { class: 'hero__title', dir: 'auto' }, video.title),
                meta.length ? el('div', { class: 'hero__meta' }, meta) : null,
                video.description ? el('p', { class: 'hero__desc', dir: 'auto' }, video.description) : null,
                el('div', { class: 'hero__actions' },
                    el('button', { class: 'btn btn--primary', html: ICON_PLAY, onclick: () => Player.open(video) },
                        resume ? 'המשך צפייה' : 'נגן עכשיו'),
                    state.videos.length > 1
                        ? el('a', { class: 'btn btn--ghost', href: '#library' }, `כל הסרטונים (${state.videos.length})`)
                        : null
                )
            )
        );
    }

    function applyAmbient(img) {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = 16; canvas.height = 9;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, 16, 9);
            const { data } = ctx.getImageData(0, 0, 16, 9);
            let r = 0, g = 0, b = 0, weight = 0;
            for (let i = 0; i < data.length; i += 4) {
                const max = Math.max(data[i], data[i + 1], data[i + 2]);
                const min = Math.min(data[i], data[i + 1], data[i + 2]);
                const w = (max - min) + 12; // העדפה לפיקסלים צבעוניים
                r += data[i] * w; g += data[i + 1] * w; b += data[i + 2] * w; weight += w;
            }
            const rgb = [r, g, b].map((c) => Math.round(c / weight));
            document.documentElement.style.setProperty('--ambient', rgb.join(', '));
        } catch { /* התמונה לא זמינה לניתוח — נשארים עם ברירת המחדל */ }
    }

    function card(video, index = 0) {
        const img = el('img', { alt: '', loading: 'lazy' });
        smartThumb(img, video.id, ['hqdefault', 'mqdefault']);
        const p = progressOf(video.id);

        return el('button', {
            class: 'card', style: `animation-delay:${Math.min(index, 12) * 45}ms`,
            'aria-label': `נגן: ${video.title}`, onclick: () => Player.open(video),
        },
            el('div', { class: 'card__thumb' },
                img,
                isNew(video) ? el('div', { class: 'card__badges' }, el('span', { class: 'chip chip--new' }, 'חדש')) : null,
                el('span', { class: 'card__play', html: ICON_PLAY }),
                p ? el('div', { class: 'card__progress' }, el('i', { style: `width:${Math.round(p.ratio * 100)}%` })) : null
            ),
            el('div', { class: 'card__body' },
                el('div', { class: 'card__title', dir: 'auto' }, video.title),
                (video.channel || video.category)
                    ? el('div', { class: 'card__meta', dir: 'auto' }, [video.category, video.channel].filter(Boolean).join(' · '))
                    : null
            )
        );
    }

    function renderShelves() {
        const root = $('#shelves');
        root.replaceChildren();
        if (!state.videos.length) return;

        // המשך צפייה
        const continuing = state.videos
            .filter((v) => progressOf(v.id))
            .sort((a, b) => (progress[b.id].at || 0) - (progress[a.id].at || 0));
        if (continuing.length && !state.query) {
            root.append(el('section', { class: 'shelf' },
                el('div', { class: 'shelf__head' }, el('h2', { class: 'shelf__title' }, 'המשך צפייה')),
                el('div', { class: 'rail' }, continuing.map(card))
            ));
        }

        // ספרייה
        const categories = [...new Set(state.videos.map((v) => v.category).filter(Boolean))];
        if (state.filter !== 'all' && !categories.includes(state.filter)) state.filter = 'all';
        const q = state.query.trim().toLowerCase();
        const visible = state.videos.filter((v) =>
            (state.filter === 'all' || v.category === state.filter) &&
            (!q || [v.title, v.channel, v.category, v.description].some((f) => f && f.toLowerCase().includes(q)))
        );

        const filters = categories.length
            ? el('div', { class: 'filters', role: 'tablist' },
                ['all', ...categories].map((c) => el('button', {
                    class: `filter${state.filter === c ? ' is-active' : ''}`,
                    role: 'tab', 'aria-selected': String(state.filter === c),
                    onclick: () => { state.filter = c; renderShelves(); },
                }, c === 'all' ? 'הכל' : c)))
            : null;

        root.append(el('section', { class: 'shelf', id: 'library' },
            el('div', { class: 'shelf__head' },
                el('h2', { class: 'shelf__title' }, q ? 'תוצאות חיפוש' : 'כל הסרטונים',
                    el('span', { class: 'shelf__count' }, visible.length)),
                filters
            ),
            visible.length
                ? el('div', { class: 'grid' }, visible.map(card))
                : el('div', { class: 'empty' }, el('h3', {}, 'לא נמצאו סרטונים'), el('p', {}, 'נסו חיפוש אחר או קטגוריה אחרת.'))
        ));
    }

    const renderAll = () => { renderHero(); renderShelves(); };

    /* ============================================================
       נגן — "צפייה נקייה"
       הנגן של יוטיוב נטען בדומיין ללא עוגיות ומכוסה בשכבה משלנו:
       אין מעקב, אין המלצות חיצוניות, אין קישורים שמוציאים מהאתר.
       ============================================================ */
    const Player = (() => {
        const root = $('#player');
        const frame = $('#player-frame');
        const seek = $('#p-seek');
        const vol = $('#p-vol');
        const SPEEDS = [1, 1.25, 1.5, 2, 0.75];
        const YT_HOST = 'https://www.youtube-nocookie.com';

        let yt = null;          // מופע YT.Player
        let current = null;     // הסרטון הנוכחי
        let ticker = 0, idleTimer = 0, watchdog = 0, pauseTimer = 0, countdown = 0;
        let seeking = false, hasPlayed = false, lastSave = 0, apiPromise = null;

        function loadApi() {
            if (apiPromise) return apiPromise;
            apiPromise = new Promise((resolve, reject) => {
                if (window.YT && window.YT.Player) return resolve();
                const prev = window.onYouTubeIframeAPIReady;
                window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
                const script = el('script', { src: 'https://www.youtube.com/iframe_api' });
                script.onerror = () => { apiPromise = null; reject(new Error('api')); };
                document.head.append(script);
                setTimeout(() => reject(new Error('timeout')), 12000);
            });
            return apiPromise;
        }

        const setClass = (name, on) => root.classList.toggle(name, !!on);
        const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };

        function open(video, { push = true } = {}) {
            if (!video) return;
            teardown();
            current = video;
            hasPlayed = false;

            $('#p-title').textContent = video.title;
            $('#p-sub').textContent = [video.category, video.channel].filter(Boolean).join(' · ');
            $('#player-poster').src = thumb(video.id, 'hqdefault');
            $('#player-end').hidden = true;
            $('#player-error').hidden = true;
            $('#p-next').hidden = !nextOf(video);
            root.className = 'player is-loading';
            root.hidden = false;
            document.body.classList.add('locked');
            setSeekUI(0, 0);
            wake();

            if (push) history.pushState({ player: video.id }, '', `#v=${video.id}`);

            const resume = progressOf(video.id);
            const slot = el('div');
            frame.replaceChildren(slot);

            loadApi().then(() => {
                if (current !== video) return;
                yt = new YT.Player(slot, {
                    host: YT_HOST,
                    videoId: video.id,
                    width: '100%', height: '100%',
                    playerVars: {
                        autoplay: 1, controls: 0, rel: 0, modestbranding: 1, iv_load_policy: 3,
                        playsinline: 1, disablekb: 1, fs: 0, cc_load_policy: 0, hl: 'he',
                        origin: location.origin, start: resume ? Math.floor(resume.t) : undefined,
                    },
                    events: { onReady, onStateChange, onError },
                });
            }).catch(() => {
                // ה-API של יוטיוב חסום — נגן בסיסי כגיבוי
                if (current !== video) return;
                frame.replaceChildren(el('iframe', {
                    src: `${YT_HOST}/embed/${video.id}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`,
                    allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: true,
                    referrerpolicy: 'strict-origin-when-cross-origin', title: video.title,
                }));
                root.className = 'player is-direct is-fallback';
                $('#player-hint').style.display = 'none';
            });
        }

        function onReady() {
            if (!yt) return;
            safe(() => { yt.setVolume(prefs.volume); prefs.muted ? yt.mute() : yt.unMute(); });
            syncVolumeUI();
            safe(() => yt.playVideo());
            ticker = setInterval(tick, 250);
            // אם הדפדפן חסם הפעלה אוטומטית — נותנים למשתמש להקיש ישירות על הנגן
            watchdog = setTimeout(() => { if (!hasPlayed) { setClass('is-direct', true); setClass('is-loading', false); } }, 3500);
        }

        function onStateChange(e) {
            const S = YT.PlayerState;
            clearTimeout(pauseTimer);
            if (e.data === S.PLAYING) {
                hasPlayed = true;
                clearTimeout(watchdog);
                root.classList.remove('is-loading', 'is-paused', 'is-direct', 'is-ended');
                setClass('is-playing', true);
                $('#player-end').hidden = true;
                wake();
            } else if (e.data === S.BUFFERING) {
                setClass('is-loading', true);
            } else if (e.data === S.PAUSED) {
                // השהיה קצרה: דילוג בזמן יוצר PAUSED רגעי שלא צריך להציג
                pauseTimer = setTimeout(() => {
                    root.classList.remove('is-playing', 'is-loading');
                    setClass('is-paused', true);
                    save(true);
                }, 180);
            } else if (e.data === S.ENDED) {
                root.classList.remove('is-playing', 'is-loading', 'is-paused');
                setClass('is-ended', true);
                delete progress[current.id];
                writeJSON(PROGRESS_KEY, progress);
                showEnd();
            }
        }

        function onError(e) {
            clearTimeout(watchdog);
            root.className = 'player has-error';
            const blocked = e.data === 101 || e.data === 150;
            $('#player-error-text').textContent = blocked
                ? 'בעל הסרטון לא מאפשר להטמיע אותו באתרים אחרים.'
                : 'ייתכן שהסרטון הוסר או שהקישור שגוי.';
            $('#player-error-link').href = `https://www.youtube.com/watch?v=${current.id}`;
            $('#player-error').hidden = false;
        }

        function tick() {
            if (!yt || !yt.getCurrentTime) return;
            const t = safe(() => yt.getCurrentTime(), 0);
            const d = safe(() => yt.getDuration(), 0);
            if (!seeking) setSeekUI(t, d);
            if (root.classList.contains('is-playing') && Date.now() - lastSave > 5000) save();
        }

        function setSeekUI(t, d) {
            const ratio = d ? Math.min(1, t / d) : 0;
            seek.value = Math.round(ratio * 1000);
            seek.style.setProperty('--p', `${ratio * 100}%`);
            $('#p-cur').textContent = formatTime(t);
            $('#p-dur').textContent = formatTime(d);
        }

        function save(force) {
            if (!yt || !current || !hasPlayed) return;
            const t = safe(() => yt.getCurrentTime(), 0);
            const d = safe(() => yt.getDuration(), 0);
            if (!d) return;
            lastSave = Date.now();
            if (t / d >= 0.95) delete progress[current.id];
            else progress[current.id] = { t: Math.floor(t), d: Math.floor(d), at: Date.now() };
            writeJSON(PROGRESS_KEY, progress);
            if (force) lastSave = Date.now();
        }

        /* ---------- פעולות ---------- */
        function toggle() {
            if (!yt || !yt.getPlayerState) return;
            const playing = safe(() => yt.getPlayerState(), -1) === YT.PlayerState.PLAYING;
            safe(() => (playing ? yt.pauseVideo() : yt.playVideo()));
            wake();
        }
        function jump(delta) {
            if (!yt || !yt.getCurrentTime) return;
            const d = safe(() => yt.getDuration(), 0);
            const t = Math.max(0, Math.min(d || Infinity, safe(() => yt.getCurrentTime(), 0) + delta));
            safe(() => yt.seekTo(t, true));
            setSeekUI(t, d);
            wake();
        }
        function setVolume(v) {
            prefs.volume = Math.max(0, Math.min(100, Math.round(v)));
            prefs.muted = prefs.volume === 0;
            safe(() => { yt.setVolume(prefs.volume); prefs.muted ? yt.mute() : yt.unMute(); });
            writeJSON(PREFS_KEY, prefs);
            syncVolumeUI();
            wake();
        }
        function toggleMute() {
            prefs.muted = !prefs.muted;
            if (!prefs.muted && prefs.volume === 0) prefs.volume = 60;
            safe(() => { prefs.muted ? yt.mute() : (yt.unMute(), yt.setVolume(prefs.volume)); });
            writeJSON(PREFS_KEY, prefs);
            syncVolumeUI();
            wake();
        }
        function syncVolumeUI() {
            const v = prefs.muted ? 0 : prefs.volume;
            vol.value = v;
            vol.style.setProperty('--p', `${v}%`);
            setClass('is-muted', v === 0);
        }
        function cycleSpeed() {
            if (!yt || !yt.getPlaybackRate) return;
            const now = safe(() => yt.getPlaybackRate(), 1);
            const next = SPEEDS[(SPEEDS.indexOf(now) + 1) % SPEEDS.length] || 1;
            safe(() => yt.setPlaybackRate(next));
            $('#p-speed').textContent = `${next}×`;
            wake();
        }
        function toggleFullscreen() {
            const doc = document;
            if (doc.fullscreenElement || doc.webkitFullscreenElement) {
                (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
            } else {
                const request = root.requestFullscreen || root.webkitRequestFullscreen;
                if (request) Promise.resolve(request.call(root)).catch(() => {});
            }
        }

        /* ---------- הסתרת פקדים בזמן צפייה ---------- */
        function wake() {
            setClass('is-idle', false);
            clearTimeout(idleTimer);
            idleTimer = setTimeout(() => setClass('is-idle', true), 2800);
        }

        /* ---------- מסך סיום ---------- */
        function nextOf(video) {
            const i = state.videos.findIndex((v) => v.id === video.id);
            return i >= 0 && state.videos.length > 1 ? state.videos[(i + 1) % state.videos.length] : null;
        }

        function showEnd() {
            const next = nextOf(current);
            const endCard = $('#end-card');
            clearInterval(countdown);
            if (next) {
                $('#end-label').textContent = 'הסרטון הבא';
                $('#end-thumb').src = thumb(next.id, 'hqdefault');
                $('#end-title').textContent = next.title;
                endCard.hidden = false;
                let left = 8;
                $('#end-count').textContent = left;
                countdown = setInterval(() => {
                    left -= 1;
                    $('#end-count').textContent = left;
                    if (left <= 0) { clearInterval(countdown); open(next, { push: false }); replaceHash(next.id); }
                }, 1000);
            } else {
                $('#end-label').textContent = 'הסרטון הסתיים';
                endCard.hidden = true;
            }
            $('#player-end').hidden = false;
        }

        const replaceHash = (id) => history.replaceState({ player: id }, '', `#v=${id}`);

        function goNext() {
            const next = current && nextOf(current);
            if (!next) return;
            save(true);
            open(next, { push: false });
            replaceHash(next.id);
        }

        function replay() {
            clearInterval(countdown);
            $('#player-end').hidden = true;
            root.classList.remove('is-ended');
            setClass('is-loading', true);
            safe(() => { yt.seekTo(0, true); yt.playVideo(); });
        }

        /* ---------- סגירה ---------- */
        function teardown() {
            save(true);
            clearInterval(ticker); clearInterval(countdown);
            clearTimeout(idleTimer); clearTimeout(watchdog); clearTimeout(pauseTimer);
            if (yt) { safe(() => yt.destroy()); yt = null; }
            frame.replaceChildren();
            $('#player-hint').style.display = '';
            $('#p-speed').textContent = '1×';
        }

        function close({ fromHistory = false } = {}) {
            if (root.hidden) return;
            if (!fromHistory && history.state && history.state.player) { history.back(); return; }
            if (document.fullscreenElement) safe(() => document.exitFullscreen());
            teardown();
            current = null;
            root.hidden = true;
            document.body.classList.remove('locked');
            if (location.hash.startsWith('#v=')) history.replaceState(null, '', location.pathname + location.search);
            renderAll(); // עדכון פסי ההתקדמות
        }

        /* ---------- אירועים ---------- */
        const isTouch = matchMedia('(hover: none)').matches;
        let lastTap = 0;
        $('#player-shield').addEventListener('click', () => {
            const now = Date.now();
            if (now - lastTap < 300) { toggleFullscreen(); lastTap = 0; return; }
            lastTap = now;
            // במגע: הקשה ראשונה רק מציגה את הפקדים
            if (isTouch && root.classList.contains('is-idle') && root.classList.contains('is-playing')) { wake(); return; }
            toggle();
        });
        root.addEventListener('mousemove', wake);
        root.addEventListener('touchstart', wake, { passive: true });

        $('#p-close').addEventListener('click', () => close());
        $('#p-play').addEventListener('click', toggle);
        $('#p-back').addEventListener('click', () => jump(-10));
        $('#p-fwd').addEventListener('click', () => jump(10));
        $('#p-mute').addEventListener('click', toggleMute);
        $('#p-speed').addEventListener('click', cycleSpeed);
        $('#p-next').addEventListener('click', goNext);
        $('#p-fs').addEventListener('click', toggleFullscreen);
        if (!(root.requestFullscreen || root.webkitRequestFullscreen)) $('#p-fs').hidden = true;
        vol.addEventListener('input', () => setVolume(+vol.value));

        seek.addEventListener('input', () => {
            seeking = true;
            const d = safe(() => yt.getDuration(), 0);
            const ratio = seek.value / 1000;
            seek.style.setProperty('--p', `${ratio * 100}%`);
            $('#p-cur').textContent = formatTime(ratio * d);
            wake();
        });
        seek.addEventListener('change', () => {
            const d = safe(() => yt.getDuration(), 0);
            safe(() => yt.seekTo((seek.value / 1000) * d, true));
            seeking = false;
        });

        $('#end-card').addEventListener('click', goNext);
        $('#end-replay').addEventListener('click', replay);
        $('#end-back').addEventListener('click', () => close());
        $('#player-error-back').addEventListener('click', () => close());

        document.addEventListener('keydown', (e) => {
            if (root.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
            const key = e.key.toLowerCase();
            const actions = {
                ' ': toggle, k: toggle,
                arrowleft: () => jump(-10), j: () => jump(-10),
                arrowright: () => jump(10), l: () => jump(10),
                arrowup: () => setVolume((prefs.muted ? 0 : prefs.volume) + 10),
                arrowdown: () => setVolume((prefs.muted ? 0 : prefs.volume) - 10),
                m: toggleMute, f: toggleFullscreen, n: goNext,
                escape: () => { if (!document.fullscreenElement) close(); },
            };
            if (actions[key]) { e.preventDefault(); actions[key](); }
        });

        window.addEventListener('popstate', () => {
            const id = history.state && history.state.player;
            if (id) {
                const video = state.videos.find((v) => v.id === id);
                if (video) open(video, { push: false });
            } else {
                close({ fromHistory: true });
            }
        });
        window.addEventListener('pagehide', () => save(true));
        document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });

        return { open, close };
    })();

    /* ============================================================
       אתחול
       ============================================================ */
    const nav = $('#nav');
    const onScroll = () => nav.classList.toggle('is-solid', window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    $('#search-input').addEventListener('input', (e) => {
        state.query = e.target.value;
        renderShelves();
        const library = $('#library');
        if (state.query && library && library.getBoundingClientRect().top > window.innerHeight * 0.6) {
            library.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    loadVideos()
        .then((videos) => {
            state.videos = videos;
            renderAll();
            const match = location.hash.match(/^#v=([\w-]{11})$/);
            const linked = match && videos.find((v) => v.id === match[1]);
            if (linked) {
                history.replaceState(null, '', location.pathname + location.search);
                Player.open(linked);
            }
        })
        .catch((err) => {
            console.error('Error loading videos:', err);
            const hero = $('#hero');
            hero.classList.remove('hero--skeleton');
            hero.replaceChildren(el('div', { class: 'hero__content' },
                el('h1', { class: 'hero__title' }, 'לא הצלחנו לטעון את הסרטונים'),
                el('p', { class: 'hero__desc' }, 'בדקו את החיבור לאינטרנט ונסו שוב.'),
                el('div', { class: 'hero__actions' },
                    el('button', { class: 'btn btn--primary', onclick: () => location.reload() }, 'נסו שוב'))
            ));
        });
})();
