import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluate } from '../src/engine.js';
import { formatNumber, toDisplay } from '../src/format.js';

describe('formatNumber', () => {
  const cases = [
    [0, '0'],
    [-0, '0'],
    [42, '42'],
    [-3.5, '-3.5'],
    [0.1 + 0.2, '0.3'],
    [1.1 * 1.1 * 1.1, '1.331'],
    [1 / 3, '0.333333333333333'],
    [2 / 3, '0.666666666666667'],
    [123456789012345, '123456789012345'],
    [1e15, '1000000000000000'],
    [1e16, '1e+16'],
    [1.5e21, '1.5e+21'],
    [-2.5e30, '-2.5e+30'],
    [0.000001, '0.000001'],
    [1e-7, '1e-7'],
  ];
  for (const [value, expected] of cases) {
    it(`${value} -> ${expected}`, () => {
      assert.equal(formatNumber(value), expected);
    });
  }

  it('produces output the engine can read back', () => {
    for (const value of [1.5e21, -2.5e30, 1e-7, 0.333333333333333, -42]) {
      assert.equal(evaluate(formatNumber(value)), value);
    }
  });

  it('rejects non-finite numbers', () => {
    assert.throws(() => formatNumber(Infinity), RangeError);
    assert.throws(() => formatNumber(NaN), RangeError);
  });
});

describe('toDisplay', () => {
  it('uses typographic operators', () => {
    assert.equal(toDisplay('2*3/4-5+6'), '2×3÷4−5+6');
    assert.equal(toDisplay('-1e-7'), '−1e−7');
  });

  it('leaves everything else alone', () => {
    assert.equal(toDisplay('(1.5+2)^2%'), '(1.5+2)^2%');
    assert.equal(toDisplay(''), '');
  });
});
