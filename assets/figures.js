/* Topic figures — stepped e-paper pointer, touch and keyboard interaction. Owner: plates_designer. */

(function () {
  'use strict';

  const reducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initFigure(fig) {
    if (fig.dataset.figReady) return;
    fig.dataset.figReady = '1';

    const steps = parseInt(fig.dataset.steps || '4', 10);
    if (!steps || steps < 2) return;

    let captions = [];
    try {
      captions = JSON.parse(fig.dataset.captions || '[]');
    } catch {
      captions = [];
    }

    const capEl = fig.querySelector('.fig-cap');
    const parentLink = fig.closest('a');

    // If a card figure is standalone (not wrapped in an <a>), make it focusable & interactive
    if (!parentLink && !fig.hasAttribute('tabindex')) {
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('role', 'button');
    }

    function setStep(next, pulse) {
      const clamped = ((next % steps) + steps) % steps;
      const prev = parseInt(fig.dataset.step || '0', 10);
      if (clamped === prev) return;

      fig.dataset.step = String(clamped);

      const text = captions[clamped] || '';
      if (capEl && text) {
        capEl.textContent = text;
      }
      if (!parentLink && text) {
        fig.setAttribute('aria-label', `${text}. Activate to step diagram.`);
      }

      if (pulse && !reducedMotion()) {
        fig.classList.remove('is-stepping');
        void fig.offsetWidth;
        fig.classList.add('is-stepping');
      }
    }

    function stepBy(delta, pulse) {
      const cur = parseInt(fig.dataset.step || '0', 10);
      setStep(cur + delta, pulse);
    }

    // Pointer scrub across horizontal zones (mouse only, crisp stepped transitions)
    const hoverTarget = parentLink || fig;
    hoverTarget.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const rect = hoverTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rel = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
      const zone = Math.floor(rel * steps);
      setStep(zone, false);
    });

    if (parentLink) {
      // Inside a.topic-card: keyboard focus on the card gently advances one step to show motion
      parentLink.addEventListener('focus', () => {
        stepBy(1, false);
      });
    } else {
      // Standalone figure (fig--large on topic/note pages, or test harness): tap/click + keyboard
      fig.addEventListener('click', () => {
        stepBy(1, true);
      });

      fig.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
          e.preventDefault();
          stepBy(1, true);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepBy(-1, true);
        }
      });
    }
  }

  function initAll() {
    document.querySelectorAll('figure.fig[data-figure]').forEach(initFigure);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
