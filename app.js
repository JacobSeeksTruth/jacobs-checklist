/* =====================================================================
   Jacob's Library Checklist — Interactive State, Tabs, Dark Mode
   ===================================================================== */
(function () {
    "use strict";

    var DARK_KEY = "jacobsChecklistDarkMode";
    var STATE_KEY = "jacobsChecklistState_v1";

    var AUTHORS = window.JACOBS_CHECKLIST_AUTHORS || [];

    // Alphabetical sort (A–Z), accent- and case-insensitive
    function compareAlpha(a, b) {
        return String(a || "").localeCompare(String(b || ""), "en", { sensitivity: "base" });
    }

    // Keep the author grid in A–Z order even if authors are added later
    AUTHORS = AUTHORS.slice().sort(function (a, b) { return compareAlpha(a.name, b.name); });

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

    function getBooksForAuthor(author, state) {
        var extra = Array.isArray(state.custom[author.slug]) ? state.custom[author.slug] : [];
        // Always return books (including custom additions) in A–Z order
        return author.books.concat(extra).sort(function (a, b) { return compareAlpha(a.title, b.title); });
    }

    function getCompletedSet(slug, state) {
        var arr = Array.isArray(state.completed[slug]) ? state.completed[slug] : [];
        return new Set(arr);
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
        var searchInput = document.getElementById("authorSearch");
        var summaryCount = document.getElementById("librarySummaryCount");
        var progressFill = document.getElementById("libraryProgressFill");

        function renderHome(filterText) {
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
        }

        renderHome("");
        if (searchInput) {
            searchInput.addEventListener("input", function () {
                renderHome(searchInput.value);
            });
        }
    }

    // ===== Author Page =====
    function initAuthorPage() {
        var slug = document.body.getAttribute("data-author-slug");
        if (!slug) return;

        var author = AUTHORS.find(function (a) { return a.slug === slug; });
        if (!author) return;

        var state = loadState();
        var activeTab = "checklist"; // "checklist" | "complete"
        var selectedIds = new Set();

        var tabChecklist = document.getElementById("tabChecklist");
        var tabComplete = document.getElementById("tabComplete");
        var countChecklist = document.getElementById("countChecklist");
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
            selectedIds.delete(bookId);
            saveState(state);
            render();
        }

        function render() {
            var allBooks = getBooksForAuthor(author, state);
            var doneSet = getCompletedSet(slug, state);

            var checklistBooks = [];
            var completeBooks = [];
            allBooks.forEach(function (b) {
                if (doneSet.has(b.id)) completeBooks.push(b);
                else checklistBooks.push(b);
            });

            if (countChecklist) countChecklist.textContent = String(checklistBooks.length);
            if (countComplete) countComplete.textContent = String(completeBooks.length);
            if (heroProgress) {
                heroProgress.textContent = completeBooks.length + " of " + allBooks.length + " Complete";
            }

            if (tabChecklist && tabComplete) {
                tabChecklist.classList.toggle("active", activeTab === "checklist");
                tabComplete.classList.toggle("active", activeTab === "complete");
                tabChecklist.setAttribute("aria-selected", activeTab === "checklist" ? "true" : "false");
                tabComplete.setAttribute("aria-selected", activeTab === "complete" ? "true" : "false");
            }

            var currentBooks = activeTab === "checklist" ? checklistBooks : completeBooks;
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
                        bulkMoveBtn.textContent = activeTab === "checklist"
                            ? "Move Checked to Complete (" + selCount + ")"
                            : "Move Checked to Checklist (" + selCount + ")";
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
                    : "No completed titles yet. Check off books in the Checklist tab and tap Move to Complete.";
                bookListEl.appendChild(empty);
                return;
            }

            currentBooks.forEach(function (book) {
                var isChecked = selectedIds.has(book.id);
                var isCustom = book.id.indexOf("custom-") === 0;

                var li = document.createElement("li");
                li.className = "book-row" + (isChecked ? " checked" : "");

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
                mainDiv.addEventListener("click", handleToggle);

                var titleEl = document.createElement("div");
                titleEl.className = "book-title";
                titleEl.textContent = book.title;
                mainDiv.appendChild(titleEl);

                if (book.meta) {
                    var metaEl = document.createElement("span");
                    metaEl.className = "book-meta";
                    metaEl.textContent = book.meta;
                    mainDiv.appendChild(metaEl);
                }

                li.appendChild(toggleBtn);
                li.appendChild(mainDiv);

                if (isChecked || isCustom) {
                    var actions = document.createElement("div");
                    actions.className = "row-actions";

                    if (isChecked) {
                        var moveBtn = document.createElement("button");
                        moveBtn.type = "button";
                        moveBtn.className = "row-move-btn";
                        moveBtn.textContent = activeTab === "checklist" ? "Move to Complete →" : "← Move to Checklist";
                        moveBtn.addEventListener("click", function (ev) {
                            ev.stopPropagation();
                            moveIds([book.id], activeTab === "checklist");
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

        if (tabChecklist) {
            tabChecklist.addEventListener("click", function () {
                activeTab = "checklist";
                selectedIds.clear();
                render();
            });
        }
        if (tabComplete) {
            tabComplete.addEventListener("click", function () {
                activeTab = "complete";
                selectedIds.clear();
                render();
            });
        }
        if (bulkMoveBtn) {
            bulkMoveBtn.addEventListener("click", function () {
                moveIds(Array.from(selectedIds), activeTab === "checklist");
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
