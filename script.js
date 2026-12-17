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
       מקורות וידאו
       youtube — נגן יוטיוב עם פקדים משלנו
       file    — קובץ וידאו ישיר (mp4 / webm / m3u8), נגן משלנו לגמרי
       vimeo / drive / embed — הטמעה בתוך מסגרת מבודדת
       ============================================================ */
    const sourceOf = (video) => video.source || 'youtube';
    const isHttps = (url) => typeof url === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(url);

    function isValid(video) {
        if (!video || typeof video.id !== 'string' || !/^[\w-]{1,80}$/.test(video.id)) return false;
        switch (sourceOf(video)) {
            case 'youtube': return /^[\w-]{11}$/.test(video.id);
            case 'vimeo': return /^\d+(:\w+)?$/.test(video.ref || '');
            case 'drive': return /^[\w-]{10,}$/.test(video.ref || '');
            case 'file':
            case 'embed': return isHttps(video.url);
            default: return false;
        }
    }

    const ytThumb = (id, quality = 'hqdefault') => `https://i.ytimg.com/vi/${id}/${quality}.jpg`;

    // כתובת תמונה לסרטון, או מחרוזת ריקה אם אין
    function posterUrl(video) {
        if (isHttps(video.thumb)) return video.thumb;
        if (sourceOf(video) === 'youtube') return ytThumb(video.id);
        if (sourceOf(video) === 'drive') return `https://drive.google.com/thumbnail?id=${video.ref}&sz=w1280`;
        return '';
    }

    function embedUrl(video) {
        switch (sourceOf(video)) {
            case 'vimeo': {
                const [id, hash] = video.ref.split(':');
                return `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1&title=0&byline=0&portrait=0${hash ? `&h=${hash}` : ''}`;
            }
            case 'drive': return `https://drive.google.com/file/d/${video.ref}/preview`;
            case 'embed': return video.url;
            default: return '';
        }
    }

    // יוטיוב מחזיר תמונת placeholder קטנה (120px) כשאין גרסת maxres — מזהים ונופלים לאיכות נמוכה יותר
    function smartThumb(img, id, qualities) {
        let i = 0;
        const next = () => { if (i < qualities.length) img.src = ytThumb(id, qualities[i++]); };
        img.addEventListener('load', () => {
            if (img.naturalWidth <= 120 && i < qualities.length) next();
            else img.classList.add('is-loaded');
        });
        img.addEventListener('error', next);
        next();
    }

    const placeholder = (video) => el('div', { class: 'ph', 'aria-hidden': 'true' },
        el('span', { class: 'ph__glyph', html: ICON_PLAY }),
        el('span', { class: 'ph__text', dir: 'auto' }, video.title));

    // אלמנט תצוגה לסרטון: תמונה, פריים מתוך קובץ הווידאו, או רקע מעוצב
    function media(video, { large = false, onImage } = {}) {
        if (sourceOf(video) === 'youtube' && !isHttps(video.thumb)) {
            const img = el('img', { alt: '', loading: large ? 'eager' : 'lazy', crossorigin: large ? 'anonymous' : null });
            smartThumb(img, video.id, large ? ['maxresdefault', 'sddefault', 'hqdefault'] : ['hqdefault', 'mqdefault']);
            if (onImage) img.addEventListener('load', () => onImage(img));
            return img;
        }
        const fallback = () => {
            if (sourceOf(video) !== 'file') return placeholder(video);
            const frame = el('video', { src: `${video.url}#t=3`, preload: 'metadata', muted: true, playsinline: true, tabindex: '-1', 'aria-hidden': 'true' });
            frame.addEventListener('loadeddata', () => frame.classList.add('is-loaded'));
            frame.addEventListener('error', () => frame.replaceWith(placeholder(video)));
            return frame;
        };
        const url = posterUrl(video);
        if (!url) return fallback();
        const img = el('img', { alt: '', loading: large ? 'eager' : 'lazy', referrerpolicy: 'no-referrer' });
        img.addEventListener('load', () => img.classList.add('is-loaded'));
        img.addEventListener('error', () => img.replaceWith(fallback()));
        img.src = url;
        return img;
    }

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
            if (!isValid(v) || seen.has(v.id)) return false;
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

        const resume = progressOf(video.id);
        const meta = [];
        if (isNew(video)) meta.push(el('span', { class: 'chip chip--new' }, 'חדש'));
        if (video.category) meta.push(el('span', { class: 'chip' }, video.category));
        if (video.channel) meta.push(el('span', { dir: 'auto' }, video.channel));
        if (resume) meta.push(el('span', { class: 'dot' }), el('span', {}, `נותרו ${formatTime(resume.d - resume.t)}`));

        hero.append(
            el('div', { class: 'hero__bg' }, media(video, { large: true, onImage: applyAmbient })),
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
        const p = progressOf(video.id);
        return el('button', {
            class: 'card', style: `animation-delay:${Math.min(index, 12) * 45}ms`,
            'aria-label': `נגן: ${video.title}`, onclick: () => Player.open(video),
        },
            el('div', { class: 'card__thumb' },
                media(video),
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
       מנועי ניגון
       כל מנוע מדווח מצבים דרך emit ומחזיר ממשק אחיד לפקדים.
       ============================================================ */
    const YT_HOST = 'https://www.youtube-nocookie.com';
    let ytApi = null;

    function loadYouTubeApi() {
        if (ytApi) return ytApi;
        ytApi = new Promise((resolve, reject) => {
            if (window.YT && window.YT.Player) return resolve();
            const prev = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(); };
            const script = el('script', { src: 'https://www.youtube.com/iframe_api' });
            script.onerror = () => { ytApi = null; reject(new Error('api')); };
            document.head.append(script);
            setTimeout(() => reject(new Error('timeout')), 12000);
        });
        return ytApi;
    }

    const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };

    async function youtubeEngine(slot, video, start, emit) {
        await loadYouTubeApi();
        return new Promise((resolve) => {
            const STATES = { 1: 'playing', 2: 'paused', 3: 'buffering', 0: 'ended' };
            const yt = new YT.Player(slot, {
                host: YT_HOST,
                videoId: video.id,
                width: '100%', height: '100%',
                playerVars: {
                    autoplay: 1, controls: 0, rel: 0, modestbranding: 1, iv_load_policy: 3,
                    playsinline: 1, disablekb: 1, fs: 0, cc_load_policy: 0, hl: 'en', mute: 1,
                    origin: location.origin, start: start || undefined,
                },
                events: {
                    onReady: () => resolve({
                        kind: 'youtube',
                        play: () => safe(() => yt.playVideo()),
                        pause: () => safe(() => yt.pauseVideo()),
                        time: () => safe(() => yt.getCurrentTime(), 0) || 0,
                        duration: () => safe(() => yt.getDuration(), 0) || 0,
                        seek: (t) => safe(() => yt.seekTo(t, true)),
                        volume: (v, muted) => safe(() => { yt.setVolume(v); muted ? yt.mute() : yt.unMute(); }),
                        rate: (r) => safe(() => yt.setPlaybackRate(r)),
                        videoId: () => safe(() => yt.getVideoData().video_id, '') || '',
                        destroy: () => safe(() => yt.destroy()),
                    }),
                    onStateChange: (e) => { if (STATES[e.data]) emit(STATES[e.data]); },
                    onError: (e) => emit('error', e.data === 101 || e.data === 150 ? 'blocked' : 'missing'),
                },
            });
        });
    }

    async function fileEngine(slot, video, start, emit) {
        const media = el('video', { playsinline: true, preload: 'auto' });
        slot.replaceWith(media);
        let hls = null;

        const isStream = /\.m3u8(\?|#|$)/i.test(video.url);
        if (isStream && !media.canPlayType('application/vnd.apple.mpegurl')) {
            await new Promise((resolve, reject) => {
                if (window.Hls) return resolve();
                const script = el('script', { src: 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js' });
                script.onload = resolve;
                script.onerror = () => reject(new Error('hls'));
                document.head.append(script);
            });
            hls = new window.Hls();
            hls.loadSource(video.url);
            hls.attachMedia(media);
            hls.on(window.Hls.Events.ERROR, (_, data) => { if (data.fatal) emit('error', 'missing'); });
        } else {
            media.src = video.url;
        }

        media.addEventListener('loadedmetadata', () => { if (start) media.currentTime = start; }, { once: true });
        media.addEventListener('playing', () => emit('playing'));
        media.addEventListener('pause', () => { if (!media.ended) emit('paused'); });
        media.addEventListener('waiting', () => emit('buffering'));
        media.addEventListener('ended', () => emit('ended'));
        media.addEventListener('error', () => emit('error', 'missing'));

        return {
            kind: 'file',
            // אם הדפדפן חוסם הפעלה אוטומטית — נשארים במצב מושהה, והקשה על המסך מפעילה
            play: () => { const p = media.play(); if (p) p.catch(() => emit('paused')); },
            pause: () => media.pause(),
            time: () => media.currentTime || 0,
            duration: () => (Number.isFinite(media.duration) ? media.duration : 0),
            seek: (t) => { media.currentTime = t; },
            volume: (v, muted) => { media.volume = v / 100; media.muted = muted; },
            rate: (r) => { media.playbackRate = r; },
            destroy: () => { if (hls) hls.destroy(); media.removeAttribute('src'); media.load(); },
        };
    }

    /* ============================================================
       נגן
       ============================================================ */
    const Player = (() => {
        const root = $('#player');
        const frame = $('#player-frame');
        const seek = $('#p-seek');
        const vol = $('#p-vol');
        const poster = $('#player-poster');
        const SPEEDS = [1, 1.25, 1.5, 2, 0.75];
        const AD_STALL_MS = 1000;
        const DURATIONS_KEY = 'vfm:durations';
        const durations = readJSON(DURATIONS_KEY, {});
        const debug = new URLSearchParams(location.search).has('debug') ? root.appendChild(el('pre', { class: 'player__debug', dir: 'ltr' })) : null;

        let engine = null;      // מנוע הניגון הפעיל (null בהטמעה רגילה)
        let current = null;     // הסרטון הנוכחי
        let status = 'idle';
        let ticker = 0, idleTimer = 0, watchdog = 0, pauseTimer = 0, countdown = 0;
        let seeking = false, hasPlayed = false, lastSave = 0, speed = 1;
        let lastTime = 0, stalledFor = 0, adMode = false;
        let guard = false, guardSince = 0, startAt = 0, coveredSince = 0;

        const setClass = (name, on) => root.classList.toggle(name, !!on);

        function setPoster(img, video) {
            const url = posterUrl(video);
            img.hidden = !url;
            if (url) img.src = url; else img.removeAttribute('src');
        }

        function open(video, { push = true } = {}) {
            if (!video) return;
            teardown();
            current = video;
            hasPlayed = false;
            status = 'loading';

            $('#p-title').textContent = video.title;
            $('#p-sub').textContent = [video.category, video.channel].filter(Boolean).join(' · ');
            setPoster(poster, video);
            $('#player-end').hidden = true;
            $('#player-error').hidden = true;
            $('#p-next').hidden = !nextOf(video);
            root.className = 'player is-loading';
            root.hidden = false;
            document.body.classList.add('locked');
            setSeekUI(0, 0);
            wake();

            if (push) history.pushState({ player: video.id }, '', `#v=${video.id}`);

            const source = sourceOf(video);
            if (source !== 'youtube' && source !== 'file') { openEmbed(embedUrl(video), video); return; }

            const resume = progressOf(video.id);
            const slot = el('div');
            frame.replaceChildren(slot);
            const create = source === 'file' ? fileEngine : youtubeEngine;

            create(slot, video, resume ? Math.floor(resume.t) : 0, (event, detail) => {
                if (current === video) onEngineEvent(event, detail);
            }).then((created) => {
                if (current !== video) { created.destroy(); return; }
                engine = created;
                setClass('is-native', engine.kind === 'file');
                // יוטיוב מתחיל מושתק ומכוסה, ונחשף רק כשמוודאים שהסרטון עצמו מתנגן
                guard = engine.kind === 'youtube';
                guardSince = Date.now();
                startAt = resume ? Math.floor(resume.t) : 0;
                setClass('is-guard', guard);
                engine.volume(prefs.volume, prefs.muted || guard);
                syncVolumeUI();
                engine.play();
                ticker = setInterval(tick, 250);
                // יוטיוב: אם הדפדפן חסם הפעלה אוטומטית, נותנים להקיש ישירות על הנגן
                if (engine.kind === 'youtube') {
                    watchdog = setTimeout(() => { if (!hasPlayed) { setClass('is-direct', true); setClass('is-loading', false); } }, 3500);
                }
            }).catch(() => {
                if (current !== video) return;
                if (source === 'youtube') {
                    // ה-API של יוטיוב חסום — נגן בסיסי כגיבוי
                    openEmbed(`${YT_HOST}/embed/${video.id}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`, video);
                } else {
                    onEngineEvent('error', 'missing');
                }
            });
        }

        // הטמעה במסגרת מבודדת: בלי חלונות קופצים ובלי ניווט של הדף החוצה
        function openEmbed(url, video) {
            frame.replaceChildren(el('iframe', {
                src: url, title: video.title,
                sandbox: 'allow-scripts allow-same-origin allow-presentation allow-forms',
                allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
                allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
            }));
            status = 'embed';
            root.className = 'player is-embed';
        }

        function onEngineEvent(event, detail) {
            clearTimeout(pauseTimer);
            if (event === 'error') return showError(detail);
            if (event === 'playing') {
                status = 'playing';
                hasPlayed = true;
                clearTimeout(watchdog);
                root.classList.remove('is-loading', 'is-paused', 'is-direct', 'is-ended');
                setClass('is-playing', true);
                setClass('has-played', true);
                $('#player-end').hidden = true;
                wake();
            } else if (event === 'buffering') {
                setClass('is-loading', true);
            } else if (event === 'paused') {
                // השהיה קצרה: דילוג בזמן יוצר PAUSED רגעי שלא צריך להציג
                pauseTimer = setTimeout(() => {
                    status = 'paused';
                    root.classList.remove('is-playing', 'is-loading');
                    setClass('is-paused', true);
                    save();
                }, 180);
            } else if (event === 'ended') {
                // סוף של פרסומת איננו סוף הסרטון
                if (engine && engine.kind === 'youtube' && (guard || adMode || engine.duration() - engine.time() > 3)) return;
                status = 'ended';
                root.classList.remove('is-playing', 'is-loading', 'is-paused');
                setClass('is-ended', true);
                delete progress[current.id];
                writeJSON(PROGRESS_KEY, progress);
                showEnd();
            }
        }

        function showError(kind) {
            clearTimeout(watchdog);
            status = 'error';
            root.className = 'player has-error';
            const source = sourceOf(current);
            $('#player-error-text').textContent = kind === 'blocked'
                ? 'בעל הסרטון לא מאפשר להטמיע אותו באתרים אחרים.'
                : 'ייתכן שהסרטון הוסר או שהקישור שגוי.';
            const link = $('#player-error-link');
            link.hidden = source !== 'youtube' && source !== 'file';
            link.href = source === 'youtube' ? `https://www.youtube.com/watch?v=${current.id}` : current.url || '#';
            link.textContent = source === 'youtube' ? 'פתיחה ביוטיוב' : 'פתיחת הקובץ';
            $('#player-error').hidden = false;
        }

        function tick() {
            if (!engine) return;
            const t = engine.time();
            const d = engine.duration();
            if (!seeking) setSeekUI(t, d);
            watchForAd(t);
            if (status === 'playing' && !adMode && !guard && Date.now() - lastSave > 5000) save();
        }

        /* ---------- מגן פרסומות (יוטיוב) ----------
           דף אינטרנט לא יכול לדלג על פרסומת בתוך הנגן של יוטיוב, אבל יכול להשתיק ולהסתיר אותה.
           יוטיוב לא מדווח על פרסומות, אז מזהים אותן לפי מה שהנגן כן מדווח:
           מזהה סרטון אחר, אורך אחר מהאורך הידוע של הסרטון, או שעון שלא מתקדם בזמן "ניגון".
           בתחילת הצפייה הנגן נשאר מושתק ומכוסה עד שמוודאים שהסרטון עצמו מתנגן. */
        function watchForAd(t) {
            if (!engine || engine.kind !== 'youtube') return;
            const d = engine.duration();
            const id = engine.videoId();
            const known = durations[current.id];
            const foreign = !!id && id !== current.id;
            const wrongLength = !!known && !!d && d < known - 2; // אורך שגדל הוא שידור חי, לא פרסומת
            const advancing = Math.abs(t - lastTime) > 0.01;
            const playing = status === 'playing' && !root.classList.contains('is-loading');
            if (debug) debug.textContent = `state=${status} t=${t.toFixed(1)} d=${Math.round(d)} known=${known || '-'} id=${id || '-'}\nguard=${guard} ad=${adMode} foreign=${foreign} wrongLength=${wrongLength} stalled=${stalledFor}`;

            if (!seeking) stalledFor = playing && !advancing ? stalledFor + 250 : 0;
            lastTime = t;
            const suspicious = foreign || wrongLength || stalledFor >= AD_STALL_MS;

            if (guard) {
                const nearStart = t > startAt + 0.4 && (startAt === 0 || t > startAt - 1);
                if (playing && advancing && !foreign && !wrongLength && nearStart) {
                    guard = false;
                    if (d && !known) { durations[current.id] = Math.round(d); writeJSON(DURATIONS_KEY, durations); }
                    uncover();
                } else if (Date.now() - guardSince > 1500 && (advancing || status === 'playing' || foreign)) {
                    // משהו מתנגן אבל זה לא הסרטון עצמו — פרסומת פתיחה.
                    // (בנייד יוטיוב מדווח בזמן פרסומת על שעון שמתקדם בלי מצב "ניגון")
                    setClass('is-ad', true);
                }
            } else if (suspicious && !adMode && status !== 'paused') {
                adMode = true;
                coveredSince = Date.now();
                engine.volume(prefs.volume, true);
                setClass('is-ad', true);
            } else if (adMode && !suspicious && playing && advancing) {
                uncover();
            }

            // שסתום ביטחון: אם האורך השמור שגוי, לא משאירים את הסרטון מכוסה לנצח
            if ((guard || adMode) && wrongLength && !foreign && playing && advancing) {
                coveredSince = coveredSince || guardSince;
                if (Date.now() - coveredSince > 120000) {
                    durations[current.id] = Math.round(d);
                    writeJSON(DURATIONS_KEY, durations);
                    guard = false;
                    uncover();
                }
            }
        }

        function uncover() {
            adMode = false;
            coveredSince = 0;
            stalledFor = 0;
            root.classList.remove('is-ad', 'is-guard');
            if (engine) engine.volume(prefs.volume, prefs.muted);
        }

        function setSeekUI(t, d) {
            const ratio = d ? Math.min(1, t / d) : 0;
            seek.value = Math.round(ratio * 1000);
            seek.style.setProperty('--p', `${ratio * 100}%`);
            $('#p-cur').textContent = formatTime(t);
            $('#p-dur').textContent = formatTime(d);
        }

        function save() {
            if (!engine || !current || !hasPlayed || guard || adMode) return;
            const t = engine.time();
            const d = engine.duration();
            if (!d) return;
            lastSave = Date.now();
            if (t / d >= 0.95) delete progress[current.id];
            else progress[current.id] = { t: Math.floor(t), d: Math.floor(d), at: Date.now() };
            writeJSON(PROGRESS_KEY, progress);
        }

        /* ---------- פעולות ---------- */
        function toggle() {
            if (!engine) return;
            if (status === 'playing') engine.pause(); else engine.play();
            wake();
        }
        function jump(delta) {
            if (!engine) return;
            const d = engine.duration();
            const t = Math.max(0, Math.min(d || Infinity, engine.time() + delta));
            engine.seek(t);
            setSeekUI(t, d);
            wake();
        }
        function applyVolume() {
            if (engine) engine.volume(prefs.volume, prefs.muted || adMode || guard);
            writeJSON(PREFS_KEY, prefs);
            syncVolumeUI();
            wake();
        }
        function setVolume(v) {
            prefs.volume = Math.max(0, Math.min(100, Math.round(v)));
            prefs.muted = prefs.volume === 0;
            applyVolume();
        }
        function toggleMute() {
            prefs.muted = !prefs.muted;
            if (!prefs.muted && prefs.volume === 0) prefs.volume = 60;
            applyVolume();
        }
        function syncVolumeUI() {
            const v = prefs.muted ? 0 : prefs.volume;
            vol.value = v;
            vol.style.setProperty('--p', `${v}%`);
            setClass('is-muted', v === 0);
        }
        function cycleSpeed() {
            if (!engine) return;
            speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] || 1;
            engine.rate(speed);
            $('#p-speed').textContent = `${speed}×`;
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
                setPoster($('#end-thumb'), next);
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
            save();
            open(next, { push: false });
            replaceHash(next.id);
        }

        function replay() {
            if (!engine) return;
            clearInterval(countdown);
            $('#player-end').hidden = true;
            root.classList.remove('is-ended');
            setClass('is-loading', true);
            engine.seek(0);
            engine.play();
        }

        /* ---------- סגירה ---------- */
        function teardown() {
            save();
            clearInterval(ticker); clearInterval(countdown);
            clearTimeout(idleTimer); clearTimeout(watchdog); clearTimeout(pauseTimer);
            adMode = false; guard = false; coveredSince = 0; stalledFor = 0; lastTime = 0; speed = 1;
            if (engine) { engine.destroy(); engine = null; }
            frame.replaceChildren();
            status = 'idle';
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
            if (!engine) return;
            seeking = true;
            const ratio = seek.value / 1000;
            seek.style.setProperty('--p', `${ratio * 100}%`);
            $('#p-cur').textContent = formatTime(ratio * engine.duration());
            wake();
        });
        seek.addEventListener('change', () => {
            if (engine) engine.seek((seek.value / 1000) * engine.duration());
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
        window.addEventListener('pagehide', save);
        document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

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
            const match = location.hash.match(/^#v=([\w-]+)$/);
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
