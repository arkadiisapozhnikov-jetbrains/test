import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HISTORY_LIMIT,
  clearHistory,
  initialState,
  press,
  preview,
  recall,
} from '../src/calculator.js';

/** Presses keys in order. Single characters are keys; use arrays for `backspace` / `clear`. */
function type(keys, state = initialState) {
  return [...keys].reduce(press, state);
}
const expressionAfter = (keys) => type(keys).expression;

describe('typing numbers', () => {
  it('appends digits', () => {
    assert.equal(expressionAfter('123'), '123');
  });

  it('does not allow leading zeros', () => {
    assert.equal(expressionAfter('007'), '7');
    assert.equal(expressionAfter('5+05'), '5+5');
    assert.equal(expressionAfter('100'), '100');
    assert.equal(expressionAfter('1.00'), '1.00');
    assert.equal(expressionAfter('0.05'), '0.05');
  });

  it('allows one decimal point per number', () => {
    assert.equal(expressionAfter('1.2.3'), '1.23');
    assert.equal(expressionAfter('1..2'), '1.2');
    assert.equal(expressionAfter('1.2+3.4'), '1.2+3.4');
  });

  it('adds a leading zero to a bare decimal point', () => {
    assert.equal(expressionAfter('.5'), '0.5');
    assert.equal(expressionAfter('2+.5'), '2+0.5');
    assert.equal(expressionAfter('(.5'), '(0.5');
  });
});

describe('typing operators', () => {
  it('appends an operator after a number', () => {
    assert.equal(expressionAfter('2+3*4/5^6-7'), '2+3*4/5^6-7');
  });

  it('ignores a binary operator with nothing to apply it to', () => {
    assert.equal(expressionAfter('+'), '');
    assert.equal(expressionAfter('*5'), '5');
    assert.equal(expressionAfter('(/'), '(');
    assert.equal(expressionAfter('-+'), '-');
    assert.equal(expressionAfter('(-*'), '(-');
  });

  it('replaces the previous operator', () => {
    assert.equal(expressionAfter('2+*'), '2*');
    assert.equal(expressionAfter('2*/+'), '2+');
    assert.equal(expressionAfter('2+-'), '2-');
    assert.equal(expressionAfter('2*-+'), '2+');
  });

  it('allows a unary minus', () => {
    assert.equal(expressionAfter('-5'), '-5');
    assert.equal(expressionAfter('2*-3'), '2*-3');
    assert.equal(expressionAfter('2^-1'), '2^-1');
    assert.equal(expressionAfter('(-2'), '(-2');
    assert.equal(expressionAfter('2--'), '2-');
  });

  it('applies percent only to a value', () => {
    assert.equal(expressionAfter('50%'), '50%');
    assert.equal(expressionAfter('(1+2)%'), '(1+2)%');
    assert.equal(expressionAfter('%'), '');
    assert.equal(expressionAfter('5+%'), '5+');
  });
});

describe('typing parentheses', () => {
  it('opens and closes groups', () => {
    assert.equal(expressionAfter('(1+2)*3'), '(1+2)*3');
    assert.equal(expressionAfter('((1'), '((1');
  });

  it('only closes a group that is open and has content', () => {
    assert.equal(expressionAfter(')'), '');
    assert.equal(expressionAfter('1+2)'), '1+2');
    assert.equal(expressionAfter('()'), '(');
    assert.equal(expressionAfter('(1+)'), '(1+');
    assert.equal(expressionAfter('(1))'), '(1)');
  });

  it('inserts implicit multiplication', () => {
    assert.equal(expressionAfter('2(3'), '2*(3');
    assert.equal(expressionAfter('(2)3'), '(2)*3');
    assert.equal(expressionAfter('(2)(3'), '(2)*(3');
    assert.equal(expressionAfter('5%2'), '5%*2');
    assert.equal(expressionAfter('(2).5'), '(2)*0.5');
  });
});

describe('equals', () => {
  it('evaluates the expression', () => {
    const state = type('2+3*4=');
    assert.equal(state.expression, '14');
    assert.equal(state.lastExpression, '2+3*4');
    assert.equal(state.evaluated, true);
    assert.equal(state.error, null);
  });

  it('formats away floating-point noise', () => {
    assert.equal(expressionAfter('0.1+0.2='), '0.3');
  });

  it('closes open parentheses', () => {
    const state = type('2*(3+4=');
    assert.equal(state.expression, '14');
    assert.equal(state.lastExpression, '2*(3+4)');
  });

  it('does nothing on an empty expression or a fresh result', () => {
    assert.equal(type('='), initialState);
    const state = type('1+1=');
    assert.equal(press(state, '='), state);
  });

  it('reports errors and keeps the expression for editing', () => {
    const state = type('5/0=');
    assert.equal(state.error, 'Cannot divide by zero');
    assert.equal(state.expression, '5/0');
    assert.equal(state.evaluated, false);
    assert.deepEqual(state.history, []);
  });

  it('reports an incomplete expression', () => {
    assert.equal(type('2+=').error, 'Incomplete expression');
    assert.equal(type('(=').error, 'Incomplete expression');
  });

  it('clears the error on the next key', () => {
    const state = type('5/0=');
    const typing = press(state, '.');
    assert.equal(typing.error, null);
    assert.equal(typing.expression, '5/0.');
    assert.equal(type('5=', typing).expression, '10');
  });

  it('hides unexpected failures behind a generic message', () => {
    const state = type('='.padStart(20001, '('));
    assert.equal(state.error, 'Error');
  });
});

describe('after a result', () => {
  it('continues the calculation with an operator', () => {
    assert.equal(expressionAfter('2+3=*4='), '20');
    assert.equal(expressionAfter('50=%'), '50%');
  });

  it('starts a new calculation with a digit, decimal point or parenthesis', () => {
    assert.equal(expressionAfter('2+3=7'), '7');
    assert.equal(expressionAfter('2+3=.5'), '0.5');
    assert.equal(expressionAfter('2+3=(1'), '(1');
  });

  it('raises a negative result to a power as a whole', () => {
    assert.equal(expressionAfter('2-7=^2'), '(-5)^2');
    assert.equal(expressionAfter('2-7=^2='), '25');
    assert.equal(expressionAfter('2+3=^2'), '5^2');
  });

  it('continues from a result in exponent form', () => {
    assert.equal(expressionAfter('10^20='), '1e+20');
    assert.equal(expressionAfter('10^20=*3='), '3e+20');
  });

  it('stops being a result once a key is ignored', () => {
    const state = type('2+3=)');
    assert.equal(state.expression, '5');
    assert.equal(state.evaluated, true);
  });
});

describe('backspace', () => {
  it('removes the last character', () => {
    assert.equal(type(['1', '2', '+', 'backspace']).expression, '12');
    assert.equal(type(['1', 'backspace', 'backspace']).expression, '');
  });

  it('restores the evaluated expression for editing', () => {
    const state = type([...'2+3=', 'backspace']);
    assert.equal(state.expression, '2+3');
    assert.equal(state.evaluated, false);
  });

  it('removes a number in exponent form as a whole', () => {
    assert.equal(type([...'10^20=+', 'backspace', 'backspace']).expression, '');
    assert.equal(type([...'10^20=+5', 'backspace', 'backspace', 'backspace']).expression, '');
  });

  it('clears an error and edits the expression', () => {
    const state = type([...'5/0=', 'backspace']);
    assert.equal(state.error, null);
    assert.equal(state.expression, '5/');
  });
});

describe('clear', () => {
  it('resets the input but keeps the history', () => {
    const state = type([...'2+3=', 'clear']);
    assert.equal(state.expression, '');
    assert.equal(state.lastExpression, '');
    assert.equal(state.evaluated, false);
    assert.equal(state.history.length, 1);
  });

  it('clears an error', () => {
    assert.equal(type([...'5/0=', 'clear']).error, null);
  });
});

describe('press', () => {
  it('ignores unknown keys', () => {
    const state = type('12');
    assert.equal(press(state, 'a'), state);
    assert.equal(press(state, 'Shift'), state);
    assert.equal(press(state, ''), state);
  });

  it('never mutates the state it is given', () => {
    const state = type('2+3');
    const snapshot = structuredClone(state);
    type([...'*4=', 'backspace', 'clear'], state);
    assert.deepEqual(state, snapshot);
    assert.ok(Object.isFrozen(initialState));
  });
});

describe('preview', () => {
  it('shows the result while typing', () => {
    assert.equal(preview(type('2+3')), '5');
    assert.equal(preview(type('2*(3+4')), '14');
    assert.equal(preview(type('50%')), '0.5');
  });

  it('is empty when there is nothing to compute', () => {
    assert.equal(preview(initialState), null);
    assert.equal(preview(type('12.5')), null);
    assert.equal(preview(type('-3')), null);
    assert.equal(preview(type('2+')), null);
    assert.equal(preview(type('5/0')), null);
  });

  it('is empty after a result or an error', () => {
    assert.equal(preview(type('2+3=')), null);
    assert.equal(preview(type('5/0=')), null);
  });
});

describe('history', () => {
  it('records calculations newest first', () => {
    const state = type([...'1+1=', 'clear', ...'2*3=']);
    assert.deepEqual(state.history, [
      { expression: '2*3', result: '6' },
      { expression: '1+1', result: '2' },
    ]);
  });

  it('skips a number that evaluates to itself', () => {
    assert.deepEqual(type('5=').history, []);
  });

  it(`keeps at most ${HISTORY_LIMIT} entries`, () => {
    let state = initialState;
    for (let i = 0; i < HISTORY_LIMIT + 5; i += 1) state = type('+1=', state);
    assert.equal(state.history.length, HISTORY_LIMIT);
    assert.equal(state.history[0].result, String(HISTORY_LIMIT + 5));
  });

  it('recalls an expression for editing', () => {
    const state = recall(type([...'1+1=', 'clear', ...'5/0=']), 0);
    assert.equal(state.expression, '1+1');
    assert.equal(state.evaluated, false);
    assert.equal(state.error, null);
  });

  it('ignores an unknown history index', () => {
    const state = type('1+1=');
    assert.equal(recall(state, 3), state);
    assert.equal(recall(state, -1), state);
  });

  it('can be cleared', () => {
    const state = type('1+1=');
    assert.deepEqual(clearHistory(state).history, []);
    assert.equal(clearHistory(state).expression, '2');
    assert.equal(clearHistory(initialState), initialState);
  });
});
