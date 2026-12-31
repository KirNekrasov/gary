import "./index.css";

import { registerSW } from "virtual:pwa-register";
import { createFireworks } from "./fireworks";

// Register service worker for offline support
registerSW({ immediate: true });

const btn = document.getElementById("btn") as HTMLButtonElement;
const gary = document.getElementById("gary") as HTMLImageElement;
const soundButton = document.getElementById("sound") as HTMLButtonElement;
const hint = document.getElementById("hint") as HTMLParagraphElement;
const idleHint = hint.textContent;
const paws = document.querySelectorAll(".progress svg");
const fireworks = createFireworks(
  document.getElementById("fireworks") as HTMLCanvasElement,
);
const year = document.querySelector(".year") as HTMLElement;
const now = new Date();
year.textContent = String(now.getFullYear() + (now.getMonth() === 11 ? 1 : 0));

const tapAudio = new Audio("gary.mp3");
const partyAudio = new Audio("song.mp3");
const allSounds = [tapAudio, partyAudio];

for (const sound of allSounds) {
  sound.preload = "auto";
  sound.load();
}

soundButton.addEventListener("click", () => {
  const muted = !tapAudio.muted;
  for (const sound of allSounds) sound.muted = muted;
  soundButton.setAttribute("aria-pressed", String(!muted));
  soundButton.title = muted ? "Unmute sound" : "Mute sound";
});

const PARTY_WINDOW_MS = 2000;
const PARTY_BPM = 160;
const BEATS_PER_BAR = 4;
const PARTY_BAR_DURATION_S = (60 / PARTY_BPM) * BEATS_PER_BAR;
gary.style.setProperty("--party-bar-duration", `${PARTY_BAR_DURATION_S}s`);

let pressTimestamps: number[] = [];
let isPartyActive = false;
let expiryTimer: number;

const updateProgress = () => {
  clearTimeout(expiryTimer);
  const now = performance.now();
  pressTimestamps = pressTimestamps.filter(
    (time) => now - time < PARTY_WINDOW_MS,
  );
  const count = pressTimestamps.length;
  const lit = isPartyActive ? paws.length - count : count;
  paws.forEach((paw, index) => {
    paw.classList.toggle("lit", index < lit);
  });
  if (pressTimestamps.length) {
    expiryTimer = window.setTimeout(
      updateProgress,
      Math.ceil(pressTimestamps[0] + PARTY_WINDOW_MS - now),
    );
  }
};

const playSound = (audio: HTMLAudioElement) => {
  audio.currentTime = 0;
  audio.play().catch((error) => {
    // A quick second tap can interrupt playback before the first sound starts.
    if (error.name !== "AbortError") console.warn("Audio unavailable", error);
  });
};

const setParty = (active: boolean) => {
  isPartyActive = active;
  pressTimestamps = [];
  updateProgress();
  gary.classList.remove("shaking");
  gary.classList.toggle("party-sway", active);
  hint.textContent = active ? "5 quick taps to stop the party" : idleHint;

  if (active) {
    tapAudio.pause();
    fireworks.start();
    playSound(partyAudio);
  } else {
    partyAudio.pause();
    partyAudio.currentTime = 0;
    fireworks.stop();
  }
};

partyAudio.addEventListener("ended", () => setParty(false));

const registerPress = () => {
  pressTimestamps.push(performance.now());
  updateProgress();

  if (pressTimestamps.length >= paws.length) {
    setParty(!isPartyActive);
    return;
  }

  fireworks.burst();
  if (isPartyActive) {
    return;
  }

  playSound(tapAudio);
  gary.classList.add("shaking");
};

btn.addEventListener("pointerdown", (event) => {
  if (event.button === 0) registerPress();
});

// Keyboard and assistive clicks arrive without a pointer press.
btn.addEventListener("click", (event) => {
  if (event.detail === 0) {
    registerPress();
    window.setTimeout(stopShaking, 180);
  }
});

const stopShaking = () => {
  gary.classList.remove("shaking");
};

window.addEventListener("pointerup", stopShaking);
window.addEventListener("pointercancel", stopShaking);
window.addEventListener("blur", stopShaking);
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isPartyActive) setParty(false);
});
