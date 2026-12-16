(() => {
  'use strict';
  const words = text => text.toLocaleLowerCase('en-GB').match(/[\p{L}\p{N}]+/gu) || [];
  document.querySelectorAll('[data-documentation-search]').forEach(form => {
    const input = form.querySelector('input');
    const status = form.parentElement.querySelector('[role="status"]');
    const results = form.parentElement.querySelector('ol');
    const more = form.parentElement.querySelector('[data-show-more-results]');
    const pageSize = 12;
    let matches = [];
    let terms = [];
    let index;
    function showResults(focusNew = false) {
      const start = results.children.length;
      const visible = matches.slice(start, start + pageSize);
      for (const {url, title, section, body} of visible) {
        const row = document.createElement('li');
        const link = document.createElement('a');
        const preview = document.createElement('p');
        link.href = url;
        link.textContent = section;
        row.append(link);
        if (section !== title) {
          const parent = document.createElement('p');
          parent.className = 'search-result-guide';
          parent.textContent = title;
          row.append(parent);
        }
        const sentences = body.match(/[^.!?]+[.!?]?/g) || [];
        const snippet = (sentences.find(sentence => terms.some(term => words(sentence).includes(term))) || body).trim();
        preview.textContent = snippet.length > 180 ? snippet.slice(0, 180).trimEnd() + '…' : snippet;
        row.append(preview);
        results.append(row);
      }
      const count = results.children.length;
      status.textContent = !count ? 'No results. Try another word or browse the Documentation Centre.' :
        count < matches.length ? 'Showing ' + count + ' of ' + matches.length + ' results.' :
          count + (count === 1 ? ' result.' : ' results.');
      if (focusNew) results.children[start]?.querySelector('a').focus();
      more.hidden = count >= matches.length;
    }
    more.addEventListener('click', () => showResults(true));
    let request = 0;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const current = ++request;
      terms = [...new Set(words(input.value))];
      matches = [];
      more.hidden = true;
      results.replaceChildren();
      if (!terms.length) {
        status.textContent = 'Enter a word or phrase to search the guides and FAQs.';
        return;
      }
      status.textContent = 'Searching the guides and FAQs…';
      try {
        index ||= fetch('/assets/documentation-search.json', {
          credentials: 'omit', referrerPolicy: 'no-referrer'
        }).then(response => {
          if (!response.ok) throw Error('Search index unavailable');
          return response.json();
        });
        const entries = await index;
        if (current !== request) return;
        for (const [url, title, section, body] of entries) {
          if (!/^\/(?:documentation(?:\/[a-z0-9-]+)?|faq)\/(?:#[\p{L}\p{N}_-]+)?$/u.test(url)) continue;
          const heading = words(title + ' ' + section);
          const all = new Set([...heading, ...words(body)]);
          if (!terms.every(term => all.has(term))) continue;
          const score = terms.reduce((total, term) => total + (heading.includes(term) ? 6 : 1), 0) +
            (heading.join(' ').includes(terms.join(' ')) ? 8 : 0);
          matches.push({url, title, section, body, score});
        }
        matches.sort((left, right) => right.score - left.score);
        showResults();
      } catch {
        index = undefined;
        if (current === request) status.textContent = 'Search is unavailable. Use the Documentation Centre or FAQs.';
      }
    });
    form.hidden = false;
  });

  function openQuestion() {
    const id = location.hash.slice(1);
    if (!/^faq-answer-[a-z0-9-]+$/.test(id)) return;
    const question = document.getElementById(id);
    if (question instanceof HTMLDetailsElement && !question.open) {
      question.open = true;
      question.scrollIntoView();
    }
  }
  openQuestion();
  window.addEventListener('hashchange', openQuestion);
})();
