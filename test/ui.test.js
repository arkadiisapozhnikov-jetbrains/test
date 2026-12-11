import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import { keyFromEvent, mount } from '../src/ui.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

/** Loads the real index.html (without running its script) and mounts the UI on it. */
function setup() {
  const { window } = new JSDOM(html);
  const { document } = window;
  const root = document.querySelector('#app');
  const ui = mount(root);
  const role = (name) => root.querySelector(`[data-role="${name}"]`);
  return {
    ui,
    document,
    main: () => role('expression').textContent,
    secondary: () => role('secondary').textContent,
    display: role('display'),
    historyItems: () => [...role('history').querySelectorAll('.history-entry')],
    historyEmpty: role('history-empty'),
    clearHistoryButton: root.querySelector('[data-action="clear-history"]'),
    click(...keys) {
      for (const key of keys) root.querySelector(`[data-key="${key}"]`).click();
    },
    keydown(key, init = {}) {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      document.body.dispatchEvent(event);
      return event;
    },
  };
}

describe('markup', () => {
  it('has a button for every calculator key', () => {
    const { document } = setup();
    const keys = [...document.querySelectorAll('[data-key]')].map((button) => button.dataset.key);
    assert.deepEqual(keys.toSorted(), [...'0123456789.+-*/^%()=', 'backspace', 'clear'].toSorted());
  });

  it('gives every button an accessible name', () => {
    const { document } = setup();
    for (const button of document.querySelectorAll('button')) {
      assert.ok(button.getAttribute('aria-label') || /[\w]/.test(button.textContent), button.outerHTML);
      assert.equal(button.type, 'button');
    }
  });
});

describe('display', () => {
  it('starts at zero with an empty history', () => {
    const t = setup();
    assert.equal(t.main(), '0');
    assert.equal(t.secondary(), '');
    assert.equal(t.historyEmpty.hidden, false);
    assert.equal(t.clearHistoryButton.hidden, true);
  });

  it('shows the expression with typographic operators and a live preview', () => {
    const t = setup();
    t.click('6', '*', '7', '-', '2');
    assert.equal(t.main(), '6×7−2');
    assert.equal(t.secondary(), '= 40');
  });

  it('shows the result and the expression that produced it', () => {
    const t = setup();
    t.click('8', '/', '2', '=');
    assert.equal(t.main(), '4');
    assert.equal(t.secondary(), '8÷2 =');
  });

  it('shows errors and clears them on the next key', () => {
    const t = setup();
    t.click('5', '/', '0', '=');
    assert.equal(t.main(), '5÷0');
    assert.equal(t.secondary(), 'Cannot divide by zero');
    assert.ok(t.display.classList.contains('has-error'));
    t.click('backspace');
    assert.equal(t.secondary(), '');
    assert.ok(!t.display.classList.contains('has-error'));
  });

  it('clears with AC', () => {
    const t = setup();
    t.click('1', '2', 'clear');
    assert.equal(t.main(), '0');
  });
});

describe('fitting long values', () => {
  function withWidths(clientWidth, scrollWidth) {
    const t = setup();
    const main = t.document.querySelector('[data-role="expression"]');
    main.style.fontSize = '40px';
    const base = main.style.fontSize;
    Object.defineProperty(main, 'clientWidth', { value: clientWidth });
    Object.defineProperty(main, 'scrollWidth', { value: scrollWidth });
    // The stylesheet is not loaded in jsdom, so report the size it would give.
    t.document.defaultView.getComputedStyle = () => ({ fontSize: base });
    t.click('1');
    return main;
  }

  it('keeps the normal size when the value fits', () => {
    assert.equal(withWidths(300, 300).style.fontSize, '');
  });

  it('shrinks the text in proportion to the overflow', () => {
    assert.equal(withWidths(300, 400).style.fontSize, '30px');
  });

  it('stops shrinking at a readable minimum and scrolls to the end', () => {
    const main = withWidths(300, 3000);
    assert.equal(main.style.fontSize, '16px');
    assert.equal(main.scrollLeft, 3000);
  });
});

describe('keyboard', () => {
  it('accepts digits, operators and Enter', () => {
    const t = setup();
    for (const key of ['(', '1', '+', '2', ')', '*', '3', 'Enter']) t.keydown(key);
    assert.equal(t.main(), '9');
    assert.equal(t.secondary(), '(1+2)×3 =');
  });

  it('accepts aliases', () => {
    const t = setup();
    for (const key of ['2', 'x', '3', ',', '5']) t.keydown(key);
    assert.equal(t.main(), '2×3.5');
    t.keydown('Backspace');
    assert.equal(t.main(), '2×3.');
    t.keydown('Escape');
    assert.equal(t.main(), '0');
  });

  it('prevents the default action of keys it handles', () => {
    const t = setup();
    assert.equal(t.keydown('Enter').defaultPrevented, true);
    assert.equal(t.keydown('/').defaultPrevented, true);
    assert.equal(t.keydown('Tab').defaultPrevented, false);
    assert.equal(t.keydown('a').defaultPrevented, false);
  });

  it('leaves browser shortcuts alone', () => {
    const t = setup();
    assert.equal(t.keydown('1', { metaKey: true }).defaultPrevented, false);
    assert.equal(t.keydown('-', { ctrlKey: true }).defaultPrevented, false);
    assert.equal(t.keydown('5', { altKey: true }).defaultPrevented, false);
    assert.equal(t.main(), '0');
  });

  it('maps events to calculator keys', () => {
    assert.equal(keyFromEvent({ key: '7' }), '7');
    assert.equal(keyFromEvent({ key: '=' }), '=');
    assert.equal(keyFromEvent({ key: 'Delete' }), 'clear');
    assert.equal(keyFromEvent({ key: '÷' }), '/');
    assert.equal(keyFromEvent({ key: 'toString' }), null);
    assert.equal(keyFromEvent({ key: 'F5' }), null);
  });
});

describe('history panel', () => {
  it('lists calculations newest first', () => {
    const t = setup();
    t.click('1', '+', '1', '=', 'clear', '2', '*', '3', '=');
    assert.deepEqual(
      t.historyItems().map((item) => item.textContent),
      ['2×3= 6', '1+1= 2'],
    );
    assert.equal(t.historyEmpty.hidden, true);
    assert.equal(t.clearHistoryButton.hidden, false);
  });

  it('loads an entry back into the display when clicked', () => {
    const t = setup();
    t.click('1', '+', '1', '=', 'clear');
    t.historyItems()[0].querySelector('.history-result').click();
    assert.equal(t.main(), '1+1');
    assert.equal(t.secondary(), '= 2');
  });

  it('can be cleared', () => {
    const t = setup();
    t.click('1', '+', '1', '=');
    t.clearHistoryButton.click();
    assert.equal(t.historyItems().length, 0);
    assert.equal(t.historyEmpty.hidden, false);
    assert.equal(t.clearHistoryButton.hidden, true);
    assert.equal(t.main(), '2');
  });
});

describe('mount', () => {
  it('exposes state and stops listening after destroy', () => {
    const t = setup();
    t.click('4');
    assert.equal(t.ui.getState().expression, '4');
    t.ui.destroy();
    t.click('2');
    t.keydown('2');
    assert.equal(t.main(), '4');
  });
});
