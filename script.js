/* ---------- Intro ---------- */
const intro = document.getElementById("intro");
const introBrand = document.getElementById("introBrand");
const logo = document.getElementById("logo");
const cta = document.getElementById("cta");
const site = document.getElementById("site");

let introDone = false;

// 0.6s brand fades in, 1.5s brackets spread, 2.8s white bar, 3.8s brand flies to corner
setTimeout(() => introBrand.classList.add("show"), 600);
setTimeout(() => introBrand.classList.add("expanded"), 1500);
setTimeout(() => cta.classList.add("show"), 2800);
setTimeout(endIntro, 3800);

function endIntro() {
  if (introDone) return;
  introDone = true;

  const from = introBrand.getBoundingClientRect();
  const to = logo.getBoundingClientRect();

  const scale = to.width / from.width;
  const dx = to.left - from.left;
  const dy = to.top - from.top;

  // Pin the brand where it is, with top-left as the origin
  introBrand.style.transition = "none";
  introBrand.style.left = from.left + "px";
  introBrand.style.top = from.top + "px";
  introBrand.style.transform = "none";
  introBrand.style.transformOrigin = "0 0";
  void introBrand.offsetWidth; // force reflow

  // Fly to the corner and turn dark
  introBrand.style.transition =
    "transform 1.3s cubic-bezier(0.7, 0, 0.2, 1), color 1.3s ease";
  introBrand.classList.add("dark");
  introBrand.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;

  // Fade the intro background and reveal the page
  intro.classList.add("hide");
  site.classList.add("show");

  // Swap in the real header logo once the brand lands on it
  setTimeout(() => {
    logo.classList.add("visible");
    introBrand.style.display = "none";
  }, 1300);
}

/* ---------- Navbar hover indicator ---------- */
const nav = document.getElementById("nav");
const navIndicator = document.getElementById("navIndicator");
const navLinks = nav.querySelectorAll("a");

function moveIndicator(link) {
  navIndicator.style.left = link.offsetLeft + "px";
  navIndicator.style.width = link.offsetWidth + "px";
  navIndicator.classList.add("visible");
}

navLinks.forEach((link) => {
  link.addEventListener("mouseenter", () => moveIndicator(link));
});

nav.addEventListener("mouseleave", () => {
  navIndicator.classList.remove("visible");
});

/* ---------- Step-based sections ---------- */
const track = document.getElementById("track");
const stage = document.getElementById("stage");
const root = document.documentElement;
const expPanel = document.getElementById("experience");
const projPanel = document.getElementById("projects");
const projGrid = document.getElementById("projGrid");
const skillCards = document.querySelectorAll(".skill-card");
const DECK_SIZE = skillCards.length;

// The page does not scroll natively: the stage is fixed and steps play one at a time
track.style.height = "100vh";
root.style.overflow = "hidden";
document.body.style.overflow = "hidden";

const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const KEYS = ["expand", "skills", "deck", "expP", "xo", "pj", "po", "cn"];
const STEP_DURATION = 1100; // ms each step takes to play
const COOLDOWN = 160;      // ms of rest after a step before the next one can start

// One scroll = one section. Skills is a single step; its cards are picked by click or arrow keys.
const STEPS = [
  { name: "home" },
  { name: "about", expand: 1 },
  { name: "skills", skills: 1 },
  { name: "experience", expP: 2 },
  { name: "projects", xo: 1, pj: 2 },
  { name: "connect", po: 1, cn: 1 },
];

// Full target state for each step (changes accumulate from one step to the next)
const VALUES = [];
let base = { expand: 0, skills: 0, deck: 0, expP: 0, xo: 0, pj: 0, po: 0, cn: 0 };
STEPS.forEach((s) => {
  const { name, ...changes } = s;
  base = { ...base, ...changes };
  VALUES.push(base);
});

// Step index for each nav link
const NAV_STEP = { home: 0, about: 1, skills: 2, experience: 3, projects: 4 };
const NAV_LINKS = {
  home: nav.querySelector('[data-target="home"]'),
  about: nav.querySelector('[data-target="about"]'),
  skills: nav.querySelector('[data-target="skills"]'),
  experience: nav.querySelector('[data-target="experience"]'),
  projects: nav.querySelector('[data-target="projects"]'),
};

const SKILLS_STEP = 2;
let deckPick = 0;   // which skill card is at the front; kept when moving between sections
let current = { ...VALUES[0] };
let activeStep = 0;
let busy = false;
let frameId = null;

// Places each skill card in the stack based on the deck position
function renderDeck(deck) {
  skillCards.forEach((card, i) => {
    const rel = i - deck;
    let slot;
    let op;

    if (rel > 0) {
      slot = rel;
      op = 1;
    } else if (rel > -1) {
      slot = rel;
      op = 1 + rel;
    } else {
      slot = rel + DECK_SIZE;
      op = Math.min(1, -rel - 1);
    }

    card.style.setProperty("--slot", slot.toFixed(3));
    card.style.setProperty("--op", op.toFixed(3));
    card.style.setProperty("--z", slot < 0 ? "0" : String(Math.round(10 - slot * 2)));
  });
}

function apply(v) {
  stage.classList.toggle("about-mode", v.expand > 0.01);
  stage.classList.toggle("full", v.expand >= 0.99);
  stage.style.setProperty("--t", v.expand.toFixed(3));

  root.style.setProperty("--s", v.skills.toFixed(3));
  root.style.setProperty("--a", clamp01(v.skills * 2).toFixed(3));
  root.style.setProperty("--k", clamp01((v.skills - 0.5) * 2).toFixed(3));
  root.style.setProperty("--e", clamp01(v.expP).toFixed(3));
  root.style.setProperty("--x", clamp01(v.expP - 1).toFixed(3));
  root.style.setProperty("--xo", clamp01(v.xo).toFixed(3));
  root.style.setProperty("--pr", clamp01(v.pj).toFixed(3));
  root.style.setProperty("--ps", clamp01(v.pj - 1).toFixed(3));
  root.style.setProperty("--po", clamp01(v.po).toFixed(3));
  root.style.setProperty("--cn", clamp01(v.cn).toFixed(3));

  // Hide panels once they have faded away
  expPanel.classList.toggle("gone", v.xo >= 0.999);
  projPanel.classList.toggle("gone", v.po >= 0.999);

  // Project columns respond to hover/click only once the split is done and not fading
  const ready = v.pj >= 1.8 && v.po <= 0.001;
  projGrid.classList.toggle("ready", ready);
  if (!ready) projGrid.classList.remove("is-open");

  // Logo switches to the dark look once the background is dark
  document.body.classList.toggle("is-dark", v.cn > 0.01);

  renderDeck(v.deck);

  // Highlight the nav link for the section the current step belongs to
  const sectionName = STEPS[activeStep].name;
  Object.entries(NAV_LINKS).forEach(([name, link]) => {
    link.classList.toggle("active", name === sectionName);
  });
}

// Plays the animation from the current state to a step's target state
function tweenTo(index) {
  const from = { ...current };
  // The skills pick is kept on every step, so moving between sections never resets the deck
  const to = { ...VALUES[index], deck: deckPick };
  const start = performance.now();

  busy = true;
  activeStep = index;
  cancelAnimationFrame(frameId);

  const frame = (now) => {
    const t = Math.min((now - start) / STEP_DURATION, 1);
    const e = easeInOutSine(t);// ease in-out

    KEYS.forEach((k) => {
      current[k] = from[k] + (to[k] - from[k]) * e;
    });
    apply(current);

    if (t < 1) {
      frameId = requestAnimationFrame(frame);
    } else {
      frameId = null;
      setTimeout(() => {
        busy = false;
      }, COOLDOWN);
    }
  };

  frameId = requestAnimationFrame(frame);
}

// Next (+1) or previous (-1) section
function go(dir) {
  if (busy) return;
  const next = Math.min(Math.max(activeStep + dir, 0), STEPS.length - 1);
  if (next === activeStep) return;
  tweenTo(next);
}

function goTo(index) {
  if (busy || index === activeStep) return;
  tweenTo(index);
}

// Bring a skill card to the front (only while the Skills section is showing)
function pickSkill(i) {
  if (busy || activeStep !== SKILLS_STEP) return;
  const next = Math.min(Math.max(i, 0), DECK_SIZE - 1);
  if (next === deckPick) return;
  deckPick = next;
  tweenTo(SKILLS_STEP);
}

apply(current);

/* ---------- Input: one gesture = one section ---------- */
// A gesture is a burst of wheel events with no long pause between them.
// A mouse notch or trackpad flick is one gesture. Momentum that arrives while a step is
// animating belongs to the same gesture, so it cannot trigger a second step.
const GESTURE_GAP = 180; // ms of silence that ends a gesture
let lastWheelTime = 0;
let gestureUsed = false;

window.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const now = performance.now();
    const gap = now - lastWheelTime;
    lastWheelTime = now;

    if (gap > GESTURE_GAP) gestureUsed = false; // a new gesture starts
    if (gestureUsed) return;
    if (Math.abs(e.deltaY) < 4) return;

    gestureUsed = true; // this gesture is spent, even if the step is still animating
    if (busy) return;
    go(e.deltaY > 0 ? 1 : -1);
  },
  { passive: false }
);

// Touch swipe
let touchStartY = null;
window.addEventListener(
  "touchstart",
  (e) => {
    touchStartY = e.touches[0].clientY;
  },
  { passive: true }
);

window.addEventListener(
  "touchmove",
  (e) => {
    e.preventDefault();
  },
  { passive: false }
);

window.addEventListener("touchend", (e) => {
  if (touchStartY === null) return;
  const dy = touchStartY - e.changedTouches[0].clientY;
  touchStartY = null;
  if (Math.abs(dy) > 40) go(dy > 0 ? 1 : -1);
});

// Keyboard
const NEXT_KEYS = ["ArrowDown", "PageDown", " "];
const PREV_KEYS = ["ArrowUp", "PageUp"];

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeProject();
    return;
  }
  // Let Space and arrows work normally on a focused project column
  if (e.target.getAttribute && e.target.getAttribute("role") === "button") {
    if (e.key === " ") return;
  }

  // Left/right pick a skill while the Skills section is showing
  if (activeStep === SKILLS_STEP && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    e.preventDefault();
    pickSkill(deckPick + (e.key === "ArrowRight" ? 1 : -1));
    return;
  }

  if (NEXT_KEYS.includes(e.key)) {
    e.preventDefault();
    go(1);
  } else if (PREV_KEYS.includes(e.key)) {
    e.preventDefault();
    go(-1);
  }
});

// Bring a skill card to the front (only while the Skills section is showing)
function pickSkill(i) {
  if (busy || activeStep !== SKILLS_STEP) return;
  const next = Math.min(Math.max(i, 0), DECK_SIZE - 1);
  if (next === deckPick) return;
  deckPick = next;
  skillCards.forEach((c) => c.classList.remove("open"));
  tweenTo(SKILLS_STEP);
}
/* ---------- Skills: tap or click a card to open it; keyboard works too ---------- */
skillCards.forEach((card, i) => {
  card.setAttribute("tabindex", "0");
  card.setAttribute("role", "button");

  card.addEventListener("click", (e) => {
    if (activeStep !== SKILLS_STEP) return;
    e.stopPropagation();
    const wasOpen = card.classList.contains("open");
    skillCards.forEach((c) => c.classList.remove("open"));
    pickSkill(i);
    if (!wasOpen) card.classList.add("open");
  });

  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      card.click();
    }
  });
});

// Tapping anywhere else closes an open card
document.addEventListener("click", () => {
  skillCards.forEach((c) => c.classList.remove("open"));
});
/* ---------- Projects: select, slide left, expand details ---------- */
const projCols = projGrid.querySelectorAll(".proj-col");
const projInfos = projGrid.querySelectorAll(".proj-info");

function openProject(col) {
  const idx = col.dataset.project;
  projCols.forEach((c) => c.classList.toggle("is-selected", c === col));
  projInfos.forEach((info) => info.classList.toggle("is-active", info.dataset.info === idx));
  projGrid.classList.add("is-open");
}

function closeProject() {
  if (!projGrid.classList.contains("is-open")) return;
  projGrid.classList.remove("is-open");
  projCols.forEach((c) => c.classList.remove("is-selected"));
  // Hide the old details after the collapse animation finishes
  setTimeout(() => {
    if (!projGrid.classList.contains("is-open")) {
      projInfos.forEach((info) => info.classList.remove("is-active"));
    }
  }, 600);
}

projCols.forEach((col) => {
  col.addEventListener("click", () => {
    if (!projGrid.classList.contains("is-open")) openProject(col);
  });
  col.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !projGrid.classList.contains("is-open")) openProject(col);
  });
});

document.querySelectorAll(".proj-close").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    closeProject();
  });
});

/* ---------- Nav clicks: play the animation up to that section ---------- */
navLinks.forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    const idx = NAV_STEP[link.dataset.target];
    if (idx !== undefined) goTo(idx);
  });
});