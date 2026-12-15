(() => {
  'use strict';
  const words = text => text.toLocaleLowerCase('en-GB').match(/[\p{L}\p{N}]+/gu) || [];
  document.querySelectorAll('[data-documentation-search]').forEach(form => {
    const input = form.querySelector('input');
    const status = form.parentElement.querySelector('[role="status"]');
    const results = form.parentElement.querySelector('ol');
    let index;
    let request = 0;
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const current = ++request;
      const terms = [...new Set(words(input.value))];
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
        const matches = [];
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
        const visible = matches.slice(0, 12);
        status.textContent = !visible.length ? 'No results. Try another word or browse the Guide Index.' :
          matches.length > 12 ? 'Showing the first 12 of ' + matches.length + ' results.' :
            matches.length + (matches.length === 1 ? ' result.' : ' results.');
        for (const {url, title, section, body} of visible) {
          const row = document.createElement('li');
          const link = document.createElement('a');
          const preview = document.createElement('p');
          link.href = url;
          link.textContent = section === title ? title : section + ' · ' + title;
          const sentences = body.match(/[^.!?]+[.!?]?/g) || [];
          const snippet = (sentences.find(sentence => terms.some(term => words(sentence).includes(term))) || body).trim();
          preview.textContent = snippet.length > 180 ? snippet.slice(0, 180).trimEnd() + '…' : snippet;
          row.append(link, preview);
          results.append(row);
        }
      } catch {
        index = undefined;
        if (current === request) status.textContent = 'Search is unavailable. Use the Guide Index or FAQs.';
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
