const test = require('node:test');
const assert = require('node:assert/strict');
const { makeSession, practices, phaseAt } = require('../docs/sequence.js');

const cues = [
  'EL IL EL IL ER IR ER IR',
  'EL IL ER IL ER IR EL IR EL',
  'EL IL ER IR EL IL ER IR'
];
for (const [i, practice] of practices.entries()) {
  test(practice.name + ' demo cues and exact transitions', () => {
    const session = makeSession(practice, 0, 4);
    const actual = session.phases.map(({key,side}) => (key[0]+side[0]).toUpperCase());
    assert.equal(actual.join(' '), cues[i]);
    assert.equal(phaseAt(session, 0).fullness, 1);
    for (let at = 4000; at < session.total; at += 4000) {
      assert.equal(phaseAt(session, at-1).index, at/4000-1);
      assert.equal(phaseAt(session, at).index, at/4000);
    }
    assert.equal(phaseAt(session, session.total), null);
  });
  test(practice.name + ' balances full rounds at every pace', () => {
    for (const minutes of practice.minutes) {
      for (let seconds = 3; seconds <= 8; seconds++) {
        const session = makeSession(practice, minutes, seconds);
        assert.equal(session.phases[0].side, 'left');
        session.phases.forEach(({key}, index) => assert.equal(key, index%2 ? 'inhale' : 'exhale'));
        const blocks = practice.blocks.map((pattern, block) => {
          const phases = session.phases.filter(p => p.block === block);
          const duration = phases.length * seconds;
          assert.ok(duration >= minutes*60 && duration < minutes*60 + pattern.length*seconds);
          assert.equal(phases.length % pattern.length, 0);
          return duration;
        });
        assert.equal(new Set(blocks).size, 1);
      }
    }
  });
}
