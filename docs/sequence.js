'use strict';

// Each pair starts with the indicated exhale, except the directional practice,
// which has a single clearing exhale before the two timed blocks.
const practices = [
  {
    name: 'Nadi Shodhan - 1', minutes: [3, 4, 5],
    instructions: 'Close your right nostril. Exhale and inhale through the left only. Halfway through, close the left and repeat through the right only.',
    blocks: [['out L', 'in L'], ['out R', 'in R']],
    labels: ['Left nostril only', 'Right nostril only']
  },
  {
    name: 'Nadi Shodhan - 2', minutes: [3, 4, 5, 6],
    instructions: 'Exhale through the left once. Then inhale left and exhale right on every breath. Halfway through, reverse the pattern. Inhale right and exhale left.',
    opening: 'out L',
    blocks: [['in L', 'out R'], ['in R', 'out L']],
    labels: ['Inhale left · Exhale right', 'Inhale right · Exhale left']
  },
  {
    name: 'Nadi Shodhan - 3 (Anulom Vilom)', minutes: [5, 6, 7],
    instructions: 'Exhale left, then inhale left. Switch to exhale right, then inhale right. Return to the left and repeat, switching after each inhale.',
    blocks: [['out L', 'in L', 'out R', 'in R']],
    labels: ['Anulom Vilom']
  }
];

function makeSession(practice, minutes, seconds) {
  const duration = seconds * 1000;
  const phases = [];
  function add(token, block, round) {
    const key = token.startsWith('out') ? 'exhale' : 'inhale';
    const side = token.endsWith('L') ? 'left' : 'right';
    phases.push({ key, side, duration, block, round });
  }
  if (practice.opening) add(practice.opening, -1, 0);
  practice.blocks.forEach((tokens, block) => {
    const rounds = minutes ? Math.ceil(minutes * 60 / (tokens.length * seconds)) : 2;
    for (let round = 1; round <= rounds; round++) {
      for (const token of tokens) add(token, block, round);
    }
  });
  return { phases, duration, total: phases.length * duration };
}

// Adapted from Breathing Room's timeline. Derive phase from elapsed time
// so long frames don't stretch the timer or shift the halfway change.
function phaseAt(session, elapsed) {
  const index = Math.floor(elapsed / session.duration);
  const phase = session.phases[index];
  if (!phase) return null;
  const part = elapsed / session.duration - index;
  const eased = (1 - Math.cos(part * Math.PI)) / 2;
  return { index, phase, part, fullness: phase.key === 'inhale' ? eased : 1 - eased };
}

if (typeof module !== 'undefined') module.exports = { practices, makeSession, phaseAt };
