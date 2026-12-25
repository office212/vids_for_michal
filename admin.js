(() => {
    'use strict';

    /* ============================================================
       עזרים
       ============================================================ */
    const $ = (sel, root = document) => root.querySelector(sel);
    const TOKEN_KEY = 'vfm:admin:token';
    const CONFIG_KEY = 'vfm:admin:config';
    const API = 'https://api.github.com';

    const ICONS = {
        grip: '<svg viewBox="0 0 24 24"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="2.6"/></svg>',
        up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
        down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
        edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>',
        play: '<svg viewBox="0 0 24 24"><path class="fill" d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>',
        trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    };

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

    const store = {
        get(key, fallback = null) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
        set(key, value) { try { localStorage.setItem(key, value); } catch { /* אחסון חסום */ } },
        remove(key) { try { localStorage.removeItem(key); } catch { /* אחסון חסום */ } },
    };

    function toBase64(text) {
        const bytes = new TextEncoder().encode(text);
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(binary);
    }
    function fromBase64(b64) {
        const binary = atob(b64.replace(/\s/g, ''));
        return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    }

    function toast(message, { type = '', action, href, timeout = 5000 } = {}) {
        const node = el('div', { class: `toast${type ? ` toast--${type}` : ''}` }, el('span', {}, message));
        if (action) node.append(el('button', { onclick: () => { action.run(); node.remove(); } }, action.label));
        if (href) node.append(el('a', { href: href.url, target: '_blank', rel: 'noopener' }, href.label));
        $('#toasts').append(node);
        setTimeout(() => node.remove(), timeout);
    }

    /* ============================================================
       זיהוי מקורות וידאו
       ============================================================ */
    const SOURCE_LABELS = { youtube: 'YouTube', vimeo: 'Vimeo', drive: 'Google Drive', file: 'קובץ וידאו', embed: 'הטמעה' };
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

    function posterUrl(video) {
        if (isHttps(video.thumb)) return video.thumb;
        if (sourceOf(video) === 'youtube') return `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`;
        if (sourceOf(video) === 'drive') return `https://drive.google.com/thumbnail?id=${video.ref}&sz=w640`;
        return '';
    }

    function hash(text) {
        let h = 5381;
        for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
        return h.toString(36);
    }

    // מקבל קישור (או קוד הטמעה) ומחזיר את פרטי המקור, או null
    function parseSource(input) {
        let text = String(input || '').trim();
        const iframe = text.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
        const fromEmbedCode = !!iframe;
        if (iframe) text = iframe[1].replace(/&amp;/g, '&');
        if (/^[\w-]{11}$/.test(text)) return { source: 'youtube', id: text };

        let url;
        try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
        if (!/\./.test(url.hostname)) return null;
        url.protocol = 'https:';
        const host = url.hostname.replace(/^(www|m|music)\./, '');
        const path = url.pathname;

        if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
            let id = null;
            if (host === 'youtu.be') id = path.split('/')[1];
            else if (path === '/watch') id = url.searchParams.get('v');
            else { const m = path.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/); if (m) id = m[1]; }
            return id && /^[\w-]{11}$/.test(id) ? { source: 'youtube', id } : null;
        }

        if (host === 'vimeo.com' || host === 'player.vimeo.com') {
            const m = path.match(/^\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d+)(?:\/(\w+))?/);
            if (!m) return null;
            const key = m[2] || url.searchParams.get('h');
            const ref = key && /^\w+$/.test(key) ? `${m[1]}:${key}` : m[1];
            return { source: 'vimeo', id: `vimeo-${m[1]}`, ref, pageUrl: `https://vimeo.com/${m[1]}${key ? `/${key}` : ''}` };
        }

        if (host === 'drive.google.com' || host === 'docs.google.com') {
            const m = path.match(/\/file\/d\/([\w-]{10,})/);
            const ref = m ? m[1] : url.searchParams.get('id');
            return ref && /^[\w-]{10,}$/.test(ref) ? { source: 'drive', id: `drive-${ref}`.slice(0, 80), ref } : null;
        }

        if (host === 'dropbox.com') {
            url.hostname = 'www.dropbox.com';
            url.searchParams.delete('dl');
            url.searchParams.set('raw', '1');
            return { source: 'file', id: `file-${hash(url.href)}`, url: url.href };
        }

        if (!isHttps(url.href)) return null;
        const isFile = /\.(mp4|m4v|webm|ogv|ogg|mov|m3u8)$/i.test(path);
        if (isFile) return { source: 'file', id: `file-${hash(url.href)}`, url: url.href };
        return { source: 'embed', id: `embed-${hash(url.href)}`, url: url.href, uncertain: !fromEmbedCode };
    }

    async function fetchMeta(entry) {
        let endpoint;
        if (entry.source === 'youtube') {
            endpoint = `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${entry.id}`)}`;
        } else if (entry.source === 'vimeo') {
            endpoint = `https://vimeo.com/api/oembed.json?width=1280&url=${encodeURIComponent(entry.pageUrl)}`;
        } else {
            return null;
        }
        const res = await fetch(endpoint, { referrerPolicy: 'no-referrer' });
        if (res.status === 404 || res.status === 403) return { missing: true };
        if (!res.ok) throw new Error('meta');
        const data = await res.json();
        if (data.error || !data.title) return { missing: true };
        return { title: data.title, channel: data.author_name || '', thumb: entry.source === 'vimeo' ? data.thumbnail_url || '' : '' };
    }

    function titleFromUrl(url) {
        try {
            const name = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() || '');
            return name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').trim();
        } catch { return ''; }
    }

    // תמונה לסרטון, או רקע מעוצב כשאין
    function posterNode(video) {
        const blank = () => el('div', { class: 'ph' }, el('span', { class: 'ph__glyph', html: ICONS.play }));
        const url = posterUrl(video);
        if (!url) return blank();
        const img = el('img', { alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
        img.addEventListener('error', () => img.replaceWith(blank()));
        img.src = url;
        return img;
    }

    /* ============================================================
       הגדרות וחיבור
       ============================================================ */
    function defaultConfig() {
        const config = { owner: 'office212', repo: 'vids_for_michal', branch: 'main', path: 'videos.json' };
        const host = location.hostname.match(/^([\w-]+)\.github\.io$/);
        if (host) {
            config.owner = host[1];
            const first = location.pathname.split('/').filter(Boolean)[0];
            config.repo = first && !first.endsWith('.html') ? first : `${host[1]}.github.io`;
        }
        return config;
    }

    let config = defaultConfig();
    try { Object.assign(config, JSON.parse(store.get(CONFIG_KEY) || '{}')); } catch { /* הגדרות פגומות */ }
    let token = store.get(TOKEN_KEY, '');

    const contentsUrl = () =>
        `${API}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${config.path.split('/').map(encodeURIComponent).join('/')}`;

    async function gh(url, options = {}) {
        const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(options.headers || {}) };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(url, { ...options, headers, cache: 'no-store', referrerPolicy: 'no-referrer' });
        let body = null;
        try { body = await res.json(); } catch { /* ללא גוף */ }
        if (!res.ok) {
            const error = new Error((body && body.message) || `HTTP ${res.status}`);
            error.status = res.status;
            throw error;
        }
        return body;
    }

    /* ============================================================
       מצב
       ============================================================ */
    let draft = [];        // הרשימה כפי שהיא נערכת כרגע
    let baseline = '[]';   // הרשימה שפורסמה (מסודרת כמחרוזת)
    let sha = null;        // גרסת הקובץ ב-GitHub
    let pending = null;    // סרטון בתצוגה מקדימה
    let editing = null;
    let busy = false;

    const FIELDS = ['id', 'source', 'ref', 'url', 'title', 'channel', 'category', 'description', 'thumb', 'addedAt'];
    function clean(video) {
        const out = {};
        for (const key of FIELDS) {
            const value = typeof video[key] === 'string' ? video[key].trim() : video[key];
            if (value) out[key] = value;
        }
        return out;
    }
    const serialize = (list) => `${JSON.stringify(list.map(clean), null, 4)}\n`;
    const isDirty = () => serialize(draft) !== baseline;

    function normalize(data) {
        const list = Array.isArray(data) ? data : (data && data.videos) || [];
        const seen = new Set();
        return list.filter((v) => isValid(v) && !seen.has(v.id) && seen.add(v.id)).map(clean);
    }

    async function loadPublished() {
        try {
            const file = await gh(`${contentsUrl()}?ref=${encodeURIComponent(config.branch)}&t=${Date.now()}`);
            sha = file.sha;
            return normalize(JSON.parse(fromBase64(file.content)));
        } catch (err) {
            if (err.status === 401) throw err;
            if (err.status === 404) { sha = null; if (token) return []; }
            // גיבוי: הקובץ כפי שהוא מוגש באתר
            const res = await fetch(`videos.json?t=${Date.now()}`, { cache: 'no-store' });
            if (!res.ok) throw err;
            sha = null;
            return normalize(await res.json());
        }
    }

    async function refresh() {
        const list = await loadPublished();
        draft = list;
        baseline = serialize(list);
        render();
    }

    /* ============================================================
       רינדור
       ============================================================ */
    function renderConnection() {
        const on = !!token;
        $('#conn').classList.toggle('is-on', on);
        $('#conn-text').textContent = on ? `מחובר · ${config.owner}/${config.repo}` : 'לא מחובר';
        $('#connect-panel').hidden = on;
        $('#repo-name-hint').textContent = `${config.owner}/${config.repo}`;
        $('#disconnect-btn').hidden = !on;
    }

    function render() {
        renderConnection();

        const published = new Set(JSON.parse(baseline).map((v) => v.id));
        const list = $('#vlist');
        list.replaceChildren(...draft.map((video, index) => item(video, index, !published.has(video.id))));
        $('#list-empty').hidden = draft.length > 0;
        $('#count').textContent = draft.length || '';

        const categories = [...new Set(draft.map((v) => v.category).filter(Boolean))];
        $('#category-list').replaceChildren(...categories.map((c) => el('option', { value: c })));

        renderPublishBar(published);
    }

    function renderPublishBar(published) {
        const dirty = isDirty();
        $('#publish-bar').hidden = !dirty;
        if (!dirty) return;
        const ids = new Set(draft.map((v) => v.id));
        const added = draft.filter((v) => !published.has(v.id)).length;
        const removed = [...published].filter((id) => !ids.has(id)).length;
        const parts = [];
        if (added) parts.push(added === 1 ? 'סרטון חדש אחד' : `${added} סרטונים חדשים`);
        if (removed) parts.push(removed === 1 ? 'סרטון אחד הוסר' : `${removed} סרטונים הוסרו`);
        if (!parts.length) parts.push('עודכנו פרטים או סדר');
        $('#publish-sub').textContent = parts.join(' · ');
        $('#publish-btn').hidden = !token;
        $('#publish-btn').disabled = busy;
        $('#publish-btn').textContent = busy ? 'מפרסם…' : 'פרסום לאתר';
    }

    function item(video, index, isNewDraft) {
        const node = el('li', { class: `vitem${isNewDraft ? ' is-new' : ''}`, draggable: 'true', 'data-index': index },
            el('span', { class: 'vitem__handle', html: ICONS.grip, title: 'גרירה לשינוי סדר' }),
            el('div', { class: 'vitem__thumb' },
                posterNode(video),
                el('span', { class: 'vitem__pos' }, index + 1)),
            el('div', { class: 'vitem__info' },
                el('div', { class: 'vitem__title', dir: 'auto' }, video.title || 'ללא כותרת'),
                el('div', { class: 'vitem__meta' },
                    index === 0 ? el('span', { class: 'tag tag--feat' }, 'מוצג בראש האתר') : null,
                    isNewDraft ? el('span', { class: 'tag tag--draft' }, 'טרם פורסם') : null,
                    sourceOf(video) !== 'youtube' ? el('span', { class: 'tag tag--src' }, SOURCE_LABELS[sourceOf(video)]) : null,
                    video.category ? el('span', { class: 'tag' }, video.category) : null,
                    video.channel ? el('span', { dir: 'auto' }, video.channel) : null)),
            el('div', { class: 'vitem__actions' },
                el('button', { class: 'icon-btn', html: ICONS.up, title: 'למעלה', 'aria-label': 'הזזה למעלה', disabled: index === 0, onclick: () => move(index, index - 1) }),
                el('button', { class: 'icon-btn', html: ICONS.down, title: 'למטה', 'aria-label': 'הזזה למטה', disabled: index === draft.length - 1, onclick: () => move(index, index + 1) }),
                el('button', { class: 'icon-btn', html: ICONS.edit, title: 'עריכה', 'aria-label': 'עריכה', onclick: () => openEdit(index) }),
                el('button', { class: 'btn btn--danger btn--sm vitem__remove', html: ICONS.trash, title: 'הסרת הסרטון מהאתר', 'aria-label': `הסרת הסרטון ${video.title || ''}`.trim(), onclick: () => remove(index) }, 'הסרה'))
        );

        node.addEventListener('dragstart', (e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(index));
            dragFrom = index;
            requestAnimationFrame(() => node.classList.add('is-dragging'));
        });
        node.addEventListener('dragend', () => { dragFrom = null; node.classList.remove('is-dragging'); });
        node.addEventListener('dragover', (e) => { if (dragFrom == null) return; e.preventDefault(); node.classList.add('is-over'); });
        node.addEventListener('dragleave', () => node.classList.remove('is-over'));
        node.addEventListener('drop', (e) => {
            e.preventDefault();
            node.classList.remove('is-over');
            if (dragFrom != null && dragFrom !== index) move(dragFrom, index);
        });
        return node;
    }
    let dragFrom = null;

    /* ============================================================
       פעולות על הרשימה
       ============================================================ */
    function move(from, to) {
        if (to < 0 || to >= draft.length) return;
        const [video] = draft.splice(from, 1);
        draft.splice(to, 0, video);
        render();
    }

    function remove(index) {
        const [video] = draft.splice(index, 1);
        render();
        // סרטון שטרם פורסם לא נמצא באתר, ולכן אין מה לפרסם כדי להסיר אותו
        const live = JSON.parse(baseline).some((v) => v.id === video.id);
        const next = !live ? '' : token ? ' לחצו "פרסום לאתר" כדי להסיר אותו גם מהאתר.' : ' כדי להסיר אותו גם מהאתר צריך להתחבר ולפרסם.';
        toast(`הסרטון הוסר מהרשימה.${next}`, { timeout: 8000, action: { label: 'ביטול', run: () => { draft.splice(Math.min(index, draft.length), 0, video); render(); } } });
    }

    function openEdit(index) {
        editing = index;
        const video = draft[index];
        $('#edit-title').value = video.title || '';
        $('#edit-category').value = video.category || '';
        $('#edit-channel').value = video.channel || '';
        $('#edit-desc').value = video.description || '';
        $('#edit-thumb').value = video.thumb || '';
        $('#edit-dialog').showModal();
    }

    $('#edit-form').addEventListener('submit', () => {
        if (editing == null) return;
        draft[editing] = clean({
            ...draft[editing],
            title: $('#edit-title').value,
            category: $('#edit-category').value,
            channel: $('#edit-channel').value,
            description: $('#edit-desc').value,
            thumb: isHttps($('#edit-thumb').value.trim()) ? $('#edit-thumb').value.trim() : '',
        });
        editing = null;
        render();
    });
    $('#edit-cancel').addEventListener('click', () => $('#edit-dialog').close());

    /* ============================================================
       הוספת סרטון
       ============================================================ */
    const addMsg = (text, info) => {
        const node = $('#add-msg');
        node.textContent = text || '';
        node.classList.toggle('is-info', !!info);
    };

    function resetAdd() {
        pending = null;
        $('#add-form').reset();
        $('#preview').hidden = true;
        addMsg('');
    }

    let lookupSeq = 0, lookupTimer = 0;
    function onUrlInput() {
        clearTimeout(lookupTimer);
        lookupTimer = setTimeout(lookup, 200);
    }

    const hidePreview = (message) => { $('#preview').hidden = true; pending = null; addMsg(message); };

    function showPreviewThumb() {
        const video = { ...pending, thumb: $('#thumb-input').value.trim() };
        $('#preview-thumb').replaceChildren(posterNode(video));
    }

    async function lookup() {
        const raw = $('#url-input').value.trim();
        const seq = ++lookupSeq;
        if (!raw) return hidePreview('');

        const entry = parseSource(raw);
        if (!entry) return hidePreview('לא זיהינו כאן קישור לסרטון. אפשר להדביק קישור מיוטיוב, Vimeo, Google Drive, Dropbox, קישור ישיר לקובץ וידאו, או קוד הטמעה.');
        if (draft.some((v) => v.id === entry.id)) return hidePreview('הסרטון הזה כבר נמצא ברשימה.');
        if (pending && pending.id === entry.id) return;

        pending = entry;
        $('#add-form').querySelectorAll('#title-input, #channel-input, #thumb-input').forEach((input) => { input.value = ''; });
        $('#thumb-field').hidden = entry.source === 'youtube';
        $('#source-note').textContent = {
            youtube: 'YouTube · פרסומות של יוטיוב מושתקות ומוסתרות, אך לא ניתן לדלג עליהן',
            vimeo: 'Vimeo · ללא פרסומות',
            drive: 'Google Drive · ללא פרסומות. ודאו שהקובץ משותף ל"כל מי שיש לו את הקישור"',
            file: 'קובץ וידאו ישיר · ללא פרסומות, עם הנגן המלא של האתר',
            embed: entry.uncertain
                ? 'הטמעה כללית · ודאו שזה קישור הטמעה (embed) ולא עמוד רגיל, אחרת הסרטון לא ייטען'
                : 'הטמעה כללית · חלונות קופצים וניווט החוצה חסומים',
        }[entry.source];
        if (entry.source === 'file' || entry.source === 'embed') $('#title-input').value = titleFromUrl(entry.url);
        showPreviewThumb();
        $('#preview').hidden = false;
        addMsg('');

        if (entry.source === 'youtube' || entry.source === 'vimeo') {
            addMsg('מאתר את פרטי הסרטון…', true);
            try {
                const meta = await fetchMeta(entry);
                if (seq !== lookupSeq) return;
                if (!meta || meta.missing) {
                    addMsg('לא הצלחנו למצוא את הסרטון. ודאו שהוא ציבורי ושמותר להטמיע אותו, או מלאו את הכותרת ידנית.');
                } else {
                    if (!$('#title-input').value) $('#title-input').value = meta.title;
                    if (!$('#channel-input').value) $('#channel-input').value = meta.channel;
                    if (meta.thumb && !$('#thumb-input').value) { $('#thumb-input').value = meta.thumb; showPreviewThumb(); }
                    addMsg('');
                }
            } catch {
                if (seq === lookupSeq) addMsg('לא ניתן היה להביא את הכותרת אוטומטית — אפשר להקליד אותה.', true);
            }
        }
        $('#title-input').focus();
    }

    $('#thumb-input').addEventListener('change', () => { if (pending) showPreviewThumb(); });
    $('#url-input').addEventListener('input', onUrlInput);
    $('#url-input').addEventListener('paste', () => setTimeout(lookup, 0));
    $('#cancel-add').addEventListener('click', resetAdd);

    if (navigator.clipboard && navigator.clipboard.readText) {
        $('#paste-btn').addEventListener('click', async () => {
            try {
                $('#url-input').value = await navigator.clipboard.readText();
                lookup();
            } catch {
                $('#url-input').focus();
                addMsg('הדפדפן לא אישר גישה ללוח — הדביקו ידנית בשדה.', true);
            }
        });
    } else {
        $('#paste-btn').hidden = true;
    }

    $('#add-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!pending) { lookup(); return; }
        const title = $('#title-input').value.trim();
        if (!title) { addMsg('צריך כותרת לסרטון.'); $('#title-input').focus(); return; }

        const thumbUrl = $('#thumb-input').value.trim();
        if (thumbUrl && !isHttps(thumbUrl)) { addMsg('קישור התמונה צריך להתחיל ב־https://'); $('#thumb-input').focus(); return; }
        const video = clean({
            id: pending.id,
            source: pending.source === 'youtube' ? '' : pending.source,
            ref: pending.ref,
            url: pending.url,
            thumb: thumbUrl,
            title,
            channel: $('#channel-input').value,
            category: $('#category-input').value,
            description: $('#desc-input').value,
            addedAt: new Date().toISOString().slice(0, 10),
        });
        if ($('#top-input').checked) draft.unshift(video); else draft.push(video);
        resetAdd();
        render();
        toast(token ? 'נוסף לרשימה. לחצו "פרסום לאתר" כדי להעלות.' : 'נוסף לרשימה.', { type: 'ok' });
        $('#url-input').focus();
    });

    /* ============================================================
       פרסום
       ============================================================ */
    async function publish() {
        if (busy || !token) return;
        busy = true;
        render();
        const content = serialize(draft);
        try {
            let result;
            try {
                result = await put(content);
            } catch (err) {
                if (err.status !== 409 && err.status !== 422) throw err;
                // הקובץ השתנה מאז שנטען — בודקים מה יש שם עכשיו
                const file = await gh(`${contentsUrl()}?ref=${encodeURIComponent(config.branch)}&t=${Date.now()}`);
                const remote = serialize(normalize(JSON.parse(fromBase64(file.content))));
                if (remote !== baseline && !confirm('הרשימה באתר השתנתה ממקום אחר מאז שפתחתם את הדף. לדרוס אותה בגרסה שלכם?')) {
                    toast('הפרסום בוטל. רעננו את הדף כדי לראות את הגרסה העדכנית.', { type: 'error' });
                    return;
                }
                sha = file.sha;
                result = await put(content);
            }
            sha = result.content.sha;
            draft = normalize(JSON.parse(content));
            baseline = content;
            toast('פורסם! השינויים יופיעו באתר תוך כדקה.', { type: 'ok', href: { url: './', label: 'לאתר' }, timeout: 9000 });
        } catch (err) {
            toast(explain(err), { type: 'error', timeout: 9000 });
        } finally {
            busy = false;
            render();
        }
    }

    function put(content) {
        return gh(contentsUrl(), {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: 'Update videos from admin page',
                content: toBase64(content),
                branch: config.branch,
                ...(sha ? { sha } : {}),
            }),
        });
    }

    function explain(err) {
        if (err.status === 401) return 'מפתח הגישה לא תקין או שפג תוקפו. התחברו מחדש דרך ההגדרות.';
        if (err.status === 403 || err.status === 404) return 'למפתח אין הרשאת כתיבה למאגר. ודאו ש־Contents מוגדר כ־Read and write.';
        if (err instanceof TypeError) return 'אין חיבור ל־GitHub. בדקו את האינטרנט ונסו שוב.';
        return `הפרסום נכשל: ${err.message}`;
    }

    function download() {
        const blob = new Blob([serialize(draft)], { type: 'application/json' });
        const link = el('a', { href: URL.createObjectURL(blob), download: 'videos.json' });
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    $('#publish-btn').addEventListener('click', publish);
    $('#download-btn').addEventListener('click', download);
    $('#discard-btn').addEventListener('click', () => {
        const backup = draft;
        draft = JSON.parse(baseline);
        render();
        toast('השינויים בוטלו', { action: { label: 'שחזור', run: () => { draft = backup; render(); } } });
    });

    window.addEventListener('beforeunload', (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });

    /* ============================================================
       חיבור / הגדרות
       ============================================================ */
    $('#connect-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = $('#connect-msg');
        const candidate = $('#token-input').value.trim();
        if (!candidate) return;
        const button = $('#connect-btn');
        button.disabled = true;
        msg.textContent = '';
        const previous = token;
        token = candidate;
        try {
            const repo = await gh(`${API}/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`);
            if (repo.permissions && repo.permissions.push === false) {
                throw Object.assign(new Error('read-only'), { status: 403 });
            }
            store.set(TOKEN_KEY, token);
            $('#token-input').value = '';
            const keep = isDirty() ? draft : null;
            await refresh();
            if (keep) { draft = keep; render(); }
            toast('מחובר! מעכשיו אפשר לפרסם ישירות מכאן.', { type: 'ok' });
        } catch (err) {
            token = previous;
            msg.textContent = err.status === 401 ? 'המפתח לא תקין. ודאו שהעתקתם את כולו.'
                : err.status === 403 || err.status === 404 ? `למפתח אין גישה למאגר ${config.owner}/${config.repo}, או שחסרה הרשאת כתיבה.`
                : 'לא הצלחנו להתחבר ל־GitHub. נסו שוב.';
        } finally {
            button.disabled = false;
            renderConnection();
        }
    });

    $('#open-settings').addEventListener('click', () => {
        $('#set-owner').value = config.owner;
        $('#set-repo').value = config.repo;
        $('#set-branch').value = config.branch;
        $('#set-path').value = config.path;
        $('#settings-dialog').showModal();
    });
    $('#settings-cancel').addEventListener('click', () => $('#settings-dialog').close());
    $('#settings-form').addEventListener('submit', () => {
        config = {
            owner: $('#set-owner').value.trim(),
            repo: $('#set-repo').value.trim(),
            branch: $('#set-branch').value.trim() || 'main',
            path: $('#set-path').value.trim().replace(/^\/+/, '') || 'videos.json',
        };
        store.set(CONFIG_KEY, JSON.stringify(config));
        init();
    });
    $('#disconnect-btn').addEventListener('click', () => {
        token = '';
        store.remove(TOKEN_KEY);
        $('#settings-dialog').close();
        renderConnection();
        render();
        toast('התנתקתם. המפתח נמחק מהדפדפן הזה.');
    });

    /* ============================================================
       אתחול
       ============================================================ */
    async function init() {
        renderConnection();
        try {
            await refresh();
        } catch (err) {
            if (err.status === 401) {
                token = '';
                store.remove(TOKEN_KEY);
                toast('מפתח הגישה כבר לא בתוקף — צריך להתחבר מחדש.', { type: 'error', timeout: 9000 });
                return init();
            }
            render();
            toast('לא הצלחנו לטעון את הרשימה הנוכחית. בדקו את החיבור ורעננו.', { type: 'error', timeout: 9000 });
        }
    }

    init();
})();
