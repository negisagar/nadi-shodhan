'use strict';

const $ = id => document.getElementById(id);
const stage = $('stage');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const cards = [...document.querySelectorAll('.card')];
let isDemo, practice, minutes, selected, session, audio, chimes, frame, origin, elapsed, lastPhase;
const time = ms => {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

$('help').onclick = () => {
  $('options').hidden = true;
  $('guide').hidden = false;
  $('heading').textContent = 'How to practice';
  $('setup').showModal();
};
$('dismiss').onclick = () => $('setup').close();
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
};
document.onfullscreenchange = () => {
  $('fullscreen').ariaLabel = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen';
};

function updateSetup() {
  const seconds = Number($('pace').value);
  $('seconds').textContent = seconds + ' sec each';
  for (const btn of $('durations').children) btn.ariaPressed = String(Number(btn.value) === minutes);
  $('start').textContent = 'Start practice · ' + time(makeSession(practice, minutes, seconds).total);
  $('demo').textContent = 'Try a short demo · ' + time(makeSession(practice, 0, 4).total);
}
$('pace').oninput = updateSetup;
cards.forEach((card, index) => {
  card.onclick = () => {
    selected = card;
    practice = practices[index];
    $('heading').textContent = practice.name;
    $('instructions').textContent = practice.instructions;
    $('durationLabel').textContent = ['Time per nostril', 'Time per direction', 'Practice time'][index];
    $('durations').replaceChildren(...practice.minutes.map(value => {
      const btn = document.createElement('button');
      btn.textContent = value + ' min';
      btn.value = value;
      btn.onclick = () => { minutes = value; updateSetup(); };
      return btn;
    }));
    minutes = index === 2 ? 6 : 3;
    $('guide').hidden = true;
    $('options').hidden = false;
    updateSetup();
    $('setup').showModal();
  };
});

// Breathing Room's nostril chime partials, pitched and panned to the open side.
function setAudio(enabled) {
  chimes = enabled;
  if (enabled) {
    try {
      audio ??= new AudioContext();
      if (audio.state !== 'running') audio.resume().catch(() => setAudio(false));
    } catch { chimes = false; }
  }
  $('audio').textContent = chimes ? 'Sound on' : 'Sound off';
  $('audio').ariaPressed = String(chimes);
  $('chimes').checked = chimes;
  if (!chimes) hush();
}
let envelope;
function hush() {
  if (!envelope) return;
  const now = audio.currentTime;
  envelope.gain.cancelScheduledValues(now);
  envelope.gain.setTargetAtTime(0, now, .012);
  envelope = null;
}
function chime({ key, side }) {
  if (!chimes || audio?.state !== 'running') return;
  const start = audio.currentTime;
  const pitch = (key === 'inhale' ? 523.25 : 392) * .84 * (side === 'left' ? .91 : 1.08);
  envelope = audio.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(.024, start + .13);
  envelope.gain.exponentialRampToValueAtTime(.0001, start + 1.04);
  envelope.gain.linearRampToValueAtTime(0, start + 1.12);
  if (audio.createStereoPanner) {
    const pan = audio.createStereoPanner();
    pan.pan.value = side === 'left' ? -.45 : .45;
    envelope.connect(pan).connect(audio.destination);
  } else envelope.connect(audio.destination);
  for (const [ratio, level] of [[1,.83], [2,.14], [3,.03]]) {
    const oscillator = audio.createOscillator();
    const harmonic = audio.createGain();
    harmonic.gain.value = level;
    oscillator.frequency.value = pitch * ratio;
    oscillator.connect(harmonic).connect(envelope);
    oscillator.start(start);
    oscillator.stop(start + 1.12);
  }
}

function start(demo) {
  isDemo = demo;
  session = makeSession(practice, demo ? 0 : minutes, demo ? 4 : Number($('pace').value));
  setAudio($('chimes').checked);
  $('setup').close();
  $('menu').hidden = true;
  stage.hidden = false;
  stage.dataset.nostrilSide = 'left';
  $('practiceName').textContent = practice.name;
  $('pause').textContent = 'Pause';
  $('stop').textContent = 'Stop';
  $('pause').focus();
  elapsed = -3000;
  lastPhase = -1;
  resume();
}
function resume() {
  stage.dataset.status = 'running';
  $('pause').textContent = 'Pause';
  origin = performance.now() - elapsed;
  tick();
}
function pause() {
  cancelAnimationFrame(frame);
  hush();
  stage.dataset.status = 'paused';
  $('pause').textContent = 'Resume';
  $('cue').textContent = 'Paused';
}
function leave() {
  cancelAnimationFrame(frame);
  hush();
  stage.hidden = true;
  $('menu').hidden = false;
  selected.focus({ preventScroll: true });
}
function finish() {
  stage.dataset.status = 'finished';
  $('block').textContent = '';
  $('cue').textContent = 'Practice complete';
  $('finger').textContent = 'Release your hand and breathe naturally.';
  $('pause').textContent = 'Repeat';
  $('stop').textContent = 'Done';
  $('remaining').textContent = '0:00';
}

function showPhase(phase, index) {
  const { key, side, block } = phase;
  stage.dataset.phase = key;
  const label = block < 0 ? 'Opening breath' : practice.labels[block];
  const twoParts = practice.blocks.length === 2 && block >= 0;
  $('block').textContent = twoParts ? 'Part ' + (block + 1) + ' of 2 · ' + label : label;
  $('cue').textContent = (key === 'exhale' ? 'Exhale ' : 'Inhale ') + side;
  const closure = side === 'left' ? 'Close the right nostril with your thumb' : 'Close the left nostril with your ring finger';
  const next = session.phases[index + 1];
  const switching = twoParts && next && next.block !== block;
  $('finger').textContent = switching ? closure + ' · Switch next' : closure;
  if (lastPhase !== index) chime(phase);
  lastPhase = index;
}
function tick() {
  elapsed = performance.now() - origin;
  if (elapsed >= session.total) { finish(); return; }
  const remaining = time(session.total - Math.max(0, elapsed));
  if ($('remaining').textContent !== remaining) $('remaining').textContent = remaining;

  let part;
  if (elapsed < 0) {
    if (stage.dataset.phase !== 'countdown') stage.dataset.phase = 'countdown';
    const cue = 'Get ready · ' + Math.ceil(-elapsed / 1000);
    if ($('cue').textContent !== cue) {
      $('cue').textContent = cue;
      $('block').textContent = '';
      $('finger').textContent = 'Exhale through the left nostril first';
    }
    part = 1 + elapsed / 3000;
  } else {
    const current = phaseAt(session, elapsed);
    if (lastPhase !== current.index || $('cue').textContent === 'Paused') showPhase(current.phase, current.index);
    drawNostril({ ...current, status: 'running', elapsed });
    part = current.part;
  }
  $('progress').style.transform = 'scaleX(' + (reducedMotion.matches ? 1 : part) + ')';
  frame = requestAnimationFrame(tick);
}
$('audio').onclick = () => setAudio(!chimes);
$('start').onclick = () => start(false);
$('demo').onclick = () => start(true);
$('stop').onclick = $('exit').onclick = leave;
$('pause').onclick = () => {
  if (stage.dataset.status === 'finished') start(isDemo);
  else if (stage.dataset.status === 'paused') resume();
  else pause();
};
document.onvisibilitychange = () => {
  if (document.hidden && !stage.hidden && stage.dataset.status === 'running') pause();
};
document.onkeydown = event => {
  if (stage.hidden || event.repeat) return;
  if (event.key === 'Escape') leave();
  if (event.code === 'KeyM') setAudio(!chimes);
  if (event.code === 'Space' && (!event.target.closest('button') || event.target === $('pause'))) {
    event.preventDefault();
    $('pause').click();
  }
};
