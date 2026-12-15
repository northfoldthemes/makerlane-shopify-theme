/*
  Hero background video: exposes a pause/play control and keeps the video
  paused for visitors who prefer reduced motion.
*/
(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function setState(button, video, paused) {
    button.setAttribute('aria-pressed', paused ? 'true' : 'false');
    button.setAttribute('aria-label', paused ? button.dataset.labelPlay : button.dataset.labelPause);
    if (paused) {
      video.pause();
    } else {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(function () {
          button.setAttribute('aria-pressed', 'true');
          button.setAttribute('aria-label', button.dataset.labelPlay);
        });
      }
    }
  }

  function init(root) {
    root.querySelectorAll('[data-hero-video-toggle]').forEach(function (button) {
      if (button.dataset.heroReady) return;
      const hero = button.closest('.hero');
      const video = hero ? hero.querySelector('video') : null;
      if (!video) return;

      button.dataset.heroReady = 'true';
      button.hidden = false;
      setState(button, video, reduceMotion.matches);

      button.addEventListener('click', function () {
        setState(button, video, button.getAttribute('aria-pressed') !== 'true');
      });
    });
  }

  init(document);
  document.addEventListener('shopify:section:load', function (event) {
    init(event.target);
  });
})();
