/* ==========================================================================
   BLUE PRINT - Client Review Carousel
   Slides sideways on a timer, with arrows, swipe and sideways scroll. Long reviews
   are shortened and open in full in a dialog.
   ========================================================================== */

import { copy, escapeText, plainText } from '../data/content.js';

const INTERVAL = 5000;
const SLIDE = { duration: 750, easing: 'cubic-bezier(0.45, 0, 0.15, 1)' };
const MAX_LENGTH = 180;
const SHORT_LENGTH = 150;

function shorten(text) {
  const plain = plainText(text);
  if (plain.length <= MAX_LENGTH) return null;
  // Prefer the last full sentence or line that fits, otherwise the last whole word
  const start = plain.slice(0, SHORT_LENGTH);
  const sentence = start.match(/^[\s\S]{70,}(?=[.!?]\s|\n)/)?.[0];
  return `${escapeText((sentence || start.replace(/\s+\S*$/, '')).replace(/[\s,.;:]+$/, ''))}…`;
}

const arrow = path => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;

export const QuoteCarousel = {
  cleanup: null,

  render() {
    const reviews = (copy.home.reviews || []).filter(review => review.text);
    if (!reviews.length) return '';
    const slides = reviews.map(review => ({ text: `"${review.text}"`, author: review.name, short: shorten(review.text) }));
    return `
      <div class="quote-carousel" id="home-quotes" role="group" aria-roledescription="carousel" aria-label="Client reviews">
        <div class="quote-slides">
          ${slides.map((slide, index) => `
            <div class="quote-slide ${index ? '' : 'is-active'}" ${index ? 'inert' : ''}>
              <blockquote class="editorial-quote font-serif ${slide.short ? 'is-short' : ''}">${slide.short ? `"${slide.short}"` : slide.text}</blockquote>
              <div class="quote-author">${slide.author}</div>
              ${slide.short ? `<button type="button" class="quote-more">${copy.home.readReview || 'Read full review'}</button>
              <template><blockquote class="quote-dialog-text font-serif">${slide.text}</blockquote><div class="quote-author">${slide.author}</div></template>` : ''}
            </div>`).join('')}
        </div>
        ${slides.length > 1 ? `
        <div class="quote-nav">
          <button type="button" class="quote-arrow" data-step="-1" aria-label="Previous review">${arrow('M15 5l-7 7 7 7')}</button>
          <span class="quote-count" aria-live="off">1 / ${slides.length}</span>
          <button type="button" class="quote-arrow" data-step="1" aria-label="Next review">${arrow('M9 5l7 7-7 7')}</button>
        </div>` : ''}
        <dialog class="quote-dialog" aria-label="Full review">
          <button type="button" class="quote-dialog-close" aria-label="Close review">${arrow('M6 6l12 12M18 6L6 18')}</button>
          <div class="quote-dialog-body"></div>
        </dialog>
      </div>
    `;
  },

  init() {
    this.destroy();
    const root = document.getElementById('home-quotes');
    if (!root) return;
    const slides = [...root.querySelectorAll('.quote-slide')];
    const dialog = root.querySelector('dialog');
    const area = root.querySelector('.quote-slides');
    const count = root.querySelector('.quote-count');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let current = 0, timer = null, visible = false, hovered = false;

    const schedule = () => {
      clearTimeout(timer);
      if (slides.length < 2 || reducedMotion || !visible || hovered || dialog.open || root.querySelector(':focus-visible')) return;
      timer = setTimeout(() => move(1), INTERVAL);
    };
    // The next review always enters from the side it was asked for, also when wrapping round
    const move = step => {
      const leaving = slides[current];
      leaving.classList.remove('is-active');
      leaving.inert = true;
      current = (current + step + slides.length) % slides.length;
      if (!reducedMotion) {
        slides.forEach(slide => slide.getAnimations().forEach(animation => animation.cancel()));
        const at = (x, opacity) => ({ transform: `translateX(${x * step}%)`, opacity, visibility: 'visible' });
        leaving.animate([at(0, 1), at(-100, 0)], SLIDE);
        slides[current].animate([at(100, 0), at(0, 1)], SLIDE);
      }
      slides[current].classList.add('is-active');
      slides[current].inert = false;
      if (count) count.textContent = `${current + 1} / ${slides.length}`;
      schedule();
    };

    root.querySelectorAll('.quote-arrow').forEach(button => button.addEventListener('click', () => move(Number(button.dataset.step))));
    slides.forEach(slide => {
      const template = slide.querySelector('template');
      if (!template) return;
      const open = () => { dialog.querySelector('.quote-dialog-body').replaceChildren(template.content.cloneNode(true)); dialog.showModal(); schedule(); };
      slide.querySelector('.quote-more').addEventListener('click', open);
      slide.querySelector('blockquote').addEventListener('click', open);
    });
    dialog.querySelector('.quote-dialog-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', schedule);

    root.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovered = true; schedule(); } });
    root.addEventListener('pointerleave', () => { hovered = false; schedule(); });
    root.addEventListener('focusin', schedule);
    root.addEventListener('focusout', () => setTimeout(schedule));

    // Swipe on touch screens, sideways scroll on trackpads. Vertical scrolling stays with the page.
    let startX = null, startY = 0, wheelLock = 0;
    area.addEventListener('touchstart', event => { startX = event.touches[0].clientX; startY = event.touches[0].clientY; }, { passive: true });
    area.addEventListener('touchend', event => {
      if (startX === null || slides.length < 2) return;
      const dx = event.changedTouches[0].clientX - startX, dy = event.changedTouches[0].clientY - startY;
      startX = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
    }, { passive: true });
    area.addEventListener('wheel', event => {
      if (slides.length < 2 || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      if (Math.abs(event.deltaX) < 12 || event.timeStamp < wheelLock) return;
      wheelLock = event.timeStamp + 700;
      move(event.deltaX > 0 ? 1 : -1);
    }, { passive: false });

    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, { threshold: 0.3 });
    observer.observe(root);
    this.cleanup = () => { clearTimeout(timer); observer.disconnect(); visible = false; };
  },

  destroy() {
    this.cleanup?.();
    this.cleanup = null;
  }
};
