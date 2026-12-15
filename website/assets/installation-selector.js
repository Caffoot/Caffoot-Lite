(() => {
  const names = ['Portainer Stack', 'Docker Compose', 'Docker CLI'];
  document.querySelectorAll('[data-install-methods]').forEach(root => {
    const panels = Array.from(root.querySelectorAll('[data-method]'));
    if (panels.length !== names.length) return;
    const list = document.createElement('div');
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-label', 'Installation methods');
    const tabs = panels.map((panel, i) => {
      const key = panel.dataset.method;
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
        const pre = code.parentElement;
        const bar = document.createElement('div');
        bar.className = 'installation-copy-bar';
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Copy';
        const kind = code.classList.contains('language-yaml') ? 'YAML' : 'commands';
        button.setAttribute('aria-label', 'Copy ' + names[i] + ' ' + kind);
        const status = document.createElement('span');
        status.id = 'installation-copy-status-' + key + '-' + n;
        status.setAttribute('role', 'status');
        button.setAttribute('aria-describedby', status.id);
        bar.append(button, status);
        pre.before(bar);
        button.addEventListener('click', async () => {
          status.textContent = '';
          try {
            await navigator.clipboard.writeText(code.textContent);
            status.textContent = 'Copied.';
          } catch {
            status.textContent = 'Clipboard access unavailable. Select and copy the text manually.';
          }
        });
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
      const n = panels.findIndex(panel => elem && (panel === elem || panel.contains(elem)));
      if (n < 0) return;
      const disclosure = root.closest('details');
      if (disclosure) disclosure.open = true;
      select(n);
      if (scroll) (elem.id === panels[n].dataset.method ? list : elem).scrollIntoView();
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
    root.prepend(list);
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
