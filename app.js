/* =====================================================================
   Jacob's Library Checklist — Interactive State, Tabs, Stars, Wiki Links, Dark Mode
   ===================================================================== */
(function () {
    "use strict";

    var DARK_KEY = "jacobsChecklistDarkMode";
    var STATE_KEY = "jacobsChecklistState_v1";
    var STAR_KEY = "jacobsChecklistStarred";

    var AUTHORS = window.JACOBS_CHECKLIST_AUTHORS || [];
    var WIKI = window.JACOBS_CHECKLIST_WIKI || {};

    // Alphabetical sort (A–Z), accent- and case-insensitive
    function compareAlpha(a, b) {
        return String(a || "").localeCompare(String(b || ""), "en", { sensitivity: "base" });
    }

    // Keep the author grid in A–Z order even if authors are added later
    AUTHORS = AUTHORS.slice().sort(function (a, b) { return compareAlpha(a.name, b.name); });

    var COLLECTION_SLUGS = {
        "egyptian-books": 1, "kabbalah": 1, "biblical-non-canonical": 1, "books-of-solomon": 1,
        "gnostic-gospels": 1, "hermeticism-hermes": 1,
        "alchemy-classics": 1, "books-of-moses": 1, "chaldean-oracles-zoroastrian-texts": 1, "dead-sea-scrolls": 1, "gurdjieff-ouspensky": 1, "rosicrucian-manifestos": 1, "stoics": 1
    };

    function loadState() {
        try {
            var raw = localStorage.getItem(STATE_KEY);
            if (!raw) return { completed: {}, custom: {} };
            var parsed = JSON.parse(raw);
            return {
                completed: parsed && typeof parsed.completed === "object" && parsed.completed ? parsed.completed : {},
                custom: parsed && typeof parsed.custom === "object" && parsed.custom ? parsed.custom : {}
            };
        } catch (e) {
            return { completed: {}, custom: {} };
        }
    }

    function saveState(state) {
        try {
            localStorage.setItem(STATE_KEY, JSON.stringify(state));
        } catch (e) {
            // ignore storage quota errors
        }
    }

    // ===== Stars (priority) =====
    function loadStars() {
        try {
            var raw = localStorage.getItem(STAR_KEY);
            var arr = raw ? JSON.parse(raw) : [];
            return new Set(Array.isArray(arr) ? arr : []);
        } catch (e) {
            return new Set();
        }
    }

    function saveStars(stars) {
        try {
            localStorage.setItem(STAR_KEY, JSON.stringify(Array.from(stars)));
        } catch (e) {}
    }

    function getBooksForAuthor(author, state) {
        var extra = Array.isArray(state.custom[author.slug]) ? state.custom[author.slug] : [];
        // Always return books (including custom additions) in A–Z order
        return author.books.concat(extra).sort(function (a, b) { return compareAlpha(a.title, b.title); });
    }

    function getCompletedSet(slug, state) {
        var arr = Array.isArray(state.completed[slug]) ? state.completed[slug] : [];
        return new Set(arr);
    }

    // ===== Wikipedia links =====
    function wikiArticleUrl(article) {
        return "https://en.wikipedia.org/wiki/" + encodeURIComponent(String(article).replace(/ /g, "_")).replace(/%2F/g, "/").replace(/%3A/g, ":").replace(/%27/g, "'");
    }

    function wikiSearchUrl(query) {
        return "https://en.wikipedia.org/w/index.php?search=" + encodeURIComponent(query);
    }

    function wikiUrlFor(book, author) {
        if (book.wiki) {
            return /^https:\/\/en\.wikipedia\.org\//.test(book.wiki) ? book.wiki : wikiArticleUrl(book.wiki);
        }
        if (WIKI[book.id]) return wikiArticleUrl(WIKI[book.id]);
        var clean = String(book.title || "").replace(/\s*\(Passages\)\s*/i, " ").replace(/\s*\(by [^)]*\)/i, " ").replace(/\s+/g, " ").trim();
        var q = clean;
        if (author && !COLLECTION_SLUGS[author.slug] && clean.toLowerCase().indexOf(author.name.toLowerCase()) === -1) {
            q = clean + " " + author.name;
        }
        return wikiSearchUrl(q);
    }

    // ===== Custom Book Links (default: Wikipedia) =====
    var CUSTOM_LINKS_KEY = "jacobsChecklistCustomLinks";

    function loadCustomLinks() {
        try {
            var raw = localStorage.getItem(CUSTOM_LINKS_KEY);
            var obj = raw ? JSON.parse(raw) : {};
            return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
        } catch (e) { return {}; }
    }

    function saveCustomLinks(map) {
        try { localStorage.setItem(CUSTOM_LINKS_KEY, JSON.stringify(map)); } catch (e) {}
    }

    function customLinkFor(bookId) {
        var map = loadCustomLinks();
        return typeof map[bookId] === "string" && map[bookId].trim() ? map[bookId].trim() : null;
    }

    function normalizeCustomUrl(raw) {
        var t = String(raw || "").trim();
        if (!t) return "";
        if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(t)) t = "https://" + t;
        try {
            var u = new URL(t);
            if (u.protocol !== "http:" && u.protocol !== "https:") return null;
            return u.href;
        } catch (e) {
            return null;
        }
    }

    function setCustomLink(bookId, rawUrl) {
        var map = loadCustomLinks();
        var norm = normalizeCustomUrl(rawUrl);
        if (norm === null) return false;
        if (norm === "") delete map[bookId];
        else map[bookId] = norm;
        saveCustomLinks(map);
        return true;
    }

    function makeTitleLink(book, author) {
        var custom = customLinkFor(book.id);
        var a = document.createElement("a");
        a.className = "book-title-link" + (custom ? " has-custom-link" : "");
        a.href = custom || wikiUrlFor(book, author);
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = book.title;
        a.title = custom ? ("Open custom link: " + custom) : "Open on Wikipedia";
        a.addEventListener("click", function (ev) { ev.stopPropagation(); });
        return a;
    }

    function makeStarButton(book, stars, onChange) {
        var starred = stars.has(book.id);
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "star-toggle" + (starred ? " starred" : "");
        btn.setAttribute("aria-pressed", starred ? "true" : "false");
        btn.setAttribute("aria-label", (starred ? "Unstar " : "Star ") + book.title);
        btn.title = starred ? "Remove star" : "Star to prioritize";
        btn.textContent = starred ? "★" : "☆";
        btn.addEventListener("click", function (ev) {
            ev.stopPropagation();
            if (stars.has(book.id)) stars.delete(book.id);
            else stars.add(book.id);
            saveStars(stars);
            // Newly starred -> end of priority order; unstarred -> removed from it
            var order = loadStarOrder().filter(function (id) { return id !== book.id; });
            if (stars.has(book.id)) order.push(book.id);
            saveStarOrder(order);
            onChange();
        });
        return btn;
    }


    // ===== Keywords (tags) =====
    var KEYWORDS_KEY = "jacobsChecklistKeywords";
    var TAGS_KEY = "jacobsChecklistBookTags";
    var SELECTED_KW_KEY = "jacobsChecklistSelectedKeyword";
    var STARTER_KEYWORD = "Miracles";
    var STARTER_MIRACLE_IDS = [
        "johannes-reuchlin-2", "books-of-moses-4", "books-of-moses-5", "books-of-moses-3",
        "kabbalah-5", "kabbalah-1", "iamblichus-3", "heinrich-cornelius-agrippa-4",
        "books-of-solomon-7", "paracelsus-15", "manly-p-hall-18", "helena-blavatsky-1"
    ];

    function kwKey(s) { return String(s || "").trim().toLowerCase(); }
    function cleanKeyword(s) { return String(s || "").replace(/\s+/g, " ").trim().slice(0, 40); }
    function sortKeywords(list) { return list.slice().sort(compareAlpha); }

    function dedupeKeywords(list) {
        var seen = {};
        var out = [];
        (Array.isArray(list) ? list : []).forEach(function (k) {
            if (typeof k !== "string") return;
            var c = cleanKeyword(k);
            if (!c || seen[kwKey(c)]) return;
            seen[kwKey(c)] = 1;
            out.push(c);
        });
        return sortKeywords(out);
    }

    function saveKeywords(list) {
        try { localStorage.setItem(KEYWORDS_KEY, JSON.stringify(dedupeKeywords(list))); } catch (e) {}
    }

    function saveTags(tags) {
        try { localStorage.setItem(TAGS_KEY, JSON.stringify(tags)); } catch (e) {}
    }

    function loadTags() {
        try {
            var raw = localStorage.getItem(TAGS_KEY);
            var obj = raw ? JSON.parse(raw) : {};
            if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
            var out = {};
            Object.keys(obj).forEach(function (id) {
                if (Array.isArray(obj[id])) out[id] = dedupeKeywords(obj[id]);
            });
            return out;
        } catch (e) {
            return {};
        }
    }

    var SEED_VERSION_KEY = "jacobsChecklistSeedVersion";
    var SEEDS = window.JACOBS_CHECKLIST_SEEDS || null;

    // Versioned seed merge: runs once per seed version, merging built-in keywords
    // and tags into any existing user keywords/tags without overwriting custom ones.
    // Once recorded, deleted keywords stay deleted.
    function seedKeywordsIfFirstVisit() {
        var targetVersion = SEEDS && SEEDS.version ? Number(SEEDS.version) : 1;
        var currentVersion = 0;
        try { currentVersion = Number(localStorage.getItem(SEED_VERSION_KEY) || "0") || 0; } catch (e) { return; }
        if (currentVersion >= targetVersion) return;

        var existingKw = loadKeywords();
        var tags = loadTags();
        var seedKw = (SEEDS && Array.isArray(SEEDS.keywords)) ? SEEDS.keywords : [STARTER_KEYWORD];
        var seedTags = (SEEDS && SEEDS.tags && typeof SEEDS.tags === "object") ? SEEDS.tags : { "Miracles": STARTER_MIRACLE_IDS };

        seedKw.forEach(function (k) {
            if (!findKeyword(existingKw, k)) existingKw.push(k);
        });
        saveKeywords(existingKw);

        Object.keys(seedTags).forEach(function (kw) {
            var real = findKeyword(existingKw, kw) || kw;
            var ids = Array.isArray(seedTags[kw]) ? seedTags[kw] : [];
            ids.forEach(function (id) {
                var list = Array.isArray(tags[id]) ? tags[id] : [];
                if (!list.some(function (x) { return kwKey(x) === kwKey(real); })) list.push(real);
                tags[id] = dedupeKeywords(list);
            });
        });
        saveTags(tags);
        try { localStorage.setItem(SEED_VERSION_KEY, String(targetVersion)); } catch (e) {}
    }

    function loadKeywords() {
        try {
            var raw = localStorage.getItem(KEYWORDS_KEY);
            return dedupeKeywords(raw ? JSON.parse(raw) : []);
        } catch (e) {
            return [];
        }
    }

    function findKeyword(list, name) {
        var k = kwKey(name);
        for (var i = 0; i < list.length; i++) if (kwKey(list[i]) === k) return list[i];
        return null;
    }

    // Returns the stored keyword (existing casing) — creates it if new.
    function ensureKeyword(name) {
        var c = cleanKeyword(name);
        if (!c) return null;
        var list = loadKeywords();
        var existing = findKeyword(list, c);
        if (existing) return existing;
        list.push(c);
        saveKeywords(list);
        return c;
    }

    function tagsForBook(bookId, tags) {
        tags = tags || loadTags();
        var keywords = loadKeywords();
        var list = Array.isArray(tags[bookId]) ? tags[bookId] : [];
        // Only show tags whose keyword still exists, using the keyword's stored casing
        var out = [];
        list.forEach(function (k) {
            var real = findKeyword(keywords, k);
            if (real && !out.some(function (x) { return kwKey(x) === kwKey(real); })) out.push(real);
        });
        return sortKeywords(out);
    }

    function bookHasKeyword(bookId, keyword, tags) {
        var k = kwKey(keyword);
        return tagsForBook(bookId, tags).some(function (t) { return kwKey(t) === k; });
    }

    function setBookKeyword(bookId, keyword, on) {
        var real = on ? ensureKeyword(keyword) : (findKeyword(loadKeywords(), keyword) || cleanKeyword(keyword));
        if (!real) return;
        var tags = loadTags();
        var list = (Array.isArray(tags[bookId]) ? tags[bookId] : []).filter(function (k) { return kwKey(k) !== kwKey(real); });
        if (on) list.push(real);
        if (list.length) tags[bookId] = dedupeKeywords(list);
        else delete tags[bookId];
        saveTags(tags);
    }

    function deleteKeyword(keyword) {
        var k = kwKey(keyword);
        saveKeywords(loadKeywords().filter(function (x) { return kwKey(x) !== k; }));
        var tags = loadTags();
        Object.keys(tags).forEach(function (id) {
            var list = tags[id].filter(function (x) { return kwKey(x) !== k; });
            if (list.length) tags[id] = list; else delete tags[id];
        });
        saveTags(tags);
    }

    function keywordBookCount(keyword, entries) {
        var tags = loadTags();
        return entries.filter(function (en) { return bookHasKeyword(en.book.id, keyword, tags); }).length;
    }

    function getSelectedKeyword() {
        var list = loadKeywords();
        var saved = null;
        try { saved = localStorage.getItem(SELECTED_KW_KEY); } catch (e) {}
        var found = saved ? findKeyword(list, saved) : null;
        if (found) return found;
        var miracles = findKeyword(list, STARTER_KEYWORD);
        return miracles || list[0] || null;
    }

    function setSelectedKeyword(keyword) {
        try {
            if (keyword) localStorage.setItem(SELECTED_KW_KEY, keyword);
            else localStorage.removeItem(SELECTED_KW_KEY);
        } catch (e) {}
    }

    // Every book (curated + custom) across all authors
    function allLibraryEntries(state) {
        state = state || loadState();
        var out = [];
        AUTHORS.forEach(function (a) {
            var doneSet = getCompletedSet(a.slug, state);
            getBooksForAuthor(a, state).forEach(function (b) {
                out.push({ book: b, author: a, complete: doneSet.has(b.id) });
            });
        });
        out.sort(function (x, y) {
            return compareAlpha(x.book.title, y.book.title) || compareAlpha(x.author.name, y.author.name);
        });
        return out;
    }

    // Pages register a refresh callback so tag changes re-render the lists.
    var refreshCurrentPage = function () {};

    // ===== Copy book title to clipboard =====
    function fallbackCopyText(text) {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "0";
        ta.style.left = "0";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        var ok = false;
        try {
            ta.focus();
            ta.select();
            ta.setSelectionRange(0, 99999);
            ok = document.execCommand("copy");
        } catch (e) { ok = false; }
        document.body.removeChild(ta);
        return ok;
    }

    function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false) {
            return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopyText(text); });
        }
        return Promise.resolve(fallbackCopyText(text));
    }

    function makeCopyButton(book) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "copy-title-btn";
        btn.textContent = "\uD83D\uDCCB Copy";
        btn.setAttribute("aria-label", "Copy title " + book.title);
        btn.addEventListener("click", function (ev) {
            ev.stopPropagation();
            ev.preventDefault();
            copyText(String(book.title)).then(function (ok) {
                btn.textContent = ok ? "\u2713 Copied" : "Copy failed";
                btn.classList.toggle("copied", ok);
                btn.classList.toggle("copy-failed", !ok);
                clearTimeout(btn.__copyTimer);
                btn.__copyTimer = setTimeout(function () {
                    btn.textContent = "\uD83D\uDCCB Copy";
                    btn.classList.remove("copied", "copy-failed");
                }, 1500);
            });
        });
        return btn;
    }

    // Keyword chips + "+ Tag" button, placed inside .book-main (never under the checkmark)
    function makeKeywordStrip(book, author, opts) {
        opts = opts || {};
        var strip = document.createElement("div");
        strip.className = "book-keywords";
        tagsForBook(book.id).forEach(function (k) {
            var chip = document.createElement("span");
            chip.className = "kw-chip";
            chip.textContent = "# " + k;
            strip.appendChild(chip);
        });
        var tagBtn = document.createElement("button");
        tagBtn.type = "button";
        tagBtn.className = "tag-open-btn";
        tagBtn.textContent = "+ Tag";
        tagBtn.setAttribute("aria-label", "Edit keywords for " + book.title);
        tagBtn.setAttribute("aria-haspopup", "dialog");
        tagBtn.addEventListener("click", function (ev) {
            ev.stopPropagation();
            openTagModal(book, author);
        });
        strip.appendChild(tagBtn);
        var hasCustom = !!customLinkFor(book.id);
        var linkBtn = document.createElement("button");
        linkBtn.type = "button";
        linkBtn.className = "link-open-btn" + (hasCustom ? " active" : "");
        linkBtn.textContent = hasCustom ? "🔗 Custom" : "🔗 Link";
        linkBtn.setAttribute("aria-label", "Edit link for " + book.title);
        linkBtn.setAttribute("aria-haspopup", "dialog");
        linkBtn.addEventListener("click", function (ev) {
            ev.stopPropagation();
            openTagModal(book, author, { focusLink: true });
        });
        strip.appendChild(linkBtn);
        strip.appendChild(makeCopyButton(book));
        if (opts.removeKeyword) {
            var rm = document.createElement("button");
            rm.type = "button";
            rm.className = "kw-remove-btn";
            rm.textContent = "× Remove #" + opts.removeKeyword;
            rm.setAttribute("aria-label", "Remove keyword " + opts.removeKeyword + " from " + book.title);
            rm.addEventListener("click", function (ev) {
                ev.stopPropagation();
                setBookKeyword(book.id, opts.removeKeyword, false);
                refreshCurrentPage();
            });
            strip.appendChild(rm);
        }
        return strip;
    }

    // ===== Tag Picker bottom sheet =====
    var tagModal = null;
    var tagModalBook = null;
    var tagModalAuthor = null;
    var tagModalReturnFocus = null;

    function buildTagModal() {
        if (tagModal) return tagModal;
        var backdrop = document.createElement("div");
        backdrop.className = "tag-modal-backdrop";
        backdrop.id = "tagModal";
        backdrop.hidden = true;
        backdrop.innerHTML =
            '<div class="tag-modal" role="dialog" aria-modal="true" aria-labelledby="tagModalTitle">' +
              '<div class="tag-modal-handle" aria-hidden="true"></div>' +
              '<p class="tag-modal-kicker">Keywords for</p>' +
              '<h2 id="tagModalTitle" class="tag-modal-title"></h2>' +
              '<p id="tagModalAuthor" class="tag-modal-author"></p>' +
              '<div id="tagModalPills" class="tag-modal-pills" role="group" aria-label="Keywords"></div>' +
              '<form id="tagModalCreateForm" class="kw-create-form">' +
                '<input id="tagModalNewInput" class="search-input" type="text" maxlength="40" placeholder="New keyword &amp; tag (e.g. Alchemy)" aria-label="Create new keyword and tag this book" autocomplete="off">' +
                '<button class="kw-add-btn" type="submit">+ Add</button>' +
              '</form>' +
              '<div class="tag-modal-divider" aria-hidden="true"></div>' +
              '<div class="tag-modal-link-section">' +
                '<div class="tag-modal-link-head">' +
                  '<p class="tag-modal-kicker">Book Link</p>' +
                  '<span id="tagModalLinkStatus" class="link-status-pill">Default: Wikipedia</span>' +
                '</div>' +
                '<form id="tagModalLinkForm" class="kw-create-form">' +
                  '<input id="tagModalLinkInput" class="search-input" type="text" inputmode="url" placeholder="https://... (blank = Wikipedia)" aria-label="Custom URL for this book" autocomplete="off">' +
                  '<button class="kw-add-btn" type="submit">Save</button>' +
                '</form>' +
                '<div class="tag-modal-link-foot">' +
                  '<button id="tagModalLinkReset" class="link-reset-btn" type="button" hidden>Reset to Wikipedia</button>' +
                  '<span id="tagModalLinkMsg" class="link-status-msg" aria-live="polite"></span>' +
                '</div>' +
              '</div>' +
              '<button id="tagModalDone" class="tag-modal-done" type="button">Done</button>' +
            '</div>';
        document.body.appendChild(backdrop);
        tagModal = backdrop;
        backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closeTagModal(); });
        backdrop.querySelector("#tagModalDone").addEventListener("click", closeTagModal);
        backdrop.querySelector("#tagModalCreateForm").addEventListener("submit", function (e) {
            e.preventDefault();
            var input = backdrop.querySelector("#tagModalNewInput");
            var name = cleanKeyword(input.value);
            if (!name || !tagModalBook) return;
            var real = ensureKeyword(name);
            setBookKeyword(tagModalBook.id, real, true);
            input.value = "";
            renderTagModalPills();
            refreshCurrentPage();
        });
        backdrop.querySelector("#tagModalLinkForm").addEventListener("submit", function (e) {
            e.preventDefault();
            if (!tagModalBook) return;
            var inp = backdrop.querySelector("#tagModalLinkInput");
            var msg = backdrop.querySelector("#tagModalLinkMsg");
            var ok = setCustomLink(tagModalBook.id, inp.value);
            if (!ok) {
                if (msg) { msg.textContent = "Enter a valid http(s) URL."; msg.classList.add("err"); }
                return;
            }
            if (msg) { msg.classList.remove("err"); msg.textContent = customLinkFor(tagModalBook.id) ? "Custom link saved!" : "Reset to Wikipedia."; }
            renderTagModalLink();
            refreshCurrentPage();
        });
        backdrop.querySelector("#tagModalLinkReset").addEventListener("click", function () {
            if (!tagModalBook) return;
            setCustomLink(tagModalBook.id, "");
            var msg = backdrop.querySelector("#tagModalLinkMsg");
            if (msg) { msg.classList.remove("err"); msg.textContent = "Reset to Wikipedia."; }
            renderTagModalLink();
            refreshCurrentPage();
        });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape" && tagModal && !tagModal.hidden) closeTagModal();
        });
        return backdrop;
    }

    function renderTagModalPills() {
        if (!tagModal || !tagModalBook) return;
        var wrap = tagModal.querySelector("#tagModalPills");
        wrap.innerHTML = "";
        var keywords = loadKeywords();
        if (keywords.length === 0) {
            var empty = document.createElement("p");
            empty.className = "kw-empty-note";
            empty.textContent = "No keywords yet. Create one below to tag this title.";
            wrap.appendChild(empty);
            return;
        }
        var tags = loadTags();
        keywords.forEach(function (k) {
            var on = bookHasKeyword(tagModalBook.id, k, tags);
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "kw-toggle-pill" + (on ? " on" : "");
            btn.setAttribute("aria-pressed", on ? "true" : "false");
            btn.textContent = (on ? "✓ " : "# ") + k;
            btn.addEventListener("click", function () {
                setBookKeyword(tagModalBook.id, k, !on);
                renderTagModalPills();
                refreshCurrentPage();
            });
            wrap.appendChild(btn);
        });
    }

    function renderTagModalLink() {
        if (!tagModal || !tagModalBook) return;
        var custom = customLinkFor(tagModalBook.id);
        var inp = tagModal.querySelector("#tagModalLinkInput");
        var status = tagModal.querySelector("#tagModalLinkStatus");
        var resetBtn = tagModal.querySelector("#tagModalLinkReset");
        if (inp) inp.value = custom || "";
        if (status) {
            status.textContent = custom ? "Custom link active" : "Default: Wikipedia";
            status.classList.toggle("custom", !!custom);
        }
        if (resetBtn) resetBtn.hidden = !custom;
    }

    function openTagModal(book, author, opts) {
        opts = opts || {};
        buildTagModal();
        tagModalBook = book;
        tagModalAuthor = author;
        tagModalReturnFocus = document.activeElement;
        tagModal.querySelector("#tagModalTitle").textContent = book.title;
        tagModal.querySelector("#tagModalAuthor").textContent = author ? author.name : "";
        tagModal.querySelector("#tagModalNewInput").value = "";
        var msg = tagModal.querySelector("#tagModalLinkMsg");
        if (msg) { msg.textContent = ""; msg.classList.remove("err"); }
        renderTagModalPills();
        renderTagModalLink();
        tagModal.hidden = false;
        document.body.classList.add("modal-open");
        if (opts.focusLink) {
            var linkInp = tagModal.querySelector("#tagModalLinkInput");
            if (linkInp) linkInp.focus();
        } else {
            tagModal.querySelector("#tagModalDone").focus();
        }
    }

    function closeTagModal() {
        if (!tagModal) return;
        tagModal.hidden = true;
        tagModalBook = null;
        document.body.classList.remove("modal-open");
        refreshCurrentPage();
        if (tagModalReturnFocus && tagModalReturnFocus.focus && document.contains(tagModalReturnFocus)) {
            try { tagModalReturnFocus.focus(); } catch (e) {}
        }
    }

    // Keyword pill (selector) used on the home Keywords tab and author Keywords tab
    function makeKeywordPill(keyword, count, selected, onSelect) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "kw-pill" + (selected ? " active" : "");
        btn.setAttribute("aria-pressed", selected ? "true" : "false");
        btn.setAttribute("data-keyword", keyword);
        var name = document.createElement("span");
        name.textContent = "# " + keyword;
        var c = document.createElement("span");
        c.className = "kw-pill-count";
        c.textContent = String(count);
        btn.appendChild(name);
        btn.appendChild(c);
        btn.addEventListener("click", function () { onSelect(keyword); });
        return btn;
    }


    // ===== Starred priority order (drag to reorder) =====
    var STAR_ORDER_KEY = "jacobsChecklistStarredOrder";

    function loadStarOrder() {
        try {
            var raw = localStorage.getItem(STAR_ORDER_KEY);
            var arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr.filter(function (x) { return typeof x === "string"; }) : [];
        } catch (e) { return []; }
    }

    function saveStarOrder(order) {
        try { localStorage.setItem(STAR_ORDER_KEY, JSON.stringify(order)); } catch (e) {}
    }

    // entries: starred entries in A–Z order. Returns them in saved priority order;
    // starred books not yet in the saved order are appended in A–Z order.
    function applyStarOrder(entries) {
        var order = loadStarOrder();
        var pos = {};
        order.forEach(function (id, i) { if (!(id in pos)) pos[id] = i; });
        var known = [], fresh = [];
        entries.forEach(function (en) { (en.book.id in pos ? known : fresh).push(en); });
        known.sort(function (a, b) { return pos[a.book.id] - pos[b.book.id]; });
        var result = known.concat(fresh);
        // Keep the saved order in sync: drop unstarred ids globally, append newly starred ones
        if (entries.__isGlobal) {
            var starredIds = {};
            entries.forEach(function (en) { starredIds[en.book.id] = 1; });
            var next = order.filter(function (id, i) { return starredIds[id] && order.indexOf(id) === i; });
            fresh.forEach(function (en) { next.push(en.book.id); });
            if (JSON.stringify(next) !== JSON.stringify(order)) saveStarOrder(next);
        }
        return result;
    }

    function makeDragHandle(book) {
        var h = document.createElement("button");
        h.type = "button";
        h.className = "drag-handle";
        h.setAttribute("aria-label", "Drag to reorder " + book.title + ". Use arrow up or down to move.");
        h.title = "Drag to reorder";
        h.innerHTML = '<span class="drag-rank" aria-hidden="true"></span><span class="drag-grip" aria-hidden="true">&#8942;&#8942;</span>';
        return h;
    }

    function updateRanks(listEl) {
        var rows = listEl.querySelectorAll(".book-row[data-book-id]");
        rows.forEach(function (r, i) {
            var rank = r.querySelector(".drag-rank");
            if (rank) rank.textContent = "#" + (i + 1);
        });
    }

    function makeStarHint() {
        var p = document.createElement("p");
        p.className = "star-drag-hint";
        p.innerHTML = 'Drag <span aria-hidden="true">&#8942;&#8942;</span> to prioritize your reading order';
        return p;
    }

    // Persist the visible order. On an author page only that author's starred
    // books are visible, so their slots in the global order are refilled with
    // the new local sequence while other authors' books keep their places.
    function persistVisibleOrder(listEl, isGlobal) {
        var visible = Array.from(listEl.querySelectorAll(".book-row[data-book-id]")).map(function (r) { return r.getAttribute("data-book-id"); });
        if (isGlobal) { saveStarOrder(visible); return; }
        var order = loadStarOrder();
        visible.forEach(function (id) { if (order.indexOf(id) === -1) order.push(id); });
        var vis = {};
        visible.forEach(function (id) { vis[id] = 1; });
        var k = 0;
        var next = order.map(function (id) { return vis[id] ? visible[k++] : id; });
        saveStarOrder(next);
    }

    // Pointer-events drag (works with touch, pen and mouse)
    function enableStarReorder(listEl, opts) {
        if (!listEl || listEl.__reorderBound) return;
        listEl.__reorderBound = true;
        var drag = null;

        function rows() { return Array.from(listEl.querySelectorAll(".book-row[data-book-id]")); }

        function autoScroll() {
            if (!drag) return;
            var edge = 70, dy = 0;
            if (drag.y < edge) dy = -Math.ceil((edge - drag.y) / 4);
            else if (drag.y > window.innerHeight - edge) dy = Math.ceil((drag.y - (window.innerHeight - edge)) / 4);
            if (dy) { window.scrollBy(0, dy); reorderAt(drag.y); }
            drag.raf = requestAnimationFrame(autoScroll);
        }

        function reorderAt(y) {
            var li = drag.li;
            var others = rows().filter(function (r) { return r !== li; });
            var target = null, before = true;
            for (var i = 0; i < others.length; i++) {
                var rect = others[i].getBoundingClientRect();
                if (y < rect.top + rect.height / 2) { target = others[i]; before = true; break; }
            }
            if (!target && others.length) { target = others[others.length - 1]; before = false; }
            if (!target) return;
            if (before) {
                if (li.nextSibling !== target) listEl.insertBefore(li, target);
            } else {
                if (target.nextSibling !== li) listEl.insertBefore(li, target.nextSibling);
            }
            updateRanks(listEl);
        }

        function endDrag(e) {
            if (!drag) return;
            var d = drag;
            drag = null;
            cancelAnimationFrame(d.raf);
            d.li.classList.remove("dragging");
            document.body.classList.remove("is-reordering");
            try { d.handle.releasePointerCapture(d.pointerId); } catch (err) {}
            persistVisibleOrder(listEl, opts.isGlobal);
            updateRanks(listEl);
            if (opts.onDrop) opts.onDrop();
        }

        listEl.addEventListener("pointerdown", function (e) {
            var handle = e.target.closest ? e.target.closest(".drag-handle") : null;
            if (!handle || !listEl.contains(handle)) return;
            if (e.pointerType === "mouse" && e.button !== 0) return;
            var li = handle.closest(".book-row");
            if (!li) return;
            if (e.cancelable) e.preventDefault();
            drag = { li: li, handle: handle, pointerId: e.pointerId, y: e.clientY, raf: 0 };
            li.classList.add("dragging");
            document.body.classList.add("is-reordering");
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}
            drag.raf = requestAnimationFrame(autoScroll);
        });
        document.addEventListener("pointermove", function (e) {
            if (!drag || e.pointerId !== drag.pointerId) return;
            if (e.cancelable) e.preventDefault();
            drag.y = e.clientY;
            reorderAt(e.clientY);
        });
        document.addEventListener("pointerup", endDrag);
        document.addEventListener("pointercancel", endDrag);

        // Keyboard: focus a handle and press Arrow Up / Down
        listEl.addEventListener("keydown", function (e) {
            var handle = e.target.closest ? e.target.closest(".drag-handle") : null;
            if (!handle || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
            var li = handle.closest(".book-row");
            var all = rows();
            var idx = all.indexOf(li);
            var swap = e.key === "ArrowUp" ? all[idx - 1] : all[idx + 1];
            if (!swap) return;
            e.preventDefault();
            if (e.key === "ArrowUp") listEl.insertBefore(li, swap);
            else listEl.insertBefore(li, swap.nextSibling);
            persistVisibleOrder(listEl, opts.isGlobal);
            updateRanks(listEl);
            handle.focus();
        });
    }

    // ===== Dark Mode =====
    function applyDarkMode(isDark) {
        document.documentElement.classList.toggle("dark-mode", isDark);
        document.body.classList.toggle("dark-mode", isDark);
        var btn = document.getElementById("themeToggleBtn");
        if (btn) {
            btn.textContent = isDark ? "☀ Light Mode" : "☾ Dark Mode";
            btn.setAttribute("aria-pressed", isDark ? "true" : "false");
        }
        var metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
            metaTheme.setAttribute("content", isDark ? "#311205" : "#6A2408");
        }
    }

    function initDarkMode() {
        var saved = null;
        try { saved = localStorage.getItem(DARK_KEY); } catch (e) {}
        var isDark = saved === "true";
        applyDarkMode(isDark);

        var btn = document.getElementById("themeToggleBtn");
        if (btn) {
            btn.addEventListener("click", function () {
                var next = !document.body.classList.contains("dark-mode");
                applyDarkMode(next);
                try { localStorage.setItem(DARK_KEY, next ? "true" : "false"); } catch (e) {}
            });
        }
    }

    // Close dropdown when clicking outside
    function initDropdown() {
        document.addEventListener("click", function (e) {
            var openMenus = document.querySelectorAll("details.app-switcher[open]");
            openMenus.forEach(function (det) {
                if (!det.contains(e.target)) det.removeAttribute("open");
            });
        });
    }

    // ===== Home Page =====
    function initHomePage() {
        var grid = document.getElementById("authorGrid");
        if (!grid) return;

        var state = loadState();
        var stars = loadStars();
        var searchInput = document.getElementById("authorSearch");
        var categoryFilter = document.getElementById("categoryFilter");
        var CATEGORY_ORDER = [
            "Biblical",
            "Philosophy",
            "Kabbalah",
            "Hermeticism",
            "Gnosticism & Nag Hammadi",
            "Magic & Grimoires",
            "Alchemy & Rosicrucianism",
            "Esotericism & Theosophy",
            "Eastern Mysticism & Tantra",
            "Consciousness & Mind",
            "Mythology, Symbolism & History"
        ];
        if (categoryFilter) {
            var counts = {};
            AUTHORS.forEach(function (a) {
                (Array.isArray(a.categories) ? a.categories : []).forEach(function (c) {
                    counts[c] = (counts[c] || 0) + 1;
                });
            });
            categoryFilter.innerHTML = "";
            var allOpt = document.createElement("option");
            allOpt.value = "";
            allOpt.textContent = "All Categories (" + AUTHORS.length + ")";
            categoryFilter.appendChild(allOpt);
            CATEGORY_ORDER.forEach(function (cat) {
                if (!counts[cat]) return;
                var opt = document.createElement("option");
                opt.value = cat;
                opt.textContent = cat + " (" + counts[cat] + ")";
                categoryFilter.appendChild(opt);
            });
        }
        var summaryCount = document.getElementById("librarySummaryCount");
        var progressFill = document.getElementById("libraryProgressFill");
        var homeTabAuthors = document.getElementById("homeTabAuthors");
        var homeTabStarred = document.getElementById("homeTabStarred");
        var homeTabComplete = document.getElementById("homeTabComplete");
        var homeAuthorCount = document.getElementById("homeAuthorCount");
        var homeStarredCount = document.getElementById("homeStarredCount");
        var homeCompleteCount = document.getElementById("homeCompleteCount");
        var starredPanel = document.getElementById("homeStarredPanel");
        var starredList = document.getElementById("homeStarredList");
        var completePanel = document.getElementById("homeCompletePanel");
        var completeList = document.getElementById("homeCompleteList");
        var sectionTitle = document.getElementById("authorsSectionTitle");
        var homeView = "authors";

        function allEntries(filterFn) {
            var out = [];
            AUTHORS.forEach(function (a) {
                var doneSet = getCompletedSet(a.slug, state);
                getBooksForAuthor(a, state).forEach(function (b) {
                    var complete = doneSet.has(b.id);
                    if (filterFn(b, complete)) out.push({ book: b, author: a, complete: complete });
                });
            });
            out.sort(function (x, y) {
                return compareAlpha(x.book.title, y.book.title) || compareAlpha(x.author.name, y.author.name);
            });
            return out;
        }

        function allStarredEntries() {
            stars = loadStars();
            return allEntries(function (b) { return stars.has(b.id); });
        }

        function allCompleteEntries() {
            return allEntries(function (b, complete) { return complete; });
        }

        function moveBackToChecklist(authorSlug, bookId) {
            state = loadState();
            var arr = Array.isArray(state.completed[authorSlug]) ? state.completed[authorSlug] : [];
            state.completed[authorSlug] = arr.filter(function (id) { return id !== bookId; });
            saveState(state);
            renderHome(searchInput ? searchInput.value : "");
        }

        function buildEntryRow(en, opts) {
            var li = document.createElement("li");
            li.className = "book-row starred-row";
            li.setAttribute("data-book-id", en.book.id);

            var main = document.createElement("div");
            main.className = "book-main";
            var titleEl = document.createElement("div");
            titleEl.className = "book-title";
            titleEl.appendChild(makeTitleLink(en.book, en.author));
            main.appendChild(titleEl);

            var meta = document.createElement("span");
            meta.className = "book-meta";
            var authorLink = document.createElement("a");
            authorLink.className = "author-label-link";
            authorLink.href = "authors/" + en.author.slug + ".html";
            authorLink.textContent = en.author.name;
            meta.appendChild(authorLink);
            if (en.book.meta) meta.appendChild(document.createTextNode(" · " + en.book.meta));
            if (opts.showCompleteBadge && en.complete) {
                var badge = document.createElement("span");
                badge.className = "status-badge complete";
                badge.textContent = "✓ Complete";
                meta.appendChild(badge);
            }
            main.appendChild(meta);
            main.appendChild(makeKeywordStrip(en.book, en.author, { removeKeyword: opts.removeKeyword }));
            li.appendChild(main);

            li.appendChild(makeStarButton(en.book, stars, opts.onStarChange));

            if (opts.showMoveBack) {
                var actions = document.createElement("div");
                actions.className = "row-actions home-row-actions";
                var back = document.createElement("button");
                back.type = "button";
                back.className = "row-move-btn";
                back.textContent = "← Move to Checklist";
                back.setAttribute("aria-label", "Move " + en.book.title + " back to Checklist");
                back.addEventListener("click", function () { moveBackToChecklist(en.author.slug, en.book.id); });
                actions.appendChild(back);
                li.appendChild(actions);
            }
            return li;
        }

        function renderStarredPanel() {
            if (!starredList) return;
            var entries = allStarredEntries();
            entries.__isGlobal = true;
            entries = applyStarOrder(entries);
            if (homeStarredCount) homeStarredCount.textContent = String(entries.length);
            starredList.innerHTML = "";
            var oldHint = starredPanel ? starredPanel.querySelector(".star-drag-hint") : null;
            if (oldHint) oldHint.remove();
            if (entries.length === 0) {
                var empty = document.createElement("li");
                empty.className = "empty-state";
                empty.textContent = "No starred titles yet. Open any author page and tap the ☆ next to a book to prioritize it.";
                starredList.appendChild(empty);
                return;
            }
            if (entries.length > 1 && starredPanel) starredPanel.insertBefore(makeStarHint(), starredList);
            entries.forEach(function (en) {
                var row = buildEntryRow(en, { showCompleteBadge: true, onStarChange: function () { renderStarredPanel(); updateHomeCounts(); } });
                row.classList.add("reorderable");
                row.appendChild(makeDragHandle(en.book));
                starredList.appendChild(row);
            });
            updateRanks(starredList);
            enableStarReorder(starredList, { isGlobal: true });
        }

        function renderCompletePanel() {
            if (!completeList) return;
            state = loadState();
            stars = loadStars();
            var entries = allCompleteEntries();
            if (homeCompleteCount) homeCompleteCount.textContent = String(entries.length);
            completeList.innerHTML = "";
            if (entries.length === 0) {
                var empty = document.createElement("li");
                empty.className = "empty-state";
                empty.textContent = "No completed titles yet. Move books to the Complete tab on any author page and they will appear here.";
                completeList.appendChild(empty);
                return;
            }
            entries.forEach(function (en) {
                completeList.appendChild(buildEntryRow(en, {
                    showCompleteBadge: false,
                    showMoveBack: true,
                    onStarChange: function () { renderCompletePanel(); updateHomeCounts(); }
                }));
            });
        }

        function updateHomeCounts() {
            if (homeAuthorCount) homeAuthorCount.textContent = String(AUTHORS.length);
            if (homeStarredCount) homeStarredCount.textContent = String(allStarredEntries().length);
            if (homeCompleteCount) homeCompleteCount.textContent = String(allCompleteEntries().length);
            if (homeKeywordCount) homeKeywordCount.textContent = String(loadKeywords().length);
        }

        function setHomeView(view) {
            homeView = view;
            [[homeTabAuthors, "authors"], [homeTabStarred, "starred"], [homeTabComplete, "complete"], [homeTabKeywords, "keywords"]].forEach(function (pair) {
                if (!pair[0]) return;
                var on = view === pair[1];
                pair[0].classList.toggle("active", on);
                pair[0].setAttribute("aria-selected", on ? "true" : "false");
            });
            if (starredPanel) starredPanel.hidden = view !== "starred";
            if (completePanel) completePanel.hidden = view !== "complete";
            if (keywordsPanel) keywordsPanel.hidden = view !== "keywords";
            grid.hidden = view !== "authors";
            if (searchInput && searchInput.parentElement) searchInput.parentElement.hidden = view !== "authors";
            if (sectionTitle) {
                sectionTitle.textContent = view === "starred" ? "★ Starred Priority Titles"
                    : (view === "complete" ? "✓ Completed Titles"
                    : (view === "keywords" ? "# Keywords" : "Authors & Collections (" + AUTHORS.length + ")"));
            }
            if (view === "starred") renderStarredPanel();
            if (view === "complete") renderCompletePanel();
            if (view === "keywords") renderKeywordsPanel();
            updateHomeCounts();
        }


        // ----- Home: Keywords tab -----
        var homeTabKeywords = document.getElementById("homeTabKeywords");
        var homeKeywordCount = document.getElementById("homeKeywordCount");
        var keywordsPanel = document.getElementById("homeKeywordsPanel");
        var kwCreateForm = document.getElementById("kwCreateForm");
        var kwNewInput = document.getElementById("kwNewInput");
        var kwPills = document.getElementById("kwPills");
        var kwSelectedHeader = document.getElementById("kwSelectedHeader");
        var kwSelectedName = document.getElementById("kwSelectedName");
        var kwDeleteBtn = document.getElementById("kwDeleteBtn");
        var kwBookList = document.getElementById("kwBookList");
        var kwTagger = document.getElementById("kwTagger");
        var kwTaggerSummary = document.getElementById("kwTaggerSummary");
        var kwTagSearch = document.getElementById("kwTagSearch");
        var kwTagResults = document.getElementById("kwTagResults");

        function renderKeywordsPanel() {
            if (!keywordsPanel) return;
            state = loadState();
            stars = loadStars();
            var keywords = loadKeywords();
            var entries = allLibraryEntries(state);
            var tags = loadTags();
            if (homeKeywordCount) homeKeywordCount.textContent = String(keywords.length);

            var selected = getSelectedKeyword();
            if (selected) setSelectedKeyword(selected);

            if (kwPills) {
                kwPills.innerHTML = "";
                if (keywords.length === 0) {
                    var none = document.createElement("p");
                    none.className = "kw-empty-note";
                    none.textContent = "No keywords yet. Create one above, like Healing or Prophecy.";
                    kwPills.appendChild(none);
                }
                keywords.forEach(function (k) {
                    var count = entries.filter(function (en) { return bookHasKeyword(en.book.id, k, tags); }).length;
                    kwPills.appendChild(makeKeywordPill(k, count, !!selected && kwKey(k) === kwKey(selected), function (kw) {
                        setSelectedKeyword(kw);
                        renderKeywordsPanel();
                    }));
                });
            }

            if (!kwBookList) return;
            kwBookList.innerHTML = "";
            if (!selected) {
                if (kwSelectedHeader) kwSelectedHeader.hidden = true;
                if (kwTagger) kwTagger.hidden = true;
                var emptyAll = document.createElement("li");
                emptyAll.className = "empty-state";
                emptyAll.textContent = "Create a keyword above to start tagging titles.";
                kwBookList.appendChild(emptyAll);
                return;
            }
            if (kwSelectedHeader) kwSelectedHeader.hidden = false;
            if (kwTagger) kwTagger.hidden = false;
            var tagged = entries.filter(function (en) { return bookHasKeyword(en.book.id, selected, tags); });
            if (kwSelectedName) kwSelectedName.textContent = "# " + selected + " · " + tagged.length + (tagged.length === 1 ? " title" : " titles");
            if (kwDeleteBtn) kwDeleteBtn.setAttribute("aria-label", "Delete keyword " + selected);
            if (kwTaggerSummary) kwTaggerSummary.textContent = "+ Tag Books to #" + selected;

            if (tagged.length === 0) {
                var empty = document.createElement("li");
                empty.className = "empty-state";
                empty.textContent = "No titles tagged #" + selected + " yet. Use “+ Tag Books to #" + selected + "” below, or tap + Tag on any book.";
                kwBookList.appendChild(empty);
            }
            tagged.forEach(function (en) {
                kwBookList.appendChild(buildEntryRow(en, {
                    showCompleteBadge: true,
                    removeKeyword: selected,
                    onStarChange: function () { renderKeywordsPanel(); updateHomeCounts(); }
                }));
            });
            renderKwTagResults();
        }

        function renderKwTagResults() {
            if (!kwTagResults) return;
            var selected = getSelectedKeyword();
            kwTagResults.innerHTML = "";
            if (!selected) return;
            var q = kwTagSearch ? kwTagSearch.value.trim().toLowerCase() : "";
            if (!q) {
                var hint = document.createElement("li");
                hint.className = "kw-search-hint";
                hint.textContent = "Type a title or author to search all " + allLibraryEntries(state).length + " titles.";
                kwTagResults.appendChild(hint);
                return;
            }
            var tags = loadTags();
            var matches = allLibraryEntries(state).filter(function (en) {
                return en.book.title.toLowerCase().indexOf(q) !== -1 || en.author.name.toLowerCase().indexOf(q) !== -1;
            });
            if (matches.length === 0) {
                var none = document.createElement("li");
                none.className = "kw-search-hint";
                none.textContent = "No titles match “" + (kwTagSearch ? kwTagSearch.value.trim() : "") + "”.";
                kwTagResults.appendChild(none);
                return;
            }
            matches.slice(0, 60).forEach(function (en) {
                var on = bookHasKeyword(en.book.id, selected, tags);
                var li = document.createElement("li");
                li.className = "kw-result" + (on ? " on" : "");
                li.setAttribute("data-book-id", en.book.id);
                var btn = document.createElement("button");
                btn.type = "button";
                btn.className = "kw-result-btn";
                btn.setAttribute("aria-pressed", on ? "true" : "false");
                btn.setAttribute("aria-label", (on ? "Remove #" + selected + " from " : "Tag #" + selected + " to ") + en.book.title);
                var mark = document.createElement("span");
                mark.className = "kw-result-mark";
                mark.setAttribute("aria-hidden", "true");
                mark.textContent = on ? "✓" : "+";
                var text = document.createElement("span");
                text.className = "kw-result-text";
                var t = document.createElement("span");
                t.className = "kw-result-title";
                t.textContent = en.book.title;
                var a = document.createElement("span");
                a.className = "kw-result-author";
                a.textContent = en.author.name;
                text.appendChild(t);
                text.appendChild(a);
                btn.appendChild(mark);
                btn.appendChild(text);
                btn.addEventListener("click", function () {
                    setBookKeyword(en.book.id, selected, !on);
                    renderKeywordsPanel();
                });
                li.appendChild(btn);
                kwTagResults.appendChild(li);
            });
            if (matches.length > 60) {
                var more = document.createElement("li");
                more.className = "kw-search-hint";
                more.textContent = "Showing 60 of " + matches.length + " matches. Type more letters to narrow it down.";
                kwTagResults.appendChild(more);
            }
        }

        if (kwCreateForm) {
            kwCreateForm.addEventListener("submit", function (e) {
                e.preventDefault();
                var name = cleanKeyword(kwNewInput ? kwNewInput.value : "");
                if (!name) return;
                var real = ensureKeyword(name);
                setSelectedKeyword(real);
                if (kwNewInput) kwNewInput.value = "";
                if (kwTagSearch) kwTagSearch.value = "";
                renderKeywordsPanel();
                if (kwTagger && !findKeyword([], real)) {
                    // Auto-open the tagging picker when the selected keyword has no titles yet
                    var tags = loadTags();
                    var hasAny = allLibraryEntries(state).some(function (en) { return bookHasKeyword(en.book.id, real, tags); });
                    if (!hasAny) kwTagger.open = true;
                }
            });
        }
        if (kwTagSearch) kwTagSearch.addEventListener("input", renderKwTagResults);
        if (kwDeleteBtn) {
            kwDeleteBtn.addEventListener("click", function () {
                var selected = getSelectedKeyword();
                if (!selected) return;
                var ok = window.confirm("Delete the keyword #" + selected + "? It will be removed from every title tagged with it.");
                if (!ok) return;
                deleteKeyword(selected);
                setSelectedKeyword(null);
                renderKeywordsPanel();
            });
        }

        function renderHome(filterText) {
            state = loadState();
            var q = (filterText || "").trim().toLowerCase();
            var selectedCat = categoryFilter ? categoryFilter.value : "";
            var totalBooks = 0;
            var totalDone = 0;

            AUTHORS.forEach(function (a) {
                var books = getBooksForAuthor(a, state);
                var doneSet = getCompletedSet(a.slug, state);
                var validDone = books.filter(function (b) { return doneSet.has(b.id); }).length;
                totalBooks += books.length;
                totalDone += validDone;
            });

            if (summaryCount) {
                summaryCount.textContent = totalDone + " / " + totalBooks + " Books Complete";
            }
            if (progressFill) {
                var pct = totalBooks > 0 ? Math.round((totalDone / totalBooks) * 100) : 0;
                progressFill.style.width = pct + "%";
            }
            updateHomeCounts();

            grid.innerHTML = "";
            var shown = 0;

            AUTHORS.forEach(function (a) {
                var cats = Array.isArray(a.categories) ? a.categories : [];
                if (selectedCat && cats.indexOf(selectedCat) === -1) return;
                if (q) {
                    var inName = a.name.toLowerCase().indexOf(q) !== -1;
                    var inBooks = getBooksForAuthor(a, state).some(function (b) { return b.title.toLowerCase().indexOf(q) !== -1; });
                    if (!inName && !inBooks) return;
                }
                shown++;

                var books = getBooksForAuthor(a, state);
                var doneSet = getCompletedSet(a.slug, state);
                var doneCount = books.filter(function (b) { return doneSet.has(b.id); }).length;

                var link = document.createElement("a");
                link.href = "authors/" + a.slug + ".html";
                link.className = "author-btn";

                var mainCol = document.createElement("span");
                mainCol.className = "author-btn-main";
                var nameSpan = document.createElement("span");
                nameSpan.className = "author-btn-name";
                nameSpan.textContent = a.name;
                mainCol.appendChild(nameSpan);

                if (cats.length > 0) {
                    var catWrap = document.createElement("span");
                    catWrap.className = "author-cats";
                    cats.forEach(function (c) {
                        var pill = document.createElement("span");
                        pill.className = "author-cat";
                        pill.textContent = c;
                        catWrap.appendChild(pill);
                    });
                    mainCol.appendChild(catWrap);
                }

                var badge = document.createElement("span");
                badge.className = "author-badge" + (books.length > 0 && doneCount === books.length ? " all-done" : "");
                badge.textContent = doneCount + " / " + books.length;

                link.appendChild(mainCol);
                link.appendChild(badge);
                grid.appendChild(link);
            });

            if (homeView === "authors" && sectionTitle) {
                sectionTitle.textContent = selectedCat
                    ? (selectedCat + " (" + shown + ")")
                    : ("Authors & Collections (" + (q ? shown + " of " + AUTHORS.length : AUTHORS.length) + ")");
            }

            if (shown === 0) {
                var empty = document.createElement("div");
                empty.className = "empty-state";
                empty.style.gridColumn = "1 / -1";
                empty.textContent = selectedCat && !q
                    ? ('No authors in "' + selectedCat + '".')
                    : ('No authors or titles match "' + filterText + '".');
                grid.appendChild(empty);
            }
            if (homeView === "starred") renderStarredPanel();
            if (homeView === "complete") renderCompletePanel();
            if (homeView === "keywords") renderKeywordsPanel();
        }

        renderHome("");
        if (searchInput) {
            searchInput.addEventListener("input", function () {
                renderHome(searchInput.value);
            });
        }
        if (categoryFilter) {
            categoryFilter.addEventListener("change", function () {
                renderHome(searchInput ? searchInput.value : "");
            });
        }
        if (homeTabAuthors) homeTabAuthors.addEventListener("click", function () { setHomeView("authors"); });
        if (homeTabStarred) homeTabStarred.addEventListener("click", function () { setHomeView("starred"); });
        if (homeTabComplete) homeTabComplete.addEventListener("click", function () { setHomeView("complete"); });
        if (homeTabKeywords) homeTabKeywords.addEventListener("click", function () { setHomeView("keywords"); });
        refreshCurrentPage = function () {
            renderHome(searchInput ? searchInput.value : "");
            if (homeView === "starred") renderStarredPanel();
        };
        var initialView = "authors";
        try {
            var h = (location.hash || "").replace("#", "");
            if (h === "keywords" || h === "starred" || h === "complete") initialView = h;
        } catch (e) {}
        setHomeView(initialView);
    }


    // ===== Author Page =====
    function initAuthorPage() {
        var slug = document.body.getAttribute("data-author-slug");
        if (!slug) return;

        var author = AUTHORS.find(function (a) { return a.slug === slug; });
        if (!author) return;

        var state = loadState();
        var stars = loadStars();
        var activeTab = "checklist"; // "checklist" | "starred" | "complete"
        var selectedIds = new Set();

        var tabChecklist = document.getElementById("tabChecklist");
        var tabStarred = document.getElementById("tabStarred");
        var tabComplete = document.getElementById("tabComplete");
        var countChecklist = document.getElementById("countChecklist");
        var countStarred = document.getElementById("countStarred");
        var countComplete = document.getElementById("countComplete");
        var heroProgress = document.getElementById("authorProgressPill");
        var bulkBar = document.getElementById("bulkBar");
        var bulkInfo = document.getElementById("bulkInfo");
        var bulkMoveBtn = document.getElementById("bulkMoveBtn");
        var bulkClearBtn = document.getElementById("bulkClearBtn");
        var bookListEl = document.getElementById("bookList");
        var addBookForm = document.getElementById("addBookForm");

        // ----- Author page: Keywords tab -----
        var tabKeywords = document.getElementById("tabKeywords");
        var countKeywords = document.getElementById("countKeywords");
        var authorKwPanel = document.getElementById("authorKeywordsPanel");
        var authorKwPills = document.getElementById("authorKwPills");
        var authorKwSelected = null;

        function authorKeywordUsage(allBooks) {
            var tags = loadTags();
            var usage = [];
            loadKeywords().forEach(function (k) {
                var n = allBooks.filter(function (b) { return bookHasKeyword(b.id, k, tags); }).length;
                if (n > 0) usage.push({ keyword: k, count: n });
            });
            return usage;
        }

        function moveIds(idsToMove, toComplete) {
            var doneSet = getCompletedSet(slug, state);
            idsToMove.forEach(function (id) {
                if (toComplete) doneSet.add(id);
                else doneSet.delete(id);
                selectedIds.delete(id);
            });
            state.completed[slug] = Array.from(doneSet);
            saveState(state);
            render();
        }

        function deleteCustomBook(bookId) {
            var arr = Array.isArray(state.custom[slug]) ? state.custom[slug] : [];
            state.custom[slug] = arr.filter(function (b) { return b.id !== bookId; });
            var doneSet = getCompletedSet(slug, state);
            doneSet.delete(bookId);
            state.completed[slug] = Array.from(doneSet);
            stars.delete(bookId);
            saveStars(stars);
            var tagMap = loadTags();
            if (tagMap[bookId]) { delete tagMap[bookId]; saveTags(tagMap); }
            selectedIds.delete(bookId);
            saveState(state);
            render();
        }

        // Where a move sends a book from the current tab
        function moveTargetFor(bookId, doneSet) {
            if (activeTab === "checklist") return true;   // -> Complete
            if (activeTab === "complete") return false;   // -> Checklist
            return !doneSet.has(bookId);                  // Starred / Keywords: flip
        }

        function moveLabelFor(bookId, doneSet, bulk) {
            var toComplete = moveTargetFor(bookId, doneSet);
            if (bulk) return toComplete ? "Move Checked to Complete" : "Move Checked to Checklist";
            return toComplete ? "Move to Complete →" : "← Move to Checklist";
        }

        function render() {
            stars = loadStars();
            var allBooks = getBooksForAuthor(author, state);
            var doneSet = getCompletedSet(slug, state);

            var checklistBooks = [];
            var completeBooks = [];
            var starredBooks = [];
            allBooks.forEach(function (b) {
                if (doneSet.has(b.id)) completeBooks.push(b);
                else checklistBooks.push(b);
                if (stars.has(b.id)) starredBooks.push(b);
            });
            starredBooks = applyStarOrder(starredBooks.map(function (b) { return { book: b }; })).map(function (en) { return en.book; });
            var oldAuthorHint = bookListEl && bookListEl.parentElement ? bookListEl.parentElement.querySelector(".star-drag-hint") : null;
            if (oldAuthorHint) oldAuthorHint.remove();
            if (activeTab === "starred" && starredBooks.length > 1 && bookListEl) {
                bookListEl.parentElement.insertBefore(makeStarHint(), bookListEl);
            }

            var kwUsage = authorKeywordUsage(allBooks);
            if (countKeywords) countKeywords.textContent = String(kwUsage.length);
            var kwBooks = [];
            if (activeTab === "keywords") {
                var names = kwUsage.map(function (u) { return u.keyword; });
                if (!authorKwSelected || !findKeyword(names, authorKwSelected)) authorKwSelected = names[0] || null;
                if (authorKwSelected) {
                    var tagsNow = loadTags();
                    kwBooks = allBooks.filter(function (b) { return bookHasKeyword(b.id, authorKwSelected, tagsNow); });
                }
                if (authorKwPanel) authorKwPanel.hidden = false;
                if (authorKwPills) {
                    authorKwPills.innerHTML = "";
                    kwUsage.forEach(function (u) {
                        authorKwPills.appendChild(makeKeywordPill(u.keyword, u.count, !!authorKwSelected && kwKey(u.keyword) === kwKey(authorKwSelected), function (kw) {
                            authorKwSelected = kw;
                            selectedIds.clear();
                            render();
                        }));
                    });
                }
            } else if (authorKwPanel) {
                authorKwPanel.hidden = true;
            }

            if (countChecklist) countChecklist.textContent = String(checklistBooks.length);
            if (countComplete) countComplete.textContent = String(completeBooks.length);
            if (countStarred) countStarred.textContent = String(starredBooks.length);
            if (heroProgress) {
                heroProgress.textContent = completeBooks.length + " of " + allBooks.length + " Complete";
            }

            [[tabChecklist, "checklist"], [tabStarred, "starred"], [tabKeywords, "keywords"], [tabComplete, "complete"]].forEach(function (pair) {
                if (!pair[0]) return;
                var on = activeTab === pair[1];
                pair[0].classList.toggle("active", on);
                pair[0].setAttribute("aria-selected", on ? "true" : "false");
            });

            var currentBooks = activeTab === "checklist" ? checklistBooks : (activeTab === "complete" ? completeBooks : (activeTab === "keywords" ? kwBooks : starredBooks));
            var currentIdSet = new Set(currentBooks.map(function (b) { return b.id; }));
            // Prune selections not in active tab
            Array.from(selectedIds).forEach(function (id) {
                if (!currentIdSet.has(id)) selectedIds.delete(id);
            });

            // Bulk move bar
            if (bulkBar) {
                var selCount = selectedIds.size;
                bulkBar.hidden = selCount === 0;
                if (selCount > 0) {
                    if (bulkInfo) {
                        bulkInfo.textContent = selCount + (selCount === 1 ? " title checked" : " titles checked");
                    }
                    if (bulkMoveBtn) {
                        var label;
                        if (activeTab === "starred" || activeTab === "keywords") {
                            var sel = Array.from(selectedIds);
                            var anyOpen = sel.some(function (id) { return !doneSet.has(id); });
                            var anyDone = sel.some(function (id) { return doneSet.has(id); });
                            label = anyOpen && anyDone ? "Move Checked to the Other List" : (anyOpen ? "Move Checked to Complete" : "Move Checked to Checklist");
                        } else {
                            label = activeTab === "checklist" ? "Move Checked to Complete" : "Move Checked to Checklist";
                        }
                        bulkMoveBtn.textContent = label + " (" + selCount + ")";
                    }
                }
            }

            if (!bookListEl) return;
            bookListEl.innerHTML = "";

            if (currentBooks.length === 0) {
                var empty = document.createElement("li");
                empty.className = "empty-state";
                empty.textContent = activeTab === "checklist"
                    ? "All titles here are complete! Switch to the Complete tab to review them, or add a new title below."
                    : (activeTab === "complete"
                        ? "No completed titles yet. Check off books in the Checklist tab and tap Move to Complete."
: (activeTab === "keywords"
                        ? (kwUsage.length === 0
                            ? "No keywords on this page yet. Tap + Tag under any book title to add keywords like Miracles."
                            : "No titles tagged with this keyword yet.")
                        : "No starred titles yet. Tap the ☆ next to any book to prioritize it here."));
                bookListEl.appendChild(empty);
                return;
            }

            currentBooks.forEach(function (book) {
                var isChecked = selectedIds.has(book.id);
                var isCustom = book.id.indexOf("custom-") === 0;
                var isDone = doneSet.has(book.id);

                var li = document.createElement("li");
                li.className = "book-row" + (isChecked ? " checked" : "");
                li.setAttribute("data-book-id", book.id);

                var toggleBtn = document.createElement("button");
                toggleBtn.type = "button";
                toggleBtn.className = "check-toggle";
                toggleBtn.setAttribute("aria-pressed", isChecked ? "true" : "false");
                toggleBtn.setAttribute("aria-label", (isChecked ? "Uncheck " : "Check ") + book.title);
                toggleBtn.textContent = "✓";

                function handleToggle() {
                    if (selectedIds.has(book.id)) selectedIds.delete(book.id);
                    else selectedIds.add(book.id);
                    render();
                }
                toggleBtn.addEventListener("click", handleToggle);

                var mainDiv = document.createElement("div");
                mainDiv.className = "book-main";

                var titleEl = document.createElement("div");
                titleEl.className = "book-title";
                titleEl.appendChild(makeTitleLink(book, author));
                mainDiv.appendChild(titleEl);

                if (book.meta || ((activeTab === "starred" || activeTab === "keywords") && isDone)) {
                    var metaEl = document.createElement("span");
                    metaEl.className = "book-meta";
                    if (book.meta) metaEl.appendChild(document.createTextNode(book.meta));
                    if ((activeTab === "starred" || activeTab === "keywords") && isDone) {
                        var badge = document.createElement("span");
                        badge.className = "status-badge complete";
                        badge.textContent = "✓ Complete";
                        metaEl.appendChild(badge);
                    }
                    mainDiv.appendChild(metaEl);
                }
                mainDiv.appendChild(makeKeywordStrip(book, author));

                var starBtn = makeStarButton(book, stars, render);

                li.appendChild(toggleBtn);
                li.appendChild(mainDiv);
                li.appendChild(starBtn);
                if (activeTab === "starred") {
                    li.classList.add("reorderable");
                    li.appendChild(makeDragHandle(book));
                }

                if (isChecked || isCustom) {
                    var actions = document.createElement("div");
                    actions.className = "row-actions";

                    if (isChecked) {
                        var moveBtn = document.createElement("button");
                        moveBtn.type = "button";
                        moveBtn.className = "row-move-btn";
                        moveBtn.textContent = moveLabelFor(book.id, doneSet, false);
                        moveBtn.addEventListener("click", function (ev) {
                            ev.stopPropagation();
                            moveIds([book.id], moveTargetFor(book.id, doneSet));
                        });
                        actions.appendChild(moveBtn);
                    }

                    if (isCustom) {
                        var delBtn = document.createElement("button");
                        delBtn.type = "button";
                        delBtn.className = "row-delete-btn";
                        delBtn.title = "Remove custom book";
                        delBtn.setAttribute("aria-label", "Remove " + book.title);
                        delBtn.textContent = "×";
                        delBtn.addEventListener("click", function (ev) {
                            ev.stopPropagation();
                            deleteCustomBook(book.id);
                        });
                        actions.appendChild(delBtn);
                    }

                    li.appendChild(actions);
                }

                bookListEl.appendChild(li);
            });
            if (activeTab === "starred") {
                updateRanks(bookListEl);
                enableStarReorder(bookListEl, { isGlobal: false });
            }
        }

        function bindTab(btn, name) {
            if (!btn) return;
            btn.addEventListener("click", function () {
                activeTab = name;
                selectedIds.clear();
                render();
            });
        }
        bindTab(tabChecklist, "checklist");
        bindTab(tabStarred, "starred");
        bindTab(tabComplete, "complete");
        bindTab(tabKeywords, "keywords");
        refreshCurrentPage = render;
        if (location.hash === "#keywords" && tabKeywords) {
            activeTab = "keywords";
            render();
        }

        if (bulkMoveBtn) {
            bulkMoveBtn.addEventListener("click", function () {
                var doneSet = getCompletedSet(slug, state);
                var ids = Array.from(selectedIds);
                if (activeTab === "starred" || activeTab === "keywords") {
                    var toComplete = ids.filter(function (id) { return !doneSet.has(id); });
                    var toChecklist = ids.filter(function (id) { return doneSet.has(id); });
                    toComplete.forEach(function (id) { doneSet.add(id); });
                    toChecklist.forEach(function (id) { doneSet.delete(id); });
                    state.completed[slug] = Array.from(doneSet);
                    selectedIds.clear();
                    saveState(state);
                    render();
                } else {
                    moveIds(ids, activeTab === "checklist");
                }
            });
        }
        if (bulkClearBtn) {
            bulkClearBtn.addEventListener("click", function () {
                selectedIds.clear();
                render();
            });
        }
        if (addBookForm) {
            addBookForm.addEventListener("submit", function (e) {
                e.preventDefault();
                var titleInput = addBookForm.querySelector('input[name="title"]');
                var metaInput = addBookForm.querySelector('input[name="meta"]');
                var title = titleInput ? titleInput.value.trim() : "";
                var meta = metaInput ? metaInput.value.trim() : "";
                if (!title) return;

                if (!Array.isArray(state.custom[slug])) state.custom[slug] = [];
                state.custom[slug].push({
                    id: "custom-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
                    title: title,
                    meta: meta || "Added by Jacob"
                });
                saveState(state);
                if (titleInput) titleInput.value = "";
                if (metaInput) metaInput.value = "";
                activeTab = "checklist";
                render();
            });
        }

        render();
    }

    seedKeywordsIfFirstVisit();
    initDarkMode();
    initDropdown();
    initHomePage();
    initAuthorPage();
})();
