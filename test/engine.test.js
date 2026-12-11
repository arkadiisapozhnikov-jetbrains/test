import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CalculatorError, evaluate, tokenize } from '../src/engine.js';

describe('evaluate', () => {
  const cases = [
    // basic arithmetic
    ['1+2', 3],
    ['7-10', -3],
    ['6*7', 42],
    ['1/4', 0.25],
    ['42', 42],
    // precedence and associativity
    ['2+3*4', 14],
    ['2*3+4', 10],
    ['10-4-3', 3],
    ['100/10/5', 2],
    ['2+3*4^2', 50],
    ['2^3^2', 512],
    // parentheses
    ['(2+3)*4', 20],
    ['((1+2)*(3+4))', 21],
    ['2*(3+(4-1))', 12],
    // unary operators
    ['-5', -5],
    ['+5', 5],
    ['--5', 5],
    ['3*-2', -6],
    ['3--2', 5],
    ['-(2+3)', -5],
    ['-2^2', -4],
    ['(-2)^2', 4],
    ['2^-1', 0.5],
    // percent
    ['50%', 0.5],
    ['200*10%', 20],
    ['(20+30)%', 0.5],
    ['50%%', 0.005],
    // number formats
    ['1.5+2.25', 3.75],
    ['.5+.5', 1],
    ['5.+1', 6],
    ['1e3+1', 1001],
    ['2.5E-1*4', 1],
    ['1e+2', 100],
    // whitespace and typographic operators
    ['  1 +\t2 ', 3],
    ['6×7', 42],
    ['8÷2', 4],
    ['5−8', -3],
  ];
  for (const [input, expected] of cases) {
    it(`${JSON.stringify(input)} = ${expected}`, () => {
      assert.equal(evaluate(input), expected);
    });
  }

  it('uses floating-point arithmetic', () => {
    assert.ok(Math.abs(evaluate('0.1+0.2') - 0.3) < 1e-12);
    assert.ok(Math.abs(evaluate('2^0.5') - Math.SQRT2) < 1e-12);
  });
});

describe('evaluate errors', () => {
  const cases = [
    ['', 'Empty expression'],
    ['   ', 'Empty expression'],
    ['1/0', 'Cannot divide by zero'],
    ['5/(3-3)', 'Cannot divide by zero'],
    ['0^-1', 'Cannot divide by zero'],
    ['2+', 'Incomplete expression'],
    ['()', 'Incomplete expression'],
    ['(2+)', 'Incomplete expression'],
    ['(2+3', 'Missing closing parenthesis'],
    ['2+3)', 'Unexpected ")"'],
    ['2*/3', 'Unexpected "/"'],
    ['%5', 'Unexpected "%"'],
    ['2 3', 'Unexpected number'],
    ['1.2.3', 'Unexpected number'],
    ['2(3)', 'Unexpected "("'],
    ['2+a', 'Unexpected character "a"'],
    ['.', 'Unexpected character "."'],
    ['(-8)^0.5', 'Result is undefined'],
    ['9^999', 'Result is too large'],
    ['1e999', 'Result is too large'],
  ];
  for (const [input, message] of cases) {
    it(`${JSON.stringify(input)} -> ${message}`, () => {
      assert.throws(() => evaluate(input), { name: 'CalculatorError', message });
    });
  }

  it('throws CalculatorError instances', () => {
    assert.throws(() => evaluate('1/0'), CalculatorError);
  });
});

describe('tokenize', () => {
  it('splits an expression into tokens', () => {
    assert.deepEqual(tokenize('12.5*(3-1)%'), [
      { type: 'number', value: 12.5 },
      { type: '*' },
      { type: '(' },
      { type: 'number', value: 3 },
      { type: '-' },
      { type: 'number', value: 1 },
      { type: ')' },
      { type: '%' },
    ]);
  });

  it('returns no tokens for blank input', () => {
    assert.deepEqual(tokenize(' \n'), []);
  });
});
