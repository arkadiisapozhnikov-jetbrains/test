/**
 * Expression engine: a small tokenizer and recursive-descent parser.
 * No `eval`, no dependencies.
 *
 * Grammar (lowest to highest precedence):
 *   expression := term (('+' | '-') term)*
 *   term       := unary (('*' | '/') unary)*
 *   unary      := ('-' | '+') unary | power
 *   power      := postfix ('^' unary)?          right-associative, so -2^2 = -4
 *   postfix    := primary '%'*                  x% = x / 100
 *   primary    := number | '(' expression ')'
 */

/** An error caused by the expression itself, safe to show to the user. */
export class CalculatorError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CalculatorError';
  }
}

const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy;
const SYMBOLS = '+-*/^%()';
const ALIASES = { '×': '*', '÷': '/', '−': '-' };

export function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = ALIASES[input[i]] ?? input[i];
    if (/\s/.test(ch)) {
      i += 1;
    } else if (SYMBOLS.includes(ch)) {
      tokens.push({ type: ch });
      i += 1;
    } else {
      NUMBER.lastIndex = i;
      const match = NUMBER.exec(input);
      if (!match) throw new CalculatorError(`Unexpected character "${input[i]}"`);
      tokens.push({ type: 'number', value: Number(match[0]) });
      i += match[0].length;
    }
  }
  return tokens;
}

/** Evaluates an arithmetic expression and returns a finite number, or throws CalculatorError. */
export function evaluate(input) {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new CalculatorError('Empty expression');

  let pos = 0;
  const peek = () => tokens[pos]?.type;
  const unexpected = (token) =>
    new CalculatorError(token.type === 'number' ? 'Unexpected number' : `Unexpected "${token.type}"`);

  function expression() {
    let value = term();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[pos++].type;
      const right = term();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }

  function term() {
    let value = unary();
    while (peek() === '*' || peek() === '/') {
      const op = tokens[pos++].type;
      const right = unary();
      if (op === '/' && right === 0) throw new CalculatorError('Cannot divide by zero');
      value = op === '*' ? value * right : value / right;
    }
    return value;
  }

  function unary() {
    if (peek() === '-') {
      pos += 1;
      return -unary();
    }
    if (peek() === '+') {
      pos += 1;
      return unary();
    }
    return power();
  }

  function power() {
    const base = postfix();
    if (peek() !== '^') return base;
    pos += 1;
    const exponent = unary();
    if (base === 0 && exponent < 0) throw new CalculatorError('Cannot divide by zero');
    return base ** exponent;
  }

  function postfix() {
    let value = primary();
    while (peek() === '%') {
      pos += 1;
      value /= 100;
    }
    return value;
  }

  function primary() {
    const token = tokens[pos++];
    if (!token || token.type === ')') throw new CalculatorError('Incomplete expression');
    if (token.type === 'number') return token.value;
    if (token.type !== '(') throw unexpected(token);
    const value = expression();
    if (tokens[pos++]?.type !== ')') throw new CalculatorError('Missing closing parenthesis');
    return value;
  }

  const result = expression();
  if (pos < tokens.length) throw unexpected(tokens[pos]);
  if (Number.isNaN(result)) throw new CalculatorError('Result is undefined');
  if (!Number.isFinite(result)) throw new CalculatorError('Result is too large');
  return result;
}
