/* ==========================================================================
   SCROLL REVEAL OBSERVER
   Adds `.revealed` when an element enters the viewport, then strips the
   reveal classes once the entrance has played so the element's own
   transitions (hover lifts, shadows) work without delay afterwards.
   ========================================================================== */

const REVEAL_CLASSES = ['reveal', 'revealed', 'reveal-left', 'reveal-right', 'reveal-zoom',
    'delay-0', 'delay-1', 'delay-2', 'delay-3', 'delay-4'];
// Longest entrance (1.1s transform, or the 1.3s photo curtain) plus the largest stagger delay
const CLEANUP_AFTER_MS = 2200;

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let revealObserver = null;

function reveal(el) {
    el.classList.add('revealed');
    setTimeout(() => el.classList.remove(...REVEAL_CLASSES), prefersReducedMotion ? 0 : CLEANUP_AFTER_MS);
}

export function observeRevealElements(container = document) {
    const revealElements = container.querySelectorAll ? container.querySelectorAll('.reveal:not(.revealed)') : [];

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        revealElements.forEach(reveal);
        return;
    }

    if (!revealObserver) {
        revealObserver = new IntersectionObserver((entries, obs) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    reveal(entry.target);
                    obs.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0, // Bagian yang sangat panjang (daftar ulasan di HP) tetap muncul
            rootMargin: '0px 0px -60px 0px'
        });
    }

    revealElements.forEach(el => revealObserver.observe(el));
}

// Global window exposure for non-module scripts or inline callbacks if needed
if (typeof window !== 'undefined') {
    window.observeRevealElements = observeRevealElements;
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => observeRevealElements());
} else {
    observeRevealElements();
}
