(function () {
  const media = window.matchMedia('(max-width:700px)');
  const panels = document.querySelectorAll('.doc-navigation details');

  function adapt() {
    for (const panel of panels) {
      const summary = panel.querySelector(':scope > summary');
      const active = document.activeElement;
      const willHideFocus = media.matches && panel.open && panel.contains(active) && !summary?.contains(active);
      panel.open = !media.matches;
      if (willHideFocus) summary?.focus({preventScroll: true});
    }
  }

  adapt();
  media.addEventListener('change', adapt);
})();
