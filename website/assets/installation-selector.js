(() => {
  function describeScrolling(pre, id, name) {
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-label', name);
    const hint = document.createElement('p');
    hint.className = 'installation-scroll-hint';
    hint.id = id + '-scroll-hint';
    hint.textContent = 'Scroll for the rest of a line. With focus on the example, use the Left and Right Arrow keys.';
    hint.hidden = true;
    pre.before(hint);
    function update() {
      const scrolls = pre.clientWidth > 0 && pre.scrollWidth > pre.clientWidth;
      hint.hidden = !scrolls;
      if (scrolls) pre.setAttribute('aria-describedby', hint.id);
      else pre.removeAttribute('aria-describedby');
    }
    new ResizeObserver(update).observe(pre);
    update();
  }

  function bindCopy(button, code, status) {
    const original = button.textContent;
    button.addEventListener('click', async () => {
      const value = code.textContent;
      status.textContent = '';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(value);
        } else {
          const field = document.createElement('textarea');
          const previous = document.activeElement;
          field.value = value;
          field.style.position = 'fixed';
          field.style.opacity = '0';
          document.body.append(field);
          try {
            field.select();
            if (!document.execCommand('copy')) throw Error('Clipboard permission unavailable');
          } finally {
            field.remove();
            previous?.focus();
          }
        }
        status.textContent = 'Copied. Review the example before continuing.';
        button.textContent = 'Copied!';
      } catch {
        status.textContent = 'Clipboard access is unavailable. Select and copy the text manually.';
        button.textContent = original;
      }
    });
  }

  function copyBar(code, label, id) {
    const bar = document.createElement('div');
    bar.className = 'installation-copy-bar';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Copy';
    button.setAttribute('aria-label', label);
    const status = document.createElement('span');
    status.id = id;
    status.setAttribute('role', 'status');
    button.setAttribute('aria-describedby', id);
    bar.append(button, status);
    code.parentElement.before(bar);
    bindCopy(button, code, status);
    describeScrolling(code.parentElement, id, label.replace(/^Copy /, ''));
  }

  document.querySelectorAll('[data-copy-target]').forEach(button => {
    const code = document.getElementById(button.dataset.copyTarget);
    const status = document.getElementById(button.getAttribute('aria-describedby'));
    if (code && status) {
      bindCopy(button, code, status);
      describeScrolling(code.parentElement, code.id, button.getAttribute('aria-label').replace(/^Copy /, ''));
    }
  });
  document.querySelectorAll('[data-recovery-code] > code').forEach((code, i) => {
    copyBar(code, 'Copy Backup Or Restore Example ' + (i + 1), 'recovery-copy-status-' + i);
  });
  const names = ['Portainer Stack', 'Docker Compose', 'Docker CLI'];
  document.querySelectorAll('[data-install-methods]').forEach(root => {
    const panels = Array.from(root.querySelectorAll('[data-method]'));
    if (panels.length !== names.length) return;
    const list = document.createElement('div');
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-label', 'Installation methods');
    // Keep the browser's own fragment jump aligned with the tabs.
    const bookmarks = document.createElement('div');
    bookmarks.className = 'installation-bookmarks';
    const tabs = panels.map((panel, i) => {
      const key = panel.dataset.method;
      const heading = panel.querySelector('h3[id="' + key + '"]');
      if (heading) {
        const bookmark = document.createElement('span');
        bookmark.id = heading.id;
        bookmark.setAttribute('aria-hidden', 'true');
        heading.removeAttribute('id');
        bookmarks.append(bookmark);
      }
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.id = 'installation-tab-' + key;
      tab.textContent = names[i];
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'installation-panel-' + key);
      panel.id = 'installation-panel-' + key;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
      list.append(tab);
      panel.querySelectorAll('pre > code').forEach((code, n) => {
        const kind = code.classList.contains('language-yaml') ? 'YAML' : 'commands';
        copyBar(code, 'Copy ' + names[i] + ' ' + kind, 'installation-copy-status-' + key + '-' + n);
      });
      return tab;
    });
    function select(n, focus = false) {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === n));
        tab.tabIndex = i === n ? 0 : -1;
        panels[i].hidden = i !== n;
      });
      if (focus) tabs[n].focus();
    }
    function selectHash(scroll = false) {
      const elem = document.getElementById(location.hash.slice(1));
      const isMethodBookmark = elem && bookmarks.contains(elem);
      const n = panels.findIndex(panel => elem && (isMethodBookmark ? panel.dataset.method === elem.id :
        panel === elem || panel.contains(elem)));
      if (n < 0) return;
      const disclosure = root.closest('details');
      if (disclosure) disclosure.open = true;
      select(n);
      if (scroll) (isMethodBookmark ? list : elem).scrollIntoView();
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('keydown', event => {
        const keys = {ArrowLeft: (i + tabs.length - 1) % tabs.length,
          ArrowRight: (i + 1) % tabs.length, Home: 0, End: tabs.length - 1};
        if (!Object.hasOwn(keys, event.key)) return;
        event.preventDefault();
        select(keys[event.key], true);
      });
    });
    root.prepend(bookmarks, list);
    select(0);
    selectHash(true);
    window.addEventListener('hashchange', () => selectHash(true));
    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
          event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#"]');
      if (link && !link.target && link.hash === location.hash) selectHash(true);
    });
  });
})();
