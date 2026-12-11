/** DOM binding: renders calculator state into the page and feeds clicks and key presses back in. */
import { clearHistory, initialState, press, preview, recall } from './calculator.js';
import { toDisplay } from './format.js';

const MIN_FONT_PX = 16;
const DIRECT_KEYS = new Set('0123456789.+-*/^%()');
const KEY_ALIASES = {
  Enter: '=',
  '=': '=',
  Backspace: 'backspace',
  Escape: 'clear',
  Delete: 'clear',
  ',': '.',
  x: '*',
  X: '*',
  '×': '*',
  '÷': '/',
  '−': '-',
};

/** Maps a keyboard event to a calculator key, or null if the calculator should ignore it. */
export function keyFromEvent(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (DIRECT_KEYS.has(event.key)) return event.key;
  return Object.hasOwn(KEY_ALIASES, event.key) ? KEY_ALIASES[event.key] : null;
}

/**
 * Attaches the calculator to `root` (see index.html for the expected markup).
 * Returns a handle with `getState()` and `destroy()`.
 */
export function mount(root) {
  const doc = root.ownerDocument;
  const find = (role) => root.querySelector(`[data-role="${role}"]`);
  const el = {
    display: find('display'),
    main: find('expression'),
    secondary: find('secondary'),
    history: find('history'),
    historyEmpty: find('history-empty'),
    clearHistory: root.querySelector('[data-action="clear-history"]'),
  };

  let state = initialState;
  let renderedHistory = null;

  function renderHistory() {
    if (renderedHistory === state.history) return;
    renderedHistory = state.history;
    el.history.replaceChildren(
      ...state.history.map((entry, index) => {
        const expression = doc.createElement('span');
        expression.className = 'history-expression';
        expression.textContent = toDisplay(entry.expression);
        const result = doc.createElement('span');
        result.className = 'history-result';
        result.textContent = `= ${toDisplay(entry.result)}`;
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'history-entry';
        button.dataset.historyIndex = String(index);
        button.title = 'Edit this calculation';
        button.append(expression, result);
        const item = doc.createElement('li');
        item.append(button);
        return item;
      }),
    );
    const empty = state.history.length === 0;
    el.historyEmpty.hidden = !empty;
    el.clearHistory.hidden = empty;
  }

  /** Shrinks the main line until it fits; below the minimum size it scrolls to its end instead. */
  function fitMain() {
    el.main.style.fontSize = '';
    const { clientWidth, scrollWidth } = el.main;
    if (scrollWidth > clientWidth) {
      const base = Number.parseFloat(doc.defaultView.getComputedStyle(el.main).fontSize);
      el.main.style.fontSize = `${Math.max(Math.floor((base * clientWidth) / scrollWidth), MIN_FONT_PX)}px`;
    }
    el.main.scrollLeft = el.main.scrollWidth;
  }

  function render() {
    el.main.textContent = toDisplay(state.expression) || '0';
    let secondary = '';
    if (state.error) {
      secondary = state.error;
    } else if (state.evaluated) {
      secondary = `${toDisplay(state.lastExpression)} =`;
    } else {
      const result = preview(state);
      if (result !== null) secondary = `= ${toDisplay(result)}`;
    }
    el.secondary.textContent = secondary;
    el.display.classList.toggle('has-error', Boolean(state.error));
    fitMain();
    renderHistory();
  }

  function update(next) {
    if (next === state) return;
    state = next;
    render();
  }

  function onClick(event) {
    const target = event.target.closest('[data-key], [data-history-index], [data-action]');
    if (!target || !root.contains(target)) return;
    if (target.dataset.key) update(press(state, target.dataset.key));
    else if (target.dataset.historyIndex) update(recall(state, Number(target.dataset.historyIndex)));
    else if (target.dataset.action === 'clear-history') update(clearHistory(state));
  }

  function onKeydown(event) {
    const key = keyFromEvent(event);
    if (key === null) return;
    // Without this, Enter would also "click" whichever button has focus.
    event.preventDefault();
    update(press(state, key));
  }

  root.addEventListener('click', onClick);
  doc.addEventListener('keydown', onKeydown);
  render();

  return {
    getState: () => state,
    destroy() {
      root.removeEventListener('click', onClick);
      doc.removeEventListener('keydown', onKeydown);
    },
  };
}
