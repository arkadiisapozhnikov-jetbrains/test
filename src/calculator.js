/**
 * Calculator state machine. Pure functions over an immutable state, so the
 * whole input behaviour is testable without a DOM.
 *
 * Keys understood by `press`: digits `0`-`9`, `.`, `+ - * / ^ % ( )`,
 * `=`, `backspace` and `clear`.
 */
import { CalculatorError, evaluate } from './engine.js';
import { formatNumber } from './format.js';

export const HISTORY_LIMIT = 20;

export const initialState = Object.freeze({
  expression: '', // what is being typed, or the result right after `=`
  lastExpression: '', // the expression that produced the current result
  evaluated: false, // true right after a successful `=`
  error: null,
  history: Object.freeze([]), // newest first: { expression, result }
});

const isDigit = (ch) => ch >= '0' && ch <= '9' && ch.length === 1;

function closeParens(expression) {
  let depth = 0;
  for (const ch of expression) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
  }
  return expression + ')'.repeat(Math.max(depth, 0));
}

/** Returns the expression after typing `key`, or the same string if the key does not apply. */
function insert(expr, key) {
  const last = expr.at(-1) ?? '';
  const afterClosed = last === ')' || last === '%'; // a complete value: what follows multiplies it
  const afterOperand = afterClosed || isDigit(last) || last === '.';

  if (isDigit(key)) {
    if (afterClosed) return `${expr}*${key}`;
    if (/(?:^|[^\d.])0$/.test(expr)) return expr.slice(0, -1) + key; // no leading zeros
    return expr + key;
  }
  if (key === '.') {
    if (afterClosed) return `${expr}*0.`;
    if (/\.\d*$/.test(expr)) return expr; // this number already has a decimal point
    return isDigit(last) ? `${expr}.` : `${expr}0.`;
  }
  if (key === '(') return afterOperand ? `${expr}*(` : `${expr}(`;
  if (key === ')') return afterOperand && closeParens(expr) !== expr ? `${expr})` : expr;
  if (key === '%') return afterOperand ? `${expr}%` : expr;
  if (key === '-') {
    // After an operand this is subtraction; anywhere else it is a unary minus.
    if (last === '-') return expr;
    return last === '+' ? `${expr.slice(0, -1)}-` : `${expr}-`;
  }
  if (key === '+' || key === '*' || key === '/' || key === '^') {
    const operand = expr.replace(/[-+*/^]+$/, ''); // a new operator replaces the old one
    return operand === '' || operand.endsWith('(') ? expr : operand + key;
  }
  return expr;
}

function backspace(state) {
  if (state.evaluated) {
    // Bring the evaluated expression back so it can be corrected.
    return { ...state, expression: state.lastExpression, evaluated: false };
  }
  // Removes one character, or a whole number in exponent form (1.5e+21) at once.
  return { ...state, expression: state.expression.replace(/(?:\d+\.?\d*e[+-]?\d*|.)$/i, '') };
}

function equals(state) {
  if (state.evaluated || state.expression === '') return state;
  const expression = closeParens(state.expression);
  try {
    const result = formatNumber(evaluate(expression));
    const history =
      result === expression
        ? state.history
        : Object.freeze([{ expression, result }, ...state.history].slice(0, HISTORY_LIMIT));
    return { ...state, expression: result, lastExpression: expression, evaluated: true, history };
  } catch (err) {
    return { ...state, error: err instanceof CalculatorError ? err.message : 'Error' };
  }
}

/** Returns the state after pressing `key`. Unknown or inapplicable keys leave the expression alone. */
export function press(state, key) {
  const current = state.error ? { ...state, error: null } : state;
  if (key === 'clear') return { ...current, expression: '', lastExpression: '', evaluated: false };
  if (key === 'backspace') return backspace(current);
  if (key === '=') return equals(current);

  let expr = current.expression;
  if (current.evaluated) {
    if (isDigit(key) || key === '.' || key === '(') expr = ''; // start a new calculation
    else if (key === '^' && expr.startsWith('-')) expr = `(${expr})`; // (-5)^2, not -(5^2)
  }
  const next = insert(expr, key);
  if (next === current.expression) return current;
  return { ...current, expression: next, evaluated: false };
}

/** The result the current expression would give, or null if there is nothing useful to show. */
export function preview(state) {
  if (state.evaluated || state.error) return null;
  const expression = closeParens(state.expression);
  if (/^-?[\d.]*$/.test(expression)) return null; // a bare number is its own result
  try {
    return formatNumber(evaluate(expression));
  } catch {
    return null;
  }
}

/** Loads a history entry's expression back into the input for editing. */
export function recall(state, index) {
  const entry = state.history[index];
  if (!entry) return state;
  return { ...state, expression: entry.expression, evaluated: false, error: null };
}

export function clearHistory(state) {
  return state.history.length === 0 ? state : { ...state, history: Object.freeze([]) };
}
