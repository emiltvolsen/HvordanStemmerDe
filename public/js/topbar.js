// The thin bar at the top of the window.
//
// It is not there to begin with: on the front page the hero already has
// the same links. Once you have scrolled past the hero it slides down and
// stays, so the way back is always one click away, and it leaves again
// only when you are back at the very top.

// How far down the hero you have to be before the bar appears. 0.7 means
// "once seven tenths of the photo has gone past the top of the window".
const HERO_SHARE = 0.7;

// On a page with no hero (one vote, the about page) the bar may as well
// appear at once — those pages have no links of their own at the top.
const PLAIN_PAGE_TRIGGER = 40;

export function setupTopBar(bar, hero) {
  let shown = null; // null so the first run always applies a state
  let queued = false;

  function update() {
    queued = false;
    const trigger = hero.hidden ? PLAIN_PAGE_TRIGGER : hero.offsetHeight * HERO_SHARE;
    const should = window.scrollY > trigger;
    if (should === shown) return;

    shown = should;
    bar.classList.toggle('is-shown', should);
    // "inert" takes the whole bar out of the page while it is off screen:
    // its links cannot be tabbed to and screen readers skip them. Without
    // it, a keyboard user would tab into a bar they cannot see.
    bar.inert = !should;
  }

  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }, { passive: true });

  update();
  // The caller runs this again after switching pages, because the hero
  // disappears and reappears and the trigger changes with it.
  return update;
}
