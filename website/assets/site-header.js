(() => {
  'use strict';
  const button = document.getElementById('menu');
  const navigation = document.getElementById('navlinks');
  if (!button || !navigation) return;
  const narrow = window.matchMedia('(max-width: 1100px)');
  const header = button.closest('.site-header');
  header.classList.add('has-menu');
  let lastFocused = null;

  const privacyPanel = document.getElementById('analytics-panel');
  if (privacyPanel) {
    const inlinePrivacy = window.matchMedia('(max-width: 760px)');
    function placePrivacyPanel() {
      const inline = inlinePrivacy.matches;
      const footerPosition = document.getElementById('privacy-panel-position');
      const position = inline ? header : footerPosition;
      const focused = document.activeElement;
      const restoreFocus = privacyPanel.contains(focused);
      if (inline) privacyPanel.setAttribute('data-privacy-layout', 'inline');
      else privacyPanel.removeAttribute('data-privacy-layout');
      if (position && position.nextElementSibling !== privacyPanel) {
        position.after(privacyPanel);
        if (restoreFocus) focused.focus({preventScroll: !inline});
      }
    }
    placePrivacyPanel();
    document.addEventListener('DOMContentLoaded', placePrivacyPanel, {once: true});
    inlinePrivacy.addEventListener('change', placePrivacyPanel);
  }

  // The browser may hide a focused control before reporting the new breakpoint.
  document.addEventListener('focusin', event => {
    lastFocused = header.contains(event.target) ? event.target : null;
  });
  document.addEventListener('pointerdown', event => {
    if (!header.contains(event.target)) lastFocused = null;
  });

  function setOpen(open) {
    navigation.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
  }

  button.addEventListener('click', () => {
    setOpen(button.getAttribute('aria-expanded') !== 'true');
  });
  navigation.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (narrow.matches && link) {
      setOpen(false);
      // A link within this document must not leave focus in the hidden menu.
      const target = new URL(link.href);
      if (target.pathname === location.pathname && target.hash) {
        const destination = document.getElementById(target.hash.slice(1));
        if (destination) {
          if (!destination.hasAttribute('tabindex')) destination.tabIndex = -1;
          destination.focus({preventScroll: true});
        }
      }
    }
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.key !== 'Escape' || button.getAttribute('aria-expanded') !== 'true') return;
    event.preventDefault();
    setOpen(false);
    button.focus();
  });
  narrow.addEventListener('change', () => {
    const focused = document.activeElement === document.body ? lastFocused : document.activeElement;
    if (narrow.matches && navigation.contains(focused)) button.focus({preventScroll: true});
    if (!narrow.matches && focused === button) navigation.querySelector('a').focus({preventScroll: true});
    setOpen(false);
  });
})();
