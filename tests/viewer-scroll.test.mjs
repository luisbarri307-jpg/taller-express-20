import test from 'node:test';
import assert from 'node:assert/strict';
import { preservePageScroll } from '../src/viewer-scroll.mjs';

test('la rueda normal deja desplazar la pagina; Ctrl conserva el zoom del visor', () => {
  let listener;
  const canvas = {
    style: { touchAction: 'none' },
    addEventListener(name, fn, options) {
      assert.equal(name, 'wheel');
      assert.deepEqual(options, { capture: true, passive: true });
      listener = fn;
    },
    removeEventListener(name, fn, capture) {
      assert.equal(name, 'wheel');
      assert.equal(fn, listener);
      assert.equal(capture, true);
    },
  };
  const cleanup = preservePageScroll(canvas);
  assert.equal(canvas.style.touchAction, 'pan-y');
  let stopped = 0;
  listener({ ctrlKey: false, stopImmediatePropagation() { stopped++; } });
  assert.equal(stopped, 1);
  listener({ ctrlKey: true, stopImmediatePropagation() { stopped++; } });
  assert.equal(stopped, 1);
  cleanup();
  assert.equal(canvas.style.touchAction, 'none');
});
