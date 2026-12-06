
"use strict";

/* 1. CONFIGURATION */

const CONFIG = {
    totalRounds: 5,
    minDelay: 1500,
    maxDelay: 4500,
    nextRoundDelay: 1300,
    storageKey: "reactionLabRecords",
    maxSavedRecords: 10
};


/* 2. GAME STATE */

function createInitialState() {
    return {
        status: "idle",
        round: 0,
        falseClicks: 0,
        reactionTimes: [],
        attempts: [],
        startTime: 0
    };
}

let gameState = createInitialState();

let delayTimer = null;
let nextTimer = null;
let sessionSaved = false;


/* 3. STATE & CALCULATION LOGIC */

function calculateStats(times) {
    if (!times.length) {
        return {
            best: null,
            average: null,
            successful: 0
        };
    }

    return {
        best: Math.min(...times),

        average: Math.round(
            times.reduce((sum, time) => sum + time, 0) /
            times.length
        ),

        successful: times.length
    };
}

function startSession() {
    gameState = createInitialState();
    sessionSaved = false;
}

function startAttempt() {
    gameState = {
        ...gameState,
        status: "waiting",
        round: gameState.round + 1
    };
}

function activateSignal() {
    if (gameState.status !== "waiting") return;

    gameState = {
        ...gameState,
        status: "go",
        startTime: performance.now()
    };
}

function recordFalseClick() {
    if (gameState.status !== "waiting") return;

    gameState = {
        ...gameState,
        status: "feedback",
        falseClicks: gameState.falseClicks + 1,
        attempts: [
            ...gameState.attempts,
            {
                number: gameState.round,
                time: null,
                false: true
            }
        ]
    };
}

function recordReaction() {
    if (gameState.status !== "go") return null;

    const reactionTime = Math.round(
        performance.now() - gameState.startTime
    );

    gameState = {
        ...gameState,
        status: "feedback",

        reactionTimes: [
            ...gameState.reactionTimes,
            reactionTime
        ],

        attempts: [
            ...gameState.attempts,
            {
                number: gameState.round,
                time: reactionTime,
                false: false
            }
        ]
    };

    return reactionTime;
}


/* 4. LOCAL STORAGE */

function loadRecords() {
    try {
        const saved = localStorage.getItem(CONFIG.storageKey);

        if (!saved) return [];

        const records = JSON.parse(saved);

        if (!Array.isArray(records)) return [];

        return records.filter(record =>
            record &&
            Number.isFinite(record.best) &&
            Number.isFinite(record.average) &&
            Number.isFinite(record.falseClicks) &&
            Number.isFinite(record.successful) &&
            typeof record.date === "string"
        );

    } catch (error) {
        console.warn("Unable to load saved records:", error);
        return [];
    }
}

let savedRecords = loadRecords();

function saveSessionRecord() {
    if (sessionSaved) return;

    const stats = calculateStats(gameState.reactionTimes);

    if (!stats.successful) return;

    const newRecord = {
        id: Date.now(),
        date: new Date().toISOString(),
        best: stats.best,
        average: stats.average,
        successful: stats.successful,
        falseClicks: gameState.falseClicks
    };

    savedRecords = [
        ...savedRecords,
        newRecord
    ]
        .sort((a, b) => a.best - b.best)
        .slice(0, CONFIG.maxSavedRecords);

    try {
        localStorage.setItem(
            CONFIG.storageKey,
            JSON.stringify(savedRecords)
        );

        sessionSaved = true;

    } catch (error) {
        console.warn("Unable to save records:", error);
    }
}

function getPersonalBest() {
    if (!savedRecords.length) return null;

    return Math.min(
        ...savedRecords.map(record => record.best)
    );
}


/* 5. DOM ELEMENTS */

const elements = {
    area: document.getElementById("reactionArea"),
    title: document.getElementById("reactionTitle"),
    description: document.getElementById("reactionText"),
    icon: document.getElementById("reactionIcon"),

    startBtn: document.getElementById("startBtn"),
    restartBtn: document.getElementById("restartBtn"),

    gameScreen: document.getElementById("gameScreen"),
    resultsScreen: document.getElementById("resultsScreen"),

    round: document.getElementById("round"),
    progress: document.querySelectorAll("#progress span"),

    best: document.getElementById("best"),
    average: document.getElementById("average"),
    falseClicks: document.getElementById("falseClicks"),
    personalBest: document.getElementById("personalBest"),

    finalBest: document.getElementById("finalBest"),
    finalAverage: document.getElementById("finalAverage"),
    finalFalse: document.getElementById("finalFalse"),
    successful: document.getElementById("successful"),
    finalPersonalBest: document.getElementById("finalPersonalBest"),

    attemptList: document.getElementById("attemptList"),
    recordHistory: document.getElementById("recordHistory")
};


/* 6. DOM RENDERING */

function setDisplay(mode, heading, message, emoji) {
    if (!elements.area) return;

    elements.area.className = "reaction-area " + mode;

    if (elements.title) {
        elements.title.textContent = heading;
    }

    if (elements.description) {
        elements.description.textContent = message;
    }

    if (elements.icon) {
        elements.icon.textContent = emoji;
    }
}

function renderStats() {
    const stats = calculateStats(gameState.reactionTimes);

    if (elements.best) {
        elements.best.textContent =
            stats.best !== null ? `${stats.best} ms` : "—";
    }

    if (elements.average) {
        elements.average.textContent =
            stats.average !== null ? `${stats.average} ms` : "—";
    }

    if (elements.falseClicks) {
        elements.falseClicks.textContent =
            gameState.falseClicks;
    }

    const personalBest = getPersonalBest();

    if (elements.personalBest) {
        elements.personalBest.textContent =
            personalBest !== null ? `${personalBest} ms` : "—";
    }
}

function renderRound() {
    if (!elements.round) return;

    elements.round.textContent =
        `ATTEMPT ${gameState.round} / ${CONFIG.totalRounds}`;
}

function renderProgress() {
    gameState.attempts.forEach(attempt => {
        const bar = elements.progress[attempt.number - 1];

        if (!bar) return;

        bar.className = attempt.false ? "failed" : "done";
    });
}

function renderAttemptHistory() {
    if (!elements.attemptList) return;

    elements.attemptList.replaceChildren();

    gameState.attempts.forEach(attempt => {
        const row = document.createElement("div");
        row.className = "attempt-row";

        const name = document.createElement("span");
        name.className = "attempt-name";
        name.textContent = `Attempt ${attempt.number}`;

        const result = document.createElement("span");

        if (attempt.false) {
            result.className = "attempt-time fail";
            result.textContent = "False Start";
        } else {
            result.className = "attempt-time";
            result.textContent = `${attempt.time} ms`;
        }

        row.append(name, result);
        elements.attemptList.appendChild(row);
    });
}

function renderRecordHistory() {
    if (!elements.recordHistory) return;

    elements.recordHistory.replaceChildren();

    if (!savedRecords.length) {
        const empty = document.createElement("p");

        empty.className = "attempt-name";
        empty.textContent = "No saved records yet.";

        elements.recordHistory.appendChild(empty);
        return;
    }

    savedRecords.forEach((record, index) => {
        const row = document.createElement("div");
        row.className = "attempt-row";

        const name = document.createElement("span");
        name.className = "attempt-name";

        name.textContent =
            `#${index + 1} · ${new Date(record.date).toLocaleDateString()}`;

        const result = document.createElement("span");
        result.className = "attempt-time";
        result.textContent = `${record.best} ms`;

        row.append(name, result);

        elements.recordHistory.appendChild(row);
    });
}

function renderResults() {
    const stats = calculateStats(gameState.reactionTimes);

    if (elements.finalBest) {
        elements.finalBest.textContent =
            stats.best !== null ? `${stats.best} ms` : "N/A";
    }

    if (elements.finalAverage) {
        elements.finalAverage.textContent =
            stats.average !== null ? `${stats.average} ms` : "N/A";
    }

    if (elements.successful) {
        elements.successful.textContent =
            `${stats.successful} / ${CONFIG.totalRounds}`;
    }

    if (elements.finalFalse) {
        elements.finalFalse.textContent =
            gameState.falseClicks;
    }

    const personalBest = getPersonalBest();

    if (elements.finalPersonalBest) {
        elements.finalPersonalBest.textContent =
            personalBest !== null ? `${personalBest} ms` : "N/A";
    }

    renderAttemptHistory();
    renderRecordHistory();
}


/* 7. GAME CONTROLLER */

function clearTimers() {
    clearTimeout(delayTimer);
    clearTimeout(nextTimer);

    delayTimer = null;
    nextTimer = null;
}

function resetTest() {
    clearTimers();

    startSession();

    elements.progress.forEach(bar => {
        bar.className = "";
    });

    if (elements.gameScreen) {
        elements.gameScreen.classList.remove("hidden");
    }

    if (elements.resultsScreen) {
        elements.resultsScreen.classList.remove("show");
    }

    if (elements.startBtn) {
        elements.startBtn.classList.remove("hidden");
    }

    renderStats();
    renderRound();

    setDisplay(
        "",
        "Ready to test?",
        "Press the start button to begin your challenge.",
        "🎯"
    );
}

function startTest() {
    resetTest();

    if (elements.startBtn) {
        elements.startBtn.classList.add("hidden");
    }

    // Move keyboard focus to the reaction area.
    // The area must have tabindex="0" in index.html.
    if (elements.area) {
        elements.area.focus();
    }

    nextRound();
}

function nextRound() {
    if (gameState.round >= CONFIG.totalRounds) {
        showResults();
        return;
    }

    startAttempt();

    renderRound();

    setDisplay(
        "waiting",
        "Wait for green...",
        "Stay focused. Don't click too early!",
        "🔴"
    );

    const randomDelay =
        Math.random() *
        (CONFIG.maxDelay - CONFIG.minDelay) +
        CONFIG.minDelay;

    delayTimer = setTimeout(() => {
        activateSignal();

        setDisplay(
            "go",
            "CLICK NOW!",
            "React as quickly as possible!",
            "🟢"
        );

    }, randomDelay);
}

function handleReaction() {
    if (gameState.status === "waiting") {
        clearTimeout(delayTimer);
        delayTimer = null;

        recordFalseClick();

        renderStats();
        renderProgress();

        setDisplay(
            "waiting",
            "Too early!",
            "You clicked before the signal. Let's try again.",
            "⚠️"
        );

        nextTimer = setTimeout(
            nextRound,
            CONFIG.nextRoundDelay
        );

        return;
    }

    if (gameState.status === "go") {
        const reactionTime = recordReaction();

        if (reactionTime === null) return;

        renderStats();
        renderProgress();

        setDisplay(
            "finished",
            `${reactionTime} ms`,
            "Reaction recorded! Get ready for the next round.",
            "⚡"
        );

        nextTimer = setTimeout(
            nextRound,
            CONFIG.nextRoundDelay
        );
    }
}

function showResults() {
    gameState = {
        ...gameState,
        status: "finished"
    };

    saveSessionRecord();

    if (elements.gameScreen) {
        elements.gameScreen.classList.add("hidden");
    }

    if (elements.resultsScreen) {
        elements.resultsScreen.classList.add("show");
    }

    renderStats();
    renderResults();

    // Move focus to results heading if available.
    const resultsHeading =
        elements.resultsScreen?.querySelector("h1, h2");

    if (resultsHeading) {
        if (!resultsHeading.hasAttribute("tabindex")) {
            resultsHeading.setAttribute("tabindex", "-1");
        }

        resultsHeading.focus();
    }
}


/*  8. ACCESSIBILITY & EVENT LISTENERS */

// Mouse and touch interaction
if (elements.area) {
    elements.area.addEventListener("click", handleReaction);
}

// Global keyboard interaction
document.addEventListener("keydown", event => {

    // Only handle keyboard input during an active test.
    const isActive =
        gameState.status === "waiting" ||
        gameState.status === "go";

    if (!isActive) return;

    // Ignore repeated key events.
    if (event.repeat) return;

    // Only accept Space and Enter.
    if (
        event.code !== "Space" &&
        event.code !== "Enter"
    ) {
        return;
    }

    // Don't interfere with typing or other interactive controls.
    const target = event.target;

    if (
        target instanceof HTMLElement &&
        (
            target.isContentEditable ||
            target.matches(
                "input, textarea, select, button, a, [role='textbox']"
            )
        )
    ) {
        return;
    }

    // Prevent Space from scrolling the page.
    event.preventDefault();

    handleReaction();
});

// Start button
if (elements.startBtn) {
    elements.startBtn.addEventListener("click", startTest);
}

// Restart button
if (elements.restartBtn) {
    elements.restartBtn.addEventListener("click", startTest);
}


/* 9. INITIALIZATION */

function initializeApp() {
    resetTest();

    renderRecordHistory();
}

initializeApp();
