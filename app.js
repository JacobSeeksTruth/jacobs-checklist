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

    function makeTitleLink(book, author) {
        var a = document.createElement("a");
        a.className = "book-title-link";
        a.href = wikiUrlFor(book, author);
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = book.title;
        a.title = "Open on Wikipedia";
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
            onChange();
        });
        return btn;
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
            if (homeStarredCount) homeStarredCount.textContent = String(entries.length);
            starredList.innerHTML = "";
            if (entries.length === 0) {
                var empty = document.createElement("li");
                empty.className = "empty-state";
                empty.textContent = "No starred titles yet. Open any author page and tap the ☆ next to a book to prioritize it.";
                starredList.appendChild(empty);
                return;
            }
            entries.forEach(function (en) {
                starredList.appendChild(buildEntryRow(en, { showCompleteBadge: true, onStarChange: function () { renderStarredPanel(); updateHomeCounts(); } }));
            });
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
        }

        function setHomeView(view) {
            homeView = view;
            [[homeTabAuthors, "authors"], [homeTabStarred, "starred"], [homeTabComplete, "complete"]].forEach(function (pair) {
                if (!pair[0]) return;
                var on = view === pair[1];
                pair[0].classList.toggle("active", on);
                pair[0].setAttribute("aria-selected", on ? "true" : "false");
            });
            if (starredPanel) starredPanel.hidden = view !== "starred";
            if (completePanel) completePanel.hidden = view !== "complete";
            grid.hidden = view !== "authors";
            if (searchInput && searchInput.parentElement) searchInput.parentElement.hidden = view !== "authors";
            if (sectionTitle) {
                sectionTitle.textContent = view === "starred" ? "★ Starred Priority Titles"
                    : (view === "complete" ? "✓ Completed Titles" : "Authors & Collections (" + AUTHORS.length + ")");
            }
            if (view === "starred") renderStarredPanel();
            if (view === "complete") renderCompletePanel();
            updateHomeCounts();
        }

        function renderHome(filterText) {
            state = loadState();
            var q = (filterText || "").trim().toLowerCase();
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
                if (q && a.name.toLowerCase().indexOf(q) === -1) return;
                shown++;

                var books = getBooksForAuthor(a, state);
                var doneSet = getCompletedSet(a.slug, state);
                var doneCount = books.filter(function (b) { return doneSet.has(b.id); }).length;

                var link = document.createElement("a");
                link.href = "authors/" + a.slug + ".html";
                link.className = "author-btn";

                var nameSpan = document.createElement("span");
                nameSpan.textContent = a.name;

                var badge = document.createElement("span");
                badge.className = "author-badge" + (books.length > 0 && doneCount === books.length ? " all-done" : "");
                badge.textContent = doneCount + " / " + books.length;

                link.appendChild(nameSpan);
                link.appendChild(badge);
                grid.appendChild(link);
            });

            if (shown === 0) {
                var empty = document.createElement("div");
                empty.className = "empty-state";
                empty.style.gridColumn = "1 / -1";
                empty.textContent = 'No authors match "' + filterText + '".';
                grid.appendChild(empty);
            }
            if (homeView === "starred") renderStarredPanel();
            if (homeView === "complete") renderCompletePanel();
        }

        renderHome("");
        if (searchInput) {
            searchInput.addEventListener("input", function () {
                renderHome(searchInput.value);
            });
        }
        if (homeTabAuthors) homeTabAuthors.addEventListener("click", function () { setHomeView("authors"); });
        if (homeTabStarred) homeTabStarred.addEventListener("click", function () { setHomeView("starred"); });
        if (homeTabComplete) homeTabComplete.addEventListener("click", function () { setHomeView("complete"); });
        setHomeView("authors");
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
            selectedIds.delete(bookId);
            saveState(state);
            render();
        }

        // Where a move sends a book from the current tab
        function moveTargetFor(bookId, doneSet) {
            if (activeTab === "checklist") return true;   // -> Complete
            if (activeTab === "complete") return false;   // -> Checklist
            return !doneSet.has(bookId);                  // Starred: flip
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

            if (countChecklist) countChecklist.textContent = String(checklistBooks.length);
            if (countComplete) countComplete.textContent = String(completeBooks.length);
            if (countStarred) countStarred.textContent = String(starredBooks.length);
            if (heroProgress) {
                heroProgress.textContent = completeBooks.length + " of " + allBooks.length + " Complete";
            }

            [[tabChecklist, "checklist"], [tabStarred, "starred"], [tabComplete, "complete"]].forEach(function (pair) {
                if (!pair[0]) return;
                var on = activeTab === pair[1];
                pair[0].classList.toggle("active", on);
                pair[0].setAttribute("aria-selected", on ? "true" : "false");
            });

            var currentBooks = activeTab === "checklist" ? checklistBooks : (activeTab === "complete" ? completeBooks : starredBooks);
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
                        if (activeTab === "starred") {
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
                        : "No starred titles yet. Tap the ☆ next to any book to prioritize it here.");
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

                if (book.meta || (activeTab === "starred" && isDone)) {
                    var metaEl = document.createElement("span");
                    metaEl.className = "book-meta";
                    if (book.meta) metaEl.appendChild(document.createTextNode(book.meta));
                    if (activeTab === "starred" && isDone) {
                        var badge = document.createElement("span");
                        badge.className = "status-badge complete";
                        badge.textContent = "✓ Complete";
                        metaEl.appendChild(badge);
                    }
                    mainDiv.appendChild(metaEl);
                }

                var starBtn = makeStarButton(book, stars, render);

                li.appendChild(toggleBtn);
                li.appendChild(mainDiv);
                li.appendChild(starBtn);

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

        if (bulkMoveBtn) {
            bulkMoveBtn.addEventListener("click", function () {
                var doneSet = getCompletedSet(slug, state);
                var ids = Array.from(selectedIds);
                if (activeTab === "starred") {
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

    initDarkMode();
    initDropdown();
    initHomePage();
    initAuthorPage();
})();
