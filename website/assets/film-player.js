(function () {
  const watch = document.getElementById('watch-film');
  const stage = document.getElementById('film-stage');
  const video = document.getElementById('in-place-film');
  const posterCaption = document.getElementById('film-poster-caption');
  const close = document.getElementById('close-film');
  const feedback = document.getElementById('film-feedback');
  let activation = 0;

  function active() {
    return stage.classList.contains('is-playing');
  }

  function report(message) {
    feedback.textContent = message;
  }

  function bringIntoView() {
    const rect = stage.getBoundingClientRect();
    const header = document.querySelector('.site-header');
    const top = header ? header.getBoundingClientRect().bottom : 0;
    if (rect.top < top || rect.bottom > window.innerHeight) {
      stage.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'auto'});
    }
    video.focus({preventScroll: true});
  }

  function play(attempt) {
    video.play().catch(() => {
      if (active() && attempt === activation && !video.error) {
        report('Select Play on the film to start playback.');
      }
    });
  }

  function restore(message = '', returnFocus = false) {
    if (!active()) return;
    ++activation;
    const focusWasInFilm = stage.contains(document.activeElement) ||
      document.activeElement === close;
    // Reveal the original image before detaching media so the frame never blanks.
    stage.classList.remove('is-playing');
    video.hidden = true;
    posterCaption.hidden = false;
    close.hidden = true;
    watch.setAttribute('aria-expanded', 'false');
    video.pause();
    video.removeAttribute('src');
    video.querySelector('track')?.remove();
    video.load();
    report(message);
    if (returnFocus || focusWasInFilm) watch.focus();
  }

  watch.addEventListener('click', () => {
    if (active()) {
      play(activation);
      bringIntoView();
      return;
    }
    const attempt = ++activation;
    report('');
    video.muted = false;
    const captions = document.createElement('track');
    captions.kind = 'captions';
    captions.srclang = 'en';
    captions.label = 'English';
    captions.src = '/assets/film/in-place.vtt';
    video.append(captions);
    video.src = '/assets/film/in-place.mp4';
    stage.classList.add('is-playing');
    video.hidden = false;
    posterCaption.hidden = true;
    close.hidden = false;
    watch.setAttribute('aria-expanded', 'true');
    // Keep play within the deliberate user activation; never force fullscreen.
    play(attempt);
    bringIntoView();
  });

  video.addEventListener('playing', () => { if (active()) report(''); });
  video.addEventListener('ended', () => restore());
  video.addEventListener('error', () => {
    if (active() && video.error) {
      restore('The film could not be loaded. Select Watch Caffoot Lite In Action to try again.', true);
    }
  });
  close.addEventListener('click', () => restore('', true));
  stage.closest('figure').addEventListener('keydown', event => {
    if (event.key === 'Escape' && active() && !document.fullscreenElement &&
        !document.webkitFullscreenElement && !video.webkitDisplayingFullscreen) {
      event.preventDefault();
      restore('', true);
    }
  });
  watch.hidden = false;
})();
