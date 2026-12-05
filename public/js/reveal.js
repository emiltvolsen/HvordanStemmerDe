// Two small scroll effects.
//
// 1. reveal()  – an element starts faded out and slightly lower than its
//                real place, and slides up into it the moment it scrolls
//                into view. Cards further down the list wait a little
//                longer than the one above, so they arrive one by one.
// 2. parallax()– the hero photo drifts slower than the page, so the title
//                appears to lift off the chamber as you scroll away.
//
// Both switch themselves off for people who ask for reduced motion.

const SHOWN = 'is-visible';
const STILL = window.matchMedia('(prefers-reduced-motion: reduce)');

// ---------- 1. Reveal on scroll ----------

// An IntersectionObserver is the browser telling *us* when something comes
// into view, instead of us asking on every scroll event. It is both simpler
// and far cheaper.
//
// rootMargin shrinks the window we measure against by 8% at the bottom, so
// an element starts moving just after it has properly entered the screen,
// not while it is still a sliver at the very edge.
const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add(SHOWN);
    watcher.unobserve(entry.target); // shown once, then left alone
  }
}, { rootMargin: '0px 0px -8% 0px' });

// The stagger: each element in a batch waits 55 ms longer than the one
// before it, but never more than 6 steps, or the last card in a long list
// would hang around for half a second.
const STEP_MS = 55;
const MAX_STEPS = 6;

// elements – anything you can loop over: an array, a NodeList, the .children
// of an element, or a single element on its own.
export function reveal(elements) {
  const list = elements instanceof Element ? [elements] : Array.from(elements);

  // No animation wanted? Put everything straight into its final state.
  if (STILL.matches) {
    for (const element of list) element.classList.add(SHOWN);
    return;
  }

  list.forEach((element, index) => {
    element.classList.add('reveal');
    element.style.setProperty('--reveal-delay', `${Math.min(index, MAX_STEPS) * STEP_MS}ms`);
    watcher.observe(element);
  });
}

// ---------- 2. Hero parallax ----------

const DRIFT = 0.3; // the photo moves 30% as fast as the page

export function parallax(hero) {
  if (STILL.matches) return;

  // Scroll events fire far more often than the screen refreshes.
  // requestAnimationFrame lets us do the work once per frame instead,
  // which is the difference between smooth and juddery.
  let queued = false;

  function update() {
    queued = false;
    // Past the bottom of the hero there is nothing left to move.
    const distance = Math.min(window.scrollY, hero.offsetHeight);
    hero.style.setProperty('--hero-drift', `${distance * DRIFT}px`);
  }

  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }, { passive: true }); // "I will not call preventDefault", so the browser
                         // can keep scrolling while our code runs

  update();
}
