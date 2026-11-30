const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

document.getElementById("year").textContent = new Date().getFullYear();

// ---------- Content creation: duplicate the film frames for an endless loop ----------
(() => {
  const track = document.getElementById("filmTrack");
  if (!track) return;
  [...track.querySelectorAll(".frame")].forEach((f) => {
    const copy = f.cloneNode(true);
    copy.classList.add("loop-copy");
    copy.setAttribute("aria-hidden", "true");
    track.appendChild(copy);
  });
})();

// ---------- Split "PORTFOLIO" into letters so they rise one by one ----------
const bigWord = document.getElementById("bigWord");
bigWord.innerHTML = [...bigWord.textContent]
  .map((ch, i) => `<span class="ch" style="--i:${i}">${ch}</span>`)
  .join("");

// ---------- Start the hero intro once the page is ready ----------
window.addEventListener("load", () => {
  requestAnimationFrame(() => document.body.classList.add("loaded"));
});
// fallback in case fonts/images are slow
setTimeout(() => document.body.classList.add("loaded"), 1500);

// ---------- Header background + hero parallax ----------
const header = document.getElementById("header");
const heroTitle = document.querySelector(".hero-title");
const person = document.getElementById("person");
let ticking = false;

function onScroll() {
  const y = window.scrollY;
  header.classList.toggle("scrolled", y > 40);
  if (!reduceMotion && y < window.innerHeight * 1.2) {
    // title drifts down and fades, photo moves slower -> depth effect
    heroTitle.style.transform = `translateY(${y * 0.35}px)`;
    heroTitle.style.opacity = String(Math.max(0, 1 - y / (window.innerHeight * 0.8)));
    person.style.transform = `translateY(${y * 0.12}px) scale(${1 + y * 0.0002})`;
  }
  ticking = false;
}
window.addEventListener("scroll", () => {
  if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
}, { passive: true });
onScroll();

// ---------- Reveal on scroll (cards pop in one after another) ----------
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("visible");
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.15 });

document.querySelectorAll(".reveal").forEach((el) => {
  const siblings = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
  el.style.transitionDelay = `${siblings.indexOf(el) * 0.12}s`;
  revealObserver.observe(el);
});

// ---------- Videos: autoplay (muted) when visible, click for sound ----------
const START_AT = 5; // seconds to skip at the start of every video (change this number if needed)
const videoObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    const v = entry.target;
    if (entry.isIntersecting) v.play().catch(() => {});
    else v.pause();
  });
}, { threshold: 0.4 });

document.querySelectorAll(".vcard").forEach((card) => {
  const video = card.querySelector("video");
  if (!video) return;
  videoObserver.observe(video);
  // show the video only once real playback starts, so no still thumbnail appears
  video.addEventListener("playing", () => video.classList.add("is-playing"));

  // skip the first few seconds of every video, and loop back to that point
  video.addEventListener("loadedmetadata", () => {
    if (video.duration > START_AT + 1 && video.currentTime < START_AT) video.currentTime = START_AT;
  });
  video.addEventListener("ended", () => {
    video.currentTime = video.duration > START_AT + 1 ? START_AT : 0;
    video.play().catch(() => {});
  });

  // sound on/off button (a real button, always clickable)
  const badge = document.createElement("button");
  badge.type = "button";
  badge.className = "sound";
  badge.textContent = "🔇";
  badge.setAttribute("aria-label", "Turn sound on");
  card.appendChild(badge);

  function toggleSound() {
    const v = card.querySelector("video");
    if (!v) return; // no video file yet
    const turnOn = v.muted;
    // mute every other video
    document.querySelectorAll(".vcard").forEach((other) => {
      const ov = other.querySelector("video");
      const ob = other.querySelector(".sound");
      if (ov && ov !== v) ov.muted = true;
      if (ob && ob !== badge) { ob.textContent = "🔇"; ob.setAttribute("aria-label", "Turn sound on"); other.classList.remove("unmuted"); }
    });
    v.muted = !turnOn;
    badge.textContent = turnOn ? "🔊" : "🔇";
    badge.setAttribute("aria-label", turnOn ? "Turn sound off" : "Turn sound on");
    card.classList.toggle("unmuted", turnOn);
    v.play().catch(() => {});
  }

  badge.addEventListener("click", (e) => { e.stopPropagation(); toggleSound(); });
  card.addEventListener("click", toggleSound);
});

// ==========================================================
// CONTENT CREATION — endless film loop moving sideways
// (also: drag with the mouse, swipe on phones, trackpad, arrow buttons)
// ==========================================================
const filmstrip = document.querySelector(".filmstrip");
const filmTrackEl = document.getElementById("filmTrack");
const reelBar = document.getElementById("reelBar");
const reelPrev = document.getElementById("reelPrev");
const reelNext = document.getElementById("reelNext");
let setWidth = 0; // width of one full set of frames

function measureLoop() {
  const first = filmTrackEl.querySelector(".frame:not(.loop-copy)");
  const firstCopy = filmTrackEl.querySelector(".frame.loop-copy");
  setWidth = first && firstCopy ? firstCopy.offsetLeft - first.offsetLeft : 0;
}

// keep the scroll position inside the first set; jumping by exactly one set looks identical
function wrapLoop() {
  if (!setWidth) return;
  let x = filmstrip.scrollLeft, shift = 0;
  // valid range is [1, setWidth + 1) so the two jumps can never trigger each other
  if (x >= setWidth + 1) shift = -setWidth;
  else if (x < 1) shift = setWidth;
  if (shift) {
    filmstrip.scrollLeft = x + shift;
    autoPos += shift;
    if (dragging) startScroll += shift;
  }
}

function updateReel() {
  wrapLoop();
  const p = setWidth ? (filmstrip.scrollLeft % setWidth) / setWidth : 0;
  reelBar.style.transform = `scaleX(${Math.max(0.04, p)})`;
}
filmstrip.addEventListener("scroll", () => requestAnimationFrame(updateReel), { passive: true });
window.addEventListener("resize", () => { measureLoop(); updateReel(); });
window.addEventListener("load", () => { measureLoop(); updateReel(); });

// arrow buttons: jump one frame at a time (the loop means they never run out)
function stepReel(dir) {
  const frames = [...filmTrackEl.querySelectorAll(".frame")];
  const left = filmstrip.scrollLeft;
  const base = filmstrip.getBoundingClientRect().left;
  const offsets = frames.map((f) => f.getBoundingClientRect().left - base + left - 40).sort((a, b) => a - b);
  let target = dir > 0 ? offsets.find((o) => o > left + 10) : [...offsets].reverse().find((o) => o < left - 10);
  if (target === undefined) target = left + dir * 300;
  filmstrip.scrollTo({ left: target, behavior: reduceMotion ? "auto" : "smooth" });
}
reelPrev.addEventListener("click", () => { pauseAuto(4000); stepReel(-1); });
reelNext.addEventListener("click", () => { pauseAuto(4000); stepReel(1); });

// keyboard: left / right arrows when the strip is focused
filmstrip.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") { e.preventDefault(); pauseAuto(); stepReel(1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); pauseAuto(); stepReel(-1); }
});

// click-and-drag with the mouse (touch devices already swipe natively).
// "dragging" only starts after the mouse really moves, so normal clicks still work.
let dragging = false, dragMoved = false, startX = 0, startScroll = 0;
filmstrip.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" || e.button !== 0) return;
  if (e.target.closest(".sound")) return; // let the sound button be a plain click
  dragging = true; dragMoved = false;
  startX = e.clientX; startScroll = filmstrip.scrollLeft;
});
window.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - startX;
  if (!dragMoved && Math.abs(dx) > 6) { dragMoved = true; filmstrip.classList.add("dragging"); }
  if (dragMoved) { filmstrip.scrollLeft = startScroll - dx; pauseAuto(); }
});
window.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  filmstrip.classList.remove("dragging");
  setTimeout(() => { dragMoved = false; }, 0);
});
// a drag should not count as a click (which would toggle the sound)
filmstrip.addEventListener("click", (e) => {
  if (dragMoved) { e.stopPropagation(); e.preventDefault(); }
}, true);

// ---------- continuous motion in one direction, looping forever ----------
// Pauses while you hover, drag, use the arrows, or listen to a video with sound.
const AUTO_SPEED = 0.6;      // pixels per frame — raise to move faster
let autoPos = 0, autoPausedUntil = 0, hovering = false;

function pauseAuto(ms = 2500) { autoPausedUntil = performance.now() + ms; }
filmstrip.addEventListener("mouseenter", () => { hovering = true; });
filmstrip.addEventListener("mouseleave", () => { hovering = false; pauseAuto(800); });
filmstrip.addEventListener("touchstart", () => pauseAuto(4000), { passive: true });
filmstrip.addEventListener("wheel", () => pauseAuto(), { passive: true });

function autoTick(now) {
  const listening = filmstrip.querySelector(".vcard.unmuted");
  // if the user moved the strip, continue from where they left it
  if (Math.abs(filmstrip.scrollLeft - autoPos) > 2) autoPos = filmstrip.scrollLeft;
  if (setWidth && !hovering && !dragging && !listening && now > autoPausedUntil) {
    autoPos += AUTO_SPEED;
    if (autoPos >= setWidth + 1) autoPos -= setWidth;   // seamless jump back to the identical first set
    filmstrip.scrollLeft = autoPos;
  }
  requestAnimationFrame(autoTick);
}

measureLoop();
filmstrip.scrollLeft = 1; autoPos = 1;
updateReel();
window.addEventListener("load", () => { if (filmstrip.scrollLeft < 1) filmstrip.scrollLeft = 1; });
if (!reduceMotion) requestAnimationFrame(autoTick);

// running timecode on each frame (hh:mm:ss of the video)
document.querySelectorAll(".frame").forEach((frame) => {
  const v = frame.querySelector("video");
  const tc = frame.querySelector(".tc");
  if (!v || !tc) return;
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  v.addEventListener("timeupdate", () => {
    const t = v.currentTime;
    tc.textContent = `${pad(t / 3600)}:${pad((t % 3600) / 60)}:${pad(t % 60)}`;
  });
});
