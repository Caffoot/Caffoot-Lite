(() => {
  'use strict';
  const button = document.getElementById('menu');
  const navigation = document.getElementById('navlinks');
  if (!button || !navigation) return;
  const narrow = window.matchMedia('(max-width: 1100px)');
  const header = button.closest('.site-header');
  header.classList.add('has-menu');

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
    if (narrow.matches && navigation.contains(document.activeElement)) button.focus();
    if (!narrow.matches && document.activeElement === button) navigation.querySelector('a').focus();
    setOpen(false);
  });
})();
