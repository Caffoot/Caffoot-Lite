/* Supplier pages share the existing inventory tables, cards and modal shell. */
'use strict';
(function () {
  const api = '/api/suppliers';
  const tabs = [
    ['overview', 'Overview', 'grid'], ['locations', 'Locations', 'network'],
    ['contacts', 'Contacts', 'users'], ['notes', 'Notes & Issues', 'history'],
    ['equipment', 'Supplied Equipment', 'box']
  ];
  let config, active = false, requestId = 0, draftId = 0, pending = false, returnDialog;
  let directory, supplier, supplierId, purchasing, tab = 'overview', notesView = 'notes', loading = false, error = '';
  let statusFilter = '', issueCategoryFilter = '', equipmentType = '';
  const supplierTabs = () => tabs.filter(([key]) => key !== 'equipment' || supplier?.equipment);
  const issueStatuses = ['Open', 'In Progress', 'Resolved', 'Closed'];
  const issueTones = {Open: 'maintenance', 'In Progress': 'issue-progress', Resolved: '', Closed: 'retired'};
  let search = '', categoryFilter = '', contactSearch = '', contactFilter = '', noteFilter = 'all';

  const safe = value => config.escape(value);
  const icon = name => config.icon('i-' + name);
  const displayEquipmentType = name => window.caffootPublicDeviceTypeName?.(name) ?? (name === 'Server - Physical' ? 'Server' : name === 'Server - Virtual' ? 'Virtual Machine' : name);
  const editable = () => config?.canEdit();
  const list = (items, fallback = 'Not Recorded') => items.filter(Boolean).map(safe).join('<br>') || fallback;
  const locationAddress = location => list(location ? [location.address, location.city, location.postcode, location.country] : []);
  const labelStatus = state => ({active: 'Active', archived: 'Archived', disabled: 'Disabled'})[state];
  const badge = state => `<span class="device-status ${state === 'active' ? '' : state === 'disabled' ? 'retired' : 'maintenance'}">${labelStatus(state)}</span>`;
  const findContact = id => supplier.contacts.find(item => item.id === id);
  const findLocation = id => supplier.locations.find(item => item.id === id);
  const findNote = id => supplier.notes.find(item => item.id === id);
  const options = (entries, selected) => entries.map(([value, label]) =>
    `<option value="${safe(value)}"${String(value) === String(selected) ? ' selected' : ''}>${safe(label)}</option>`).join('');

  function button(label, action, id = '', style = 'btn-outline') {
    return `<button class="btn ${style}" type="button" data-supplier-action="${action}" data-id="${safe(id)}">${safe(label)}</button>`;
  }
  function nameButton(label, action, id) {
    return `<button class="device-name" type="button" data-supplier-action="${action}" data-id="${id}">${safe(label)}</button>`;
  }
  function header(title, heading, actions = '', actionExplanation = '') {
    return `<div class="section-page-header">
      <div class="header"><div><h1 tabindex="-1" id="supplier-page-heading">${safe(title)}</h1><p>${safe(heading)}</p></div>
      ${actions ? `<div class="record-page-actions">${actions}
        ${actionExplanation ? `<p class="sub supplier-header-retention">${safe(actionExplanation)}</p>` : ''}
      </div>` : ''}</div></div>`;
  }
  function sectionHeading(title, description, actions = '') {
    return `<div class="section-heading"><div><h2>${title}</h2><p>${description}</p></div><div class="record-page-actions">${actions}</div></div>`;
  }
  function table(headings, rows, empty, id = '') {
    return `<div class="device-table-card"><div class="device-table-scroll" tabindex="0" role="region" aria-label="${safe(headings[0])} table">
      <table class="device-table" role="table"><thead role="rowgroup"><tr role="row">${headings.map(label => `<th scope="col" role="columnheader">${label}</th>`).join('')}</tr></thead>
      <tbody role="rowgroup"${id ? ` id="${id}"` : ''}>${rows || emptyRow(headings.length, empty)}</tbody></table></div></div>`;
  }
  // Keep the focused action inside its own table after keyboard navigation or
  // a narrower window. Do not change focus or scroll an unrelated table.
  function revealFocusedSupplierTableAction() {
    const control = document.activeElement;
    if (!control?.matches('button[data-supplier-action]')) return;
    const scroll = control.closest('.supplier-live .device-table-scroll');
    if (!scroll || !control.getClientRects().length) return;
    const style = getComputedStyle(control);
    const outline = (parseFloat(style.outlineWidth) || 0) + Math.max(0, parseFloat(style.outlineOffset) || 0);
    const bounds = control.getBoundingClientRect();
    if (bounds.top - outline < 0 || bounds.bottom + outline > innerHeight)
      control.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
    const button = control.getBoundingClientRect(), region = scroll.getBoundingClientRect();
    const left = region.left + scroll.clientLeft + outline;
    const right = region.left + scroll.clientLeft + scroll.clientWidth - outline;
    if (button.right > right) scroll.scrollLeft += button.right - right;
    else if (button.left < left) scroll.scrollLeft -= left - button.left;
  }
  window.addEventListener('resize', () => requestAnimationFrame(revealFocusedSupplierTableAction));
  document.addEventListener('focusin', event => {
    if (event.target.closest('.supplier-live .device-table-scroll button[data-supplier-action]'))
      requestAnimationFrame(revealFocusedSupplierTableAction);
  });

  function emptyRow(columns, message) {
    return `<tr><td colspan="${columns}"><div class="department-empty">${safe(message)}</div></td></tr>`;
  }
  function field(label, name, value = '', {type = 'text', attrs = '', wide = false} = {}) {
    const control = type === 'textarea'
      ? `<textarea class="input" id="supplier-${name}" name="${name}" ${attrs}>${safe(value)}</textarea>`
      : `<input class="input" id="supplier-${name}" name="${name}" type="${type}" value="${safe(value)}" ${attrs}>`;
    return `<div class="record-form-field${wide ? ' staff-span-two' : ''}"><label for="supplier-${name}">${label}</label>${control}</div>`;
  }
  function select(label, name, entries, value = '') {
    return `<div class="device-filter"><label for="supplier-${name}">${label}</label>
      <select id="supplier-${name}" name="${name}">${options(entries, value)}</select></div>`;
  }
  function toolSearch(label, id, value, filter, placeholder) {
    return `<div class="device-toolbar"><div class="supplier-filters">
      <div><label class="device-search-label" for="${id}">${label}</label><div class="device-search-wrap">${icon('users')}
      <input class="device-search" id="${id}" type="search" value="${safe(value)}" placeholder="${placeholder}" autocomplete="off"></div></div>
      ${filter}</div></div>`;
  }
  function card(title, content, action = '') {
    return `<article class="card card-padded"><div class="row-between supplier-row"><h3>${title}</h3>${action}</div>${content}</article>`;
  }
  function info(label, value) {
    return `<div class="info-row"><label>${label}</label><b>${value || 'Not Recorded'}</b></div>`;
  }
  function webLink(url, label) {
    try {
      const parsed = new URL(url);
      if (['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password)
        return `<a class="inline-link" href="${safe(parsed.href)}" target="_blank" rel="noopener noreferrer">${safe(label)}</a>`;
    } catch (_) { /* Render invalid stored values as text. */ }
    return safe(label);
  }
  function categoryTags(ids, catalogue) {
    return catalogue.filter(item => ids.includes(item.id)).map(item =>
      `<span class="pill">${safe(item.name)}${item.archived ? ' (Archived)' : ''}</span>`).join(' ') || '—';
  }
  function directoryResults() {
    const query = search.trim().toLocaleLowerCase('en-GB');
    const matches = directory.suppliers.filter(item =>
      (!categoryFilter || item.categoryIds.includes(Number(categoryFilter))) &&
      (item.name + ' ' + item.description).toLocaleLowerCase('en-GB').includes(query));
    const rows = matches.map(item => `<tr><td>${nameButton(item.name, 'open', item.id)}${item.city ? `<div class="sub">${safe(item.city)}</div>` : ''}</td>
      <td>${categoryTags(item.categoryIds, directory.categories)}</td><td>${item.locationCount}</td><td>${item.contactCount}</td>
      <td>${badge(item.status)}</td><td class="supplier-table-actions">${button('View', 'open', item.id)}</td></tr>`).join('');
    const total = directory.suppliers.length;
    return {rows, summary: `Showing ${matches.length} of ${total} ${total === 1 ? 'supplier' : 'suppliers'}`};
  }
  function renderDirectory() {
    const {rows, summary} = directoryResults();
    const activeCategories = directory.categories.filter(item => !item.archived);
    return header('Suppliers', 'Manage supplier companies, locations and contacts.',
      editable() ? button('Manage Categories', 'categories') + button('Add Supplier', 'supplier-form', '', 'primary') : '') +
      `<nav class="tabs" aria-label="Supplier Sections">
        <button type="button" class="tab section-tab-control active" aria-current="page" data-supplier-action="directory">${icon('users')}Supplier Directory</button></nav>
      <section class="stock-panel" aria-label="Supplier Directory">
      ${toolSearch('Search Suppliers', 'supplier-search', search,
        select('Filter By Category', 'category-filter', [['', 'All Categories'], ...activeCategories.map(item => [item.id, item.name])], categoryFilter),
        'Search by supplier name or description')}
      <div class="device-results-head"><div><h2>Supplier Directory</h2><p id="supplier-result-count" aria-live="polite">${summary}</p></div></div>
      ${table(['Supplier Name', 'Categories', 'Locations', 'Contacts', 'Status', 'Actions'], rows, 'No Suppliers Match These Filters', 'supplier-directory-rows')}</section>`;
  }
  function contactScope(contact) {
    return contact.companyWide ? 'Company-wide' : contact.locationIds.map(id => {
      const location = findLocation(id);
      return location ? location.name + (location.archived ? ' (Archived)' : '') : '';
    }).filter(Boolean).join(', ');
  }
  function lifecycleActions(record, item, status = item.archived ? 'archived' : 'active') {
    if (!editable()) return {buttons: '', explanation: ''};
    const key = record === 'supplier' ? '' : item.id;
    let lifecycle = status === 'archived' ? button('Reactivate', record + '.reactivate', key) : button('Archive', record + '.archive', key);
    if (record === 'supplier' && item.hasSupplyHistory)
      lifecycle = config.admin ? button(status === 'disabled' ? 'Re-Enable' : 'Disable', status === 'disabled' ? 'supplier.enable' : 'supplier.disable') : '';
    const explanation = item.deleteReason || '';
    const adminHint = record === 'supplier' && item.hasSupplyHistory && !config.admin
      ? ' An administrator can change its availability.' : '';
    return {
      buttons: lifecycle + (explanation ? '' : button('Delete', record + '.delete', key)),
      explanation: explanation ? explanation + adminHint : ''
    };
  }
  function lifecycleButtons(record, item) {
    const {buttons, explanation} = lifecycleActions(record, item);
    return buttons + (explanation ? `<p class="sub supplier-retention">${safe(explanation)}</p>` : '');
  }
  function renderOverview() {
    const location = supplier.locations.find(item => item.main);
    const information = info('Supplier Name', safe(supplier.name)) +
      info('Description', `<span class="supplier-note-text">${safe(supplier.description || 'Not Recorded')}</span>`) +
      info('Website', webLink(supplier.website, supplier.website)) + info('Company Address', locationAddress(location)) +
      info('Categories', categoryTags(supplier.categoryIds, supplier.categories));
    const metrics = [
      ['Locations', 'locations', supplier.locations.filter(item => !item.archived).length],
      ['Contacts', 'contacts', supplier.contacts.filter(item => !item.archived).length],
      ['Active Issues', 'issues', supplier.issues.filter(issue => ['Open', 'In Progress'].includes(issue.status)).length],
      ...(supplier.equipment ? [['Supplier Equipment', 'equipment', BigInt(supplier.equipment.quantity).toLocaleString('en-GB')]] : []),
    ].map(([label, key, count]) =>
      `<button class="card card-padded stat stock-report-metric" type="button" data-supplier-action="tab" data-id="${key}">
        <span class="statnum">${count}</span><span class="stathead">${label}</span></button>`).join('');
    return sectionHeading('Supplier Overview', 'Company details and a summary of the supplier relationship.') +
      `<div class="two-col">${card('Company Information', information + '<p class="sub">The company address uses the Main Office Location.</p>')}
      ${card('At A Glance', '<div class="supplier-metrics">' + metrics + '</div>')}</div>`;
  }
  function renderLocations() {
    const entries = supplier.locations.map(location => {
      const contacts = supplier.contacts.filter(contact => contact.companyWide || contact.locationIds.includes(location.id));
      const rows = contacts.map(contact => `<tr><td>${nameButton(contact.name, 'contact-details', contact.id)}
        ${contact.archived ? badge('archived') : ''}</td><td>${safe(contact.role || '—')}</td><td>${safe(contactScope(contact))}</td>
        <td>${button('View', 'contact-details', contact.id)}</td></tr>`).join('');
      return card(safe(location.name) + (location.main ? ' <span class="pill">Primary Address</span>' : '') +
        (location.archived ? ' ' + badge('archived') : ''),
        `<p class="sub">${locationAddress(location)}</p><div class="divider"></div><h3>Contacts At This Location</h3>
         ${table(['Contact', 'Role', 'Location Scope', 'Actions'], rows, 'No Contacts Recorded For This Location')}
         ${editable() ? `<div class="record-details-actions">${location.main || location.archived ? '' : button('Make Main Office', 'location.make-main', location.id)}
           ${lifecycleButtons('location', location)}</div>` : ''}`,
        editable() ? button('Edit Location', 'location-form', location.id) : '');
    }).join('');
    return sectionHeading('Supplier Locations', 'View offices and branches and the contacts who cover them.',
      editable() ? button('Add Location', 'location-form', '', 'primary') : '') +
      `<div class="stock-card-stack">${entries}</div>`;
  }
  function contactRows() {
    const query = contactSearch.trim().toLocaleLowerCase('en-GB');
    return supplier.contacts.filter(contact => (contact.name + ' ' + contact.role + ' ' + contact.emails.join(' '))
      .toLocaleLowerCase('en-GB').includes(query) &&
      (!contactFilter || contact.companyWide || contactFilter !== 'company' && contact.locationIds.includes(Number(contactFilter))))
      .map(contact => `<tr><td>${nameButton(contact.name, 'contact-details', contact.id)}${contact.archived ? badge('archived') : ''}</td>
      <td>${safe(contact.role || '—')}</td><td>${safe(contactScope(contact))}</td><td>${safe(contact.phones[0] || '—')}</td>
      <td>${safe(contact.emails[0] || '—')}</td><td>${button('View Details', 'contact-details', contact.id)}</td></tr>`).join('');
  }
  function renderContacts() {
    const locations = supplier.locations.map(location =>
      [location.id, location.name + (location.archived ? ' (Archived)' : '') + ' + Company-wide']);
    return sectionHeading('Supplier Contacts', 'Find people by name, email or the locations they cover.',
      editable() ? button('Add Contact', 'contact-form', '', 'primary') : '') +
      toolSearch('Search Contacts', 'supplier-contact-search', contactSearch, select('Filter Contacts By Location',
        'contact-filter', [['', 'All Contacts'], ['company', 'Company-wide'], ...locations], contactFilter), 'Search by name, role or email') +
      `<div class="supplier-results">${table(['Name', 'Role', 'Location', 'Telephone', 'Email', 'Actions'],
        contactRows(), 'No Contacts Match These Filters', 'supplier-contact-rows')}</div>`;
  }
  function formatDate(value) {
    return new Intl.DateTimeFormat('en-GB', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}).format(new Date(value));
  }
  const time = value => `<time datetime="${safe(value)}">${formatDate(value)}</time>`;
  function noteCards(notes, contactDetail = false) {
    return notes.map(note => {
      const contact = findContact(note.contactId);
      const meta = `<p class="sub">Added by ${safe(note.createdBy)} · <time datetime="${safe(note.createdAt)}">${formatDate(note.createdAt)}</time>
        ${note.updatedAt ? `<br>Edited by ${safe(note.updatedBy)} · <time datetime="${safe(note.updatedAt)}">${formatDate(note.updatedAt)}</time>` : ''}</p>`;
      const actions = (!contactDetail && contact ? button('View Contact', 'contact-details', contact.id) : '') +
        (editable() ? button('Edit', 'note-form', note.id) + button('Delete', 'note.delete', note.id) : '');
      return `<div class="card card-padded"><div class="row-between supplier-row"><div><h3>${safe(contact?.name || 'Supplier Note')}</h3>${meta}</div>
        <div class="record-page-actions">${actions}</div></div><p class="supplier-note-text">${safe(note.text)}</p></div>`;
    }).join('');
  }
  function renderNotes() {
    const notes = supplier.notes.filter(note => noteFilter === 'all' || (noteFilter === 'supplier') === (note.contactId === null));
    return `<div class="device-toolbar supplier-results">${select('Filter Notes By Owner', 'note-filter',
        [['all', 'All Notes'], ['supplier', 'Supplier Notes'], ['contacts', 'Contact Notes']], noteFilter)}</div>
      <div class="stock-card-stack">${noteCards(notes) || card('No Notes Match Your Filter', '')}</div>`;
  }
  function issueCategoryName(item) {
    return item.name + (item.archived ? ' (Retired)' : '');
  }
  function issueCategoryLabel(id, catalogue) {
    const item = catalogue.find(category => category.id === id);
    return item ? safe(issueCategoryName(item)) : '—';
  }
  function issueStatusBadge(status) {
    return `<span class="device-status ${issueTones[status]}">${safe(status)}</span>`;
  }
  function issueButton(label, issue, asTitle = false) {
    return `<button type="button" class="${asTitle ? 'device-name' : 'btn btn-outline'}" data-supplier-action="issue-details"
      data-id="${issue.id}" data-company="${issue.supplierId}">${safe(label)}</button>`;
  }
  function issueRows(source, all) {
    return source.issues.filter(issue => (!statusFilter || issue.status === statusFilter) &&
      (!issueCategoryFilter || issue.categoryId === Number(issueCategoryFilter))).map(issue =>
      `<tr><td>${issueButton(issue.title, issue, true)}</td>${all ? `<td>${safe(issue.supplierName)}</td>` : ''}
      <td>${time(issue.createdAt)}</td><td>${issueCategoryLabel(issue.categoryId, source.issueCategories)}</td>
      <td>${issue.contacts.map(contact => safe(contact.name) + (contact.archived ? ' (Archived)' : '')).join(', ') || '—'}</td>
      <td>${issueStatusBadge(issue.status)}</td><td class="supplier-table-actions">${issueButton('View Details', issue)}</td></tr>`).join('');
  }
  function issuesList(source, all = false) {
    const columns = ['Issue Title', ...(all ? ['Supplier'] : []), 'Creation Date', 'Category', 'Associated Contacts', 'Status', 'Actions'];
    return `<div class="device-toolbar"><div class="supplier-filters">
      ${select('Filter Issues By Status', 'issue-status-filter', [['', 'All Statuses'], ...issueStatuses.map(status => [status, status])], statusFilter)}
      ${select('Filter Issues By Category', 'issue-category-filter', [['', 'All Categories'], ...source.issueCategories.map(item => [item.id, issueCategoryName(item)])], issueCategoryFilter)}
      </div></div>${table(columns, issueRows(source, all), 'No Issues Match These Filters', 'supplier-issue-rows')}`;
  }
  function renderNotesIssues() {
    return sectionHeading('Notes &amp; Issues', 'Keep company and contact notes and track Supplier Issues.',
      editable() ? button('Add Supplier Note', 'note-form') + button('Add Issue', 'issue-add', '', 'primary') : '') +
      `<nav class="tabs" aria-label="Notes and Issues Views">${['notes', 'issues'].map(view =>
        `<button type="button" class="tab section-tab-control${notesView === view ? ' active' : ''}"
        ${notesView === view ? 'aria-current="page"' : ''} id="supplier-view-${view}" data-id="${view}" data-supplier-action="notes-view">${view === 'notes' ? 'Notes' : 'Issues'}</button>`).join('')}</nav>
      ${notesView === 'notes' ? renderNotes() : `${editable() ? `<div class="record-details-actions">${button('Manage Issue Categories', 'issue-categories')}</div>` : ''}
        ${issuesList(supplier)}`}`;
  }
  function renderAllIssues() {
    return header('Supplier Issues', 'Track issues across all retained Suppliers.',
      button('Back To Purchasing Dashboard', 'dashboard') + (editable() ? button('Manage Issue Categories', 'issue-categories') : '')) +
      `<section class="stock-panel" aria-label="Supplier Issues">${issuesList(purchasing, true)}</section>`;
  }
  function dashboardIcon(symbol, tone = '') {
    return `<span class="iconwrap ${tone}">${icon(symbol)}</span>`;
  }
  function dashboardMetric(label, value, description, symbol, action, id = '', tone = '') {
    return `<button type="button" class="db-metric" data-supplier-action="${action}" data-id="${safe(id)}">
      <span class="db-metric-head">${label}${dashboardIcon(symbol, tone)}</span><strong>${value}</strong><small>${description}</small></button>`;
  }
  function dashboardCard(title, subtitle, symbol, content, tone = '') {
    return `<section class="card db-card"><div class="card-head">${dashboardIcon(symbol, tone)}
      <div><h3>${title}</h3><p class="sub">${subtitle}</p></div></div><div class="divider"></div>${content}</section>`;
  }
  function renderPurchasing() {
    const {totalSuppliers, availableSuppliers, statusCounts, recentIssues, issueCategories} = purchasing;
    const totalIssues = Object.values(statusCounts).reduce((total, count) => total + count, 0);
    const metrics = dashboardMetric('Total Suppliers', totalSuppliers, 'All retained Supplier records', 'users', 'directory') +
      dashboardMetric('Available Suppliers', availableSuppliers, 'Neither archived nor disabled', 'shield', 'directory', '', 'green') +
      dashboardMetric('Open Supplier Issues', statusCounts.Open, 'Issues requiring attention', 'alert', 'all-issues', 'Open', 'orange') +
      dashboardMetric('Issues In Progress', statusCounts['In Progress'], 'Issues currently being handled', 'history', 'all-issues', 'In Progress');
    const recentCell = (label, value) =>
      `<td role="cell"><span class="purchasing-cell-label" aria-hidden="true">${label}</span><span>${value}</span></td>`;
    const rows = recentIssues.map(issue => `<tr role="row"><td role="cell">${issueButton(issue.title, issue, true)}</td>
      ${recentCell('Supplier', safe(issue.supplierName))}
      ${recentCell('Category', issueCategoryLabel(issue.categoryId, issueCategories))}
      ${recentCell('Status', issueStatusBadge(issue.status))}
      ${recentCell('Last Updated', time(issue.updatedAt))}</tr>`).join('');
    const recent = dashboardCard('Recent Supplier Issues', 'Open and In Progress, most recently updated first.', 'alert',
      `<div class="purchasing-recent">${table(['Issue', 'Supplier', 'Category', 'Status', 'Last Updated'], rows, 'No Active Supplier Issues')}</div>
       <div class="db-actionrow">${button('View All Supplier Issues', 'all-issues')}</div>`, 'orange');
    const breakdown = issueStatuses.map((status, index) => {
      const count = statusCounts[status];
      const tone = ['', 'blue', 'green', 'gray'][index];
      const percent = totalIssues ? Math.round(100 * count / totalIssues) : 0;
      return `<div data-issue-status="${status}"><div class="db-progress-title"><span><span class="db-dot ${tone}" aria-hidden="true"></span>${status}</span><strong>${count}</strong></div>
        <div class="db-bar" aria-hidden="true"><span class="db-dot ${tone}" style="width:${percent}%"></span></div></div>`;
    }).join('');
    return header('Purchasing Dashboard', 'An overview of your Suppliers and current Supplier Issues.') +
      `<div class="purchasing-dashboard"><section class="db-summary" aria-label="Purchasing Summary">${metrics}</section>
      <div class="db-two"><div class="db-stack">${recent}</div><div class="db-stack">
        ${dashboardCard('Supplier Issue Status', `Current status of ${totalIssues} tracked ${totalIssues === 1 ? 'Issue' : 'Issues'}.`, 'history', breakdown)}
        ${dashboardCard('Quick Access', 'Find a supplier in the directory.', 'box',
          `<div class="db-actionrow">${button('View Suppliers', 'directory')}</div>`, 'orange')}
      </div></div></div>`;
  }

  function equipmentRows() {
    return supplier.equipment.records.filter(record => !equipmentType || equipmentType === record.type).map(record => {
      const date = record.date ? record.date.split('-').reverse().join('/') : '—';
      const quantity = record.quantity === null ? '—' : record.quantity.toLocaleString('en-GB');
      const tone = record.status === 'Retired' ? ' retired' : record.status === 'Maintenance' ? ' maintenance' : '';
      return `<tr><td><strong>${safe(record.name)}</strong></td><td>${safe(record.sourceLabel)}</td>
        <td>${safe(displayEquipmentType(record.type))}</td><td>${safe(record.identifier)}</td><td>${quantity}</td>
        <td>${safe(date)}</td><td><span class="device-status${tone}">${safe(record.status)}</span></td>
        <td>${button(record.source === 'device' ? 'View Device' : 'View Receipt', 'view-' + record.source, record.id)}</td></tr>`;
    }).join('');
  }
  function renderEquipment() {
    const records = supplier.equipment.records;
    const types = [...new Set(records.map(record => record.type))].sort((a,b) => a.localeCompare(b, 'en-GB'));
    const count = records.length.toLocaleString('en-GB');
    const controls = select('Equipment Type', 'equipment-type', [['', 'All Equipment Types'], ...types.map(type => [type, displayEquipmentType(type)])], equipmentType);
    return sectionHeading('Supplied Equipment', count + ' Visible ' + (records.length === 1 ? 'Record' : 'Records'), controls) +
      '<div class="supplier-equipment-table">' +
      table(['Equipment Name', 'Source', 'Type', 'Identifier', 'Original Quantity', 'Receipt Date', 'Status', 'Actions'],
        equipmentRows(), records.length ? 'No Equipment Matches This Type' : 'No Supplied Equipment Recorded',
        'supplier-equipment-rows') + '</div>';
  }

  function renderDetails() {
    const visibleTab = tab === 'equipment' && !supplier.equipment ? 'overview' : tab;
    const content = {overview: renderOverview, locations: renderLocations, contacts: renderContacts,
      notes: renderNotesIssues, equipment: renderEquipment}[visibleTab]();
    const {buttons, explanation} = lifecycleActions('supplier', supplier, supplier.status);
    const edit = editable() ? button('Edit Supplier Details', 'supplier-form', supplier.id) : '';
    return header(supplier.name, 'Supplier Details', button('Back To Suppliers', 'directory') + edit + buttons, explanation) +
      `<div class="row-between supplier-row">${badge(supplier.status)}</div>
      <nav class="tabs" role="tablist" aria-label="Supplier Details Tabs">${supplierTabs().map(([key, label, symbol]) =>
        `<button type="button" class="tab section-tab-control${visibleTab === key ? ' active' : ''}" role="tab" id="supplier-tab-${key}"
        aria-selected="${visibleTab === key}" aria-controls="supplier-panel" tabindex="${visibleTab === key ? '0' : '-1'}"
        data-supplier-action="tab" data-id="${key}">${icon(symbol)}${label}</button>`).join('')}</nav>
      <section class="stock-panel" id="supplier-panel" role="tabpanel" aria-labelledby="supplier-tab-${visibleTab}">${content}</section>`;
  }
  function render() {
    let content;
    if (loading || error) content = header(tab === 'dashboard' ? 'Purchasing Dashboard' : tab === 'all-issues' ? 'Supplier Issues' : 'Suppliers', 'Supplier Directory', supplierId ? button('Back To Suppliers', 'directory') : '') +
      `<p role="status">${safe(error || 'Loading Suppliers…')}</p>${error ? button('Try Again', 'retry') : ''}`;
    else if (supplier) content = renderDetails();
    else if (purchasing) content = tab === 'dashboard' ? renderPurchasing() : renderAllIssues();
    else if (directory) content = renderDirectory();
    else content = '';
    return `<div class="users-live stock-live supplier-live">${content}</div>`;
  }

  async function request(path, payload) {
    const fallback=payload?'Suppliers could not be saved.':'Suppliers could not be loaded.';
    const unknown=payload?'Supplier changes could not be confirmed. Reload and check the saved record before trying again.':'';
    const response=await fetchApplicationResponse(path,payload?{
      method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':config.csrf},
      body:JSON.stringify(payload),cache:'no-store'
    }:{cache:'no-store'},fallback,unknown);
    if(response.status===403)throw Error('Suppliers access is unavailable. Check Optional Features and your permissions.');
    return readApplicationJson(response,fallback,unknown);
  }
  function readRoute(section) {
    if (section === 'purchasing') return [null, location.hash === '#purchasing/issues' ? 'all-issues' : 'dashboard'];
    const route = /^#suppliers(?:\/([1-9]\d*)(?:\/(overview|locations|contacts|notes|notes\/issues|equipment))?)?$/.exec(location.hash);
    const view = route?.[2] === 'notes/issues' ? 'issues' : route?.[2] || 'overview';
    return [route?.[1] ? Number(route[1]) : null, view];
  }
  function writeRoute(identity, view) {
    const hash = view === 'dashboard' ? '#purchasing' : view === 'all-issues' ? '#purchasing/issues'
      : '#suppliers' + (identity ? '/' + identity + '/' + (view === 'issues' ? 'notes/issues' : view) : '');
    if (location.hash !== hash) history.pushState(null, '', hash);
  }
  async function show(identity, view = 'overview', navigate = true, focus = '', reload = false, restore = null) {
    if (navigate) writeRoute(identity, view);
    if (identity !== supplierId) {
      if (identity) statusFilter = issueCategoryFilter = '';
      contactSearch = contactFilter = '';
      noteFilter = 'all';
      equipmentType = '';
    }
    supplierId = identity;
    tab = view === 'issues' ? 'notes' : view;
    notesView = view === 'issues' ? 'issues' : 'notes';
    if (!reload && supplier && supplier.id === identity && !error) {
      config.redraw();
      if (focus) document.getElementById(focus)?.focus({preventScroll: true});
      return;
    }
    const returnFocus=restore||(focus?captureRecoveryFocus():null);
    const generation = ++requestId;
    supplier = directory = purchasing = null;
    loading = true;
    error = '';
    config.redraw();
    try {
      const path = identity ? '/' + identity : {dashboard: '/dashboard', 'all-issues': '/issues'}[view] || '';
      const data = await request(api + path);
      if (generation !== requestId) {returnFocus?.(null);return;}
      if (identity) {
        supplier = data;
        if (tab === 'equipment' && !data.equipment) {
          tab = 'overview';
          history.replaceState(null, '', '#suppliers/' + identity + '/overview');
        }
      }
      else if (path) purchasing = data;
      else {
        directory = data;
        if (categoryFilter && !data.categories.some(item => item.id === Number(categoryFilter) && !item.archived)) categoryFilter = '';
      }
      if (data.issueCategories && !data.issueCategories.some(item => item.id === Number(issueCategoryFilter)))
        issueCategoryFilter = '';
    } catch (failure) {
      if (generation !== requestId) {returnFocus?.(null);return;}
      error = failure.message;
    }
    if (generation !== requestId) {returnFocus?.(null);return;}
    loading = false;
    config.redraw();
    if (restore) returnFocus(document.querySelector(error?'[data-supplier-action="retry"]':'#supplier-page-heading'));
    else if (focus) returnFocus(document.getElementById(focus));
    return !error;
  }

  function mountEquipmentChooser(input, section, initial = {}, {allowCreate = true} = {}) {
    const field = input.parentElement;
    field.classList.add('equipment-supplier-field');
    input.value = initial.name || '';
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    const selection = document.createElement('input');
    selection.type = 'hidden';
    selection.id = input.id + '-association';
    selection.dataset.equipmentSupplierId = '';
    selection.value = initial.id ?? '';
    const listbox = document.createElement('ul');
    listbox.id = input.id + '-choices';
    listbox.setAttribute('role', 'listbox');
    listbox.setAttribute('aria-label', 'Available Suppliers');
    listbox.hidden = true;
    input.setAttribute('aria-controls', listbox.id);
    const status = document.createElement('small');
    status.id = input.id + '-status';
    status.setAttribute('role', 'status');
    input.setAttribute('aria-describedby', status.id);
    field.append(selection, listbox, status);

    let choices = [], activeOption = -1, requestNumber = 0;
    let choicesError = '', addError = '';
    function showLookupError() {
      const message = addError || choicesError;
      status.toggleAttribute('data-validation-message', Boolean(message));
      if (message) status.textContent = message;
      return Boolean(message);
    }
    const value = () => ({name: input.value, id: selection.value ? Number(selection.value) : null});
    function describe() {
      if (showLookupError()) return;
      status.textContent = selection.value ? 'Linked To Supplier' : input.value.trim()
        ? 'Recorded as text unless you select a Supplier.' : '';
    }
    function close() {
      requestNumber++;
      listbox.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      activeOption = -1;
    }
    function choose(item) {
      input.value = item.name;
      selection.value = item.id;
      input.focus();
      close();
      describe();
    }
    function show() {
      const query = input.value.trim().toLocaleLowerCase('en-GB');
      const matches = choices.filter(item => item.name.toLocaleLowerCase('en-GB').includes(query));
      listbox.replaceChildren(...matches.map((item, index) => {
        const option = document.createElement('li');
        option.id = listbox.id + '-' + index;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', 'false');
        option.textContent = item.name;
        option.addEventListener('pointerdown', event => event.preventDefault());
        option.addEventListener('click', () => choose(item));
        return option;
      }));
      activeOption = -1;
      input.removeAttribute('aria-activedescendant');
      listbox.hidden = !matches.length;
      if (!listbox.hidden) positionSupplierChoices();
      input.setAttribute('aria-expanded', String(!listbox.hidden));
    }
    async function loadChoices() {
      const generation = ++requestNumber;
      if (!showLookupError()) status.textContent = 'Loading Suppliers…';
      try {
        const result = await request(api + '/choices/' + section);
        if (generation !== requestNumber || !input.isConnected) return;
        if (!Array.isArray(result.suppliers)) throw Error('Suppliers could not be loaded. Please try again.');
        choices = result.suppliers;
        choicesError = '';
        describe();
        if (!addError && !choices.length && !selection.value && !input.value.trim()) status.textContent = 'No Suppliers available.';
        show();
      } catch (error) {
        if (generation === requestNumber && input.isConnected) {
          choices = [];
          show();
          choicesError = error.message + ' Leave this field and return to retry.';
          showLookupError();
        }
      }
    }
    input.addEventListener('focus', () => void loadChoices());
    input.addEventListener('blur', close);
    input.addEventListener('input', () => {
      selection.value = '';
      describe();
      show();
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !listbox.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === 'Enter' && activeOption >= 0) {
        event.preventDefault();
        listbox.children[activeOption].click();
      } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
        if (listbox.hidden) show();
        if (!listbox.children.length) return;
        event.preventDefault();
        const last = listbox.children.length - 1;
        const step = event.key === 'ArrowDown' ? 1 : -1;
        activeOption = activeOption < 0 ? (step > 0 ? 0 : last) : Math.max(0, Math.min(last, activeOption + step));
        [...listbox.children].forEach((option, index) => option.setAttribute('aria-selected', String(index === activeOption)));
        const option = listbox.children[activeOption];
        input.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({block: 'nearest'});
      }
    });

    if (allowCreate && editable()) {
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'btn btn-outline';
      add.textContent = '+ Add Supplier';
      listbox.before(add);
      add.addEventListener('click', async () => {
        add.disabled = true;
        const ownsOpening=config.captureModalOpening();
        try {
          const data = await request(api);
          if (ownsOpening() && add.isConnected) {
            addError = '';
            describe();
            if (editable()) supplierForm({catalogue: data.categories, trigger: add, onCreated: choose});
          }
        } catch (error) {
          if (ownsOpening() && add.isConnected) {
            addError = 'Supplier information could not be loaded. Select Add Supplier to try again.';
            showLookupError();
          }
        } finally {
          add.disabled = false;
        }
      });
    }
    describe();
    if (document.activeElement === input) void loadChoices();
    return {value};
  }

  function openEquipmentAssignment(section, records, {action = 'Assign Supplier', refresh, trigger} = {}) {
    if (!config.canAssignEquipmentSupplier(section) || !records.length) return;
    const remove = action === 'Remove Supplier Association';
    const replacing = records.some(record => record.linked);
    const singular = section === 'devices' ? 'Device' : 'receipt';
    const count = records.length + ' selected ' + singular + (records.length === 1 ? '' : 's');
    const warning = remove ? 'This removes the current association and retains the original receipt.'
      : replacing ? 'Existing Supplier associations on the selected records will be replaced.' : '';
    let chooser;
    // Keep the same operation reference for a retry of the same confirmed choice.
    let previousId, operationId;
    dialog(action, count, `${warning ? `<p role="status">${warning}</p>` : ''}
      ${remove ? '' : field('Supplier', 'equipment-choice', '', {attrs: 'required maxlength="200"'})}`, {
      submit: remove ? 'Confirm Removal' : 'Confirm Assignment', destructive: remove,
      equipmentSection: section, trigger, path: api + '/assign/' + section,
      build() {
        const selectedId = remove ? null : chooser.value().id;
        if (!remove && !selectedId) throw Error('Select an available Supplier from the choices.');
        if (!operationId || previousId !== selectedId) operationId = crypto.randomUUID();
        previousId = selectedId;
        return {operationId, supplierId: selectedId, confirmed: true,
          records: records.map(({id, revision}) => ({id, revision}))};
      },
      success: refresh
    });
    if (!remove) {
      chooser = mountEquipmentChooser(document.getElementById('supplier-equipment-choice'),
        section === 'devices' ? 'devices' : 'it-assets', {}, {allowCreate: false});
      config.rememberModalForm();
    }
  }

  function dialog(title, description, content, {submit = '', build, destructive = false, restore, success, trigger, path = api, equipmentSection = ""} = {}) {
    returnDialog = restore;
    submitDialog = build && {build, success, path, equipmentSection};
    (trigger ? config.openEquipmentSupplierModal : config.openModal)(`<div class="equipment-dialog users-live stock-live supplier-live" data-supplier-dialog>
      <header class="assignment-modal-head"><div><h2>${safe(title)}</h2>${description ? `<p class="sub">${safe(description)}</p>` : ''}</div>
      <button type="button" class="btn btn-outline" data-action="close-modal" aria-label="Close Dialog">×</button></header>
      <div class="assignment-modal-body">${build ? `<form class="aligned-record-form" data-supplier-form${equipmentSection ? ` data-equipment-supplier-assignment="${equipmentSection}"` : ''}>
        ${content}<p class="formhint supplier-feedback" data-supplier-feedback role="alert"></p>
        <div class="stock-form-actions"><button class="btn btn-outline" type="button" data-action="close-modal">Cancel</button>
        <button class="btn ${destructive ? 'bg-rose-700 hover:bg-rose-800 text-white' : equipmentSection ? 'btn-primary' : 'primary'}" type="submit">${safe(submit)}</button></div></form>`
        : `${content}<div class="stock-form-actions"><button class="btn btn-outline" type="button" data-action="close-modal">Close</button></div>`}</div></div>`, trigger);
    if (build && !destructive) document.querySelector('[data-supplier-form] input:not([type="checkbox"]),[data-supplier-form] textarea')?.focus();
  }

  function showSupplierFormFeedback(form,message,field=null,fromServer=false){
    if(!form.isConnected)return;
    form.clearLocalFieldFeedback?.();
    form.clearSupplierFeedback?.();
    const feedback=form.querySelector('[data-supplier-feedback]');
    const formWide=/record changed|refresh|reopen|permission|access is unavailable|reserved for editing/i.test(message);
    const fieldRules=[
      [/professional link|web address for each professional/,'[name="profiles"]'],
      [/website address/,'[name="website"],[name="profiles"]'],
      [/supplier from the choices|choose an available supplier|invalid device supplier/,'[name="equipment-choice"]'],
      [/supplier name|supplier with this name|location name|category name|category with this name/,'[name="name"]'],
      [/contact name|supplier contact with this name/,'[name="name"],[name$="-name"]'],
      [/contact role/,'[name="role"],[name$="-role"]'],
      [/email address/,'[name="emails"],[name$="-emails"]'],
      [/telephone number/,'[name="phones"],[name$="-phones"]'],
      [/contact scope|company-wide contact|location assignments|locations cannot be newly assigned/,'[name="companyWide"],[name="locationIds"],[name$="-scope"]'],
      [/street address/,'[name="address"]'],[/town or city/,'[name="city"]'],
      [/postcode/,'[name="postcode"]'],[/country/,'[name="country"]'],
      [/save or cancel the new issue category/,'[name="new-issue-category"]'],
      [/issue category|issue categories/,'[name="issue-category"],[name="name"]'],
      [/supplier categories|supplier record selections/,'[name="categoryIds"]'],
      [/issue title/,'[name="issue-title"]'],[/description/,'[name="description"],[name="issue-description"]'],
      [/issue status/,'[name="issue-status"]'],[/contacts cannot be newly linked/,'[name="issue-contacts"]'],
      [/issue update/,'[name="issue-new-update"],[name="issue-correction"]'],[/note/,'[name="note"]']
    ];
    const selector=formWide?null:fieldRules.find(([pattern])=>pattern.test(message.toLowerCase()))?.[1];
    const contactEntries=form.querySelector('#supplier-contact-entries');
    const searchRoot=contactEntries&&/contact name|supplier contact with this name/i.test(message) ? contactEntries : form;
    let controls=field?[field]:selector?[...searchRoot.querySelectorAll(selector)]:[];
    if(!field&&controls.length>1&&/email address|telephone number/i.test(message)){
      const entered=controls.filter(control=>control.value.trim());
      if(entered.length)controls=entered;
    }
    const visible=controls.filter(control=>!control.disabled)
      .map(control=>control.classList.contains('caffoot-search-native')?control.nextElementSibling?.querySelector('.caffoot-search-trigger'):control)
      .filter(control=>control?.getClientRects().length);
    const target=visible[0];
    const attributes=visible.map(control=>({control,release:null}));
    if(target){
      const group=visible.length>1?(target.closest('.supplier-check-list,#supplier-contact-entries')||target.closest('.supplier-form-section')):null;
      const anchor=group || target.closest('.record-form-field,label') || target;
      if(group?.id==='supplier-contact-entries')group.before(feedback);
      else if(!group&&anchor.matches('.record-form-field'))anchor.append(feedback);else anchor.after(feedback);
      feedback.id='supplier-field-error';
      for(const entry of attributes){
        entry.release=associateValidationError(entry.control,feedback);
      }
    }else{
      form.querySelector('.stock-form-actions').before(feedback);
      feedback.tabIndex=-1;
    }
    feedback.setAttribute('data-validation-message','');
    feedback.textContent=message;
    (target||feedback).focus();
    const clear=()=>{
      form.removeEventListener('input',correct);
      form.removeEventListener('change',correct);
      for(const entry of attributes){
        // Restore each field's original help and invalid state.
        entry.release?.();
        entry.release=null;
      }
      feedback.textContent='';
      feedback.removeAttribute('id');
      form.querySelector('.stock-form-actions').before(feedback);
    };
    const correct=event=>{
      if(!fromServer&&(controls.includes(event.target)||visible.includes(event.target))&&event.target.validity?.valid!==false)clear();
    };
    form.clearSupplierFeedback=clear;
    form.addEventListener('input',correct);
    form.addEventListener('change',correct);
  }

  let submitDialog;
  const required = 'required maxlength="160"';
  const lines = value => String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const valueOf = (data, key) => String(data.get(key) || '').trim();
  const selectedIds = (data, key) => data.getAll(key).map(Number);
  function addressFields(location = {}, adding = false) {
    return field('Address', 'address', location.address, {attrs: 'maxlength="400" placeholder="Street And Building"', wide: true}) +
      '<div class="staff-span-two aligned-field-row supplier-address-locality">' +
      field('Town / City', 'city', location.city, {attrs: 'maxlength="160"'}) +
      field('Postcode', 'postcode', location.postcode, {attrs: 'maxlength="40"'}) +
      field('Country', 'country', location.country ?? (adding ? 'United Kingdom' : ''), {attrs: 'maxlength="160"'}) + '</div>';
  }
  function readAddress(data) {
    return Object.fromEntries(['address', 'city', 'postcode', 'country'].map(key => [key, valueOf(data, key)]));
  }
  function checkList(name, values, selected) {
    return `<div class="supplier-check-list">${values.map(item =>
      `<label class="stock-check"><input type="checkbox" name="${name}" value="${item.id}" ${selected.includes(item.id) ? 'checked' : ''}>
      ${safe(item.name)}${item.archived ? ' (Archived)' : ''}</label>`).join('')}</div>`;
  }
  function formSection(title, description, content, actions = '') {
    return `<fieldset class="supplier-form-section"><legend>${title}</legend>
      ${description || actions ? `<div class="row-between supplier-row"><p class="sub">${description}</p>${actions}</div>` : ''}${content}</fieldset>`;
  }
  function contactEntry(index) {
    const prefix = 'entry-' + (++draftId);
    return `<div class="card card-padded" data-supplier-contact-entry data-prefix="${prefix}">
      <div class="row-between supplier-row"><h3>Contact ${index}</h3>${button('Remove', 'remove-entry')}</div>
      <div class="staff-fields">${field('Contact Name', prefix + '-name', '', {attrs:'maxlength="160" placeholder="Contact Name"'})}
        ${field('Role / Job Title (Optional)', prefix + '-role', '', {attrs:'maxlength="160" placeholder="Account Manager"'})}
        ${field('Telephone Numbers (Optional)', prefix + '-phones', '', {type:'textarea', attrs:'placeholder="One Per Line"'})}
        ${field('Email Addresses (Optional)', prefix + '-emails', '', {type:'textarea', attrs:'placeholder="One Per Line"'})}
        <div class="staff-span-two">${select('Contact Scope', prefix + '-scope', [['main', 'Main Office'], ['company', 'Company-wide']], 'main')}</div></div></div>`;
  }
  function supplierForm({catalogue, trigger, onCreated} = {}) {
    const existing = trigger ? null : supplier;
    catalogue ??= existing?.categories || directory.categories;
    const selected = existing?.categoryIds || [];
    const categories = checkList('categoryIds', catalogue.filter(item => !item.archived || selected.includes(item.id)), selected);
    const company = `<div class="staff-fields">
      ${field('Supplier Name *', 'name', existing?.name, {attrs: required + ' placeholder="Example Supplier Ltd" autocomplete="off"'})}
      ${field('Website (Optional)', 'website', existing?.website, {type: 'url', attrs: 'maxlength="2048" placeholder="https://www.example.com"'})}
      ${field('Description (Optional)', 'description', existing?.description, {type: 'textarea', attrs: 'maxlength="4000" placeholder="What does this supplier provide?"', wide: true})}</div>`;
    const location = existing?.locations.find(item => item.main);
    const content = company +
      formSection('Main Office Address (Optional)', existing ? 'Changes here also update the Main Office Location.' : 'The first location is named Main Office by default.',
        `<div class="staff-fields">${addressFields(location, !existing)}</div>`) +
      formSection('Supplier Categories (Optional)', 'Select any categories that apply to this company.', categories) +
      (existing ? '' : formSection('Contacts (Optional)', '',
        '<div id="supplier-contact-entries" class="stock-card-stack"></div>', button('Add Contact', 'add-entry')));
    dialog(existing ? 'Edit Supplier Details' : 'Add Supplier', existing ? existing.name : '', content, {
      submit: existing ? 'Save Supplier' : 'Add Supplier', trigger,
      build(form) {
        const data = new FormData(form);
        const payload = {name: valueOf(data, 'name'), website: valueOf(data, 'website'),
          description: valueOf(data, 'description'), address: readAddress(data), categoryIds: selectedIds(data, 'categoryIds')};
        if (!existing) payload.contacts = [...form.querySelectorAll('[data-supplier-contact-entry]')].map(entry => {
          const prefix = entry.dataset.prefix;
          return {name: valueOf(data, prefix + '-name'), role: valueOf(data, prefix + '-role'),
            phones: lines(data.get(prefix + '-phones')), emails: lines(data.get(prefix + '-emails')),
            companyWide: data.get(prefix + '-scope') === 'company'};
        });
        return command('supplier.save', payload, existing);
      },
      success: onCreated ?? (data => updateSupplier(data, !existing))
    });
  }
  function locationForm(location) {
    dialog(location ? 'Edit Location' : 'Add Location', supplier.name, `<div class="staff-fields">
      ${field('Location Name *', 'name', location?.name, {attrs: required + ' placeholder="Manchester Branch"', wide: true})}
      ${addressFields(location, !location)}</div>`, {
      submit: location ? 'Save Location' : 'Add Location',
      build(form) {
        const data = new FormData(form);
        return command('location.save', {name: valueOf(data, 'name'), address: readAddress(data)}, supplier, location);
      },
      success: updateSupplier
    });
  }
  function contactForm(contact, restore) {
    const selected = contact?.locationIds || [];
    const choices = supplier.locations.filter(item => !item.archived || selected.includes(item.id));
    const wide = contact?.companyWide || !choices.length;
    const content = `<div class="staff-fields">
      ${field('Contact Name *', 'name', contact?.name, {attrs: required})}
      ${field('Job Title / Role', 'role', contact?.role, {attrs: 'maxlength="160" placeholder="Account Manager"'})}
      ${field('Telephone Numbers', 'phones', contact?.phones.join('\n'), {type:'textarea', attrs:'placeholder="One Telephone Number Per Line"'})}
      ${field('Email Addresses', 'emails', contact?.emails.join('\n'), {type:'textarea', attrs:'placeholder="One Email Address Per Line"'})}
      ${field('Professional / Social Links', 'profiles', contact?.profiles.map(item => item.label + ' | ' + item.url).join('\n'),
        {type:'textarea', attrs:'placeholder="LinkedIn | https://www.linkedin.com"', wide:true})}</div>` +
      formSection('Contact Scope', 'Company-wide Contacts appear at every Location. Otherwise choose one or more Locations.',
        `<label class="stock-check"><input type="checkbox" id="supplier-company-wide" name="companyWide" ${wide ? 'checked' : ''}> Company-Wide Contact</label>
         <div id="supplier-contact-locations" ${wide ? 'hidden' : ''}>${checkList('locationIds', choices, selected)}</div>`);
    dialog(contact ? 'Edit Contact' : 'Add Contact', supplier.name, content, {
      submit: contact ? 'Save Contact' : 'Add Contact', restore,
      build(form) {
        const data = new FormData(form);
        const companyWide = data.has('companyWide');
        const profiles = lines(data.get('profiles')).map(profile => {
          const separator = profile.indexOf('|');
          if (separator < 1 || !profile.slice(separator + 1).trim())
            throw Error('Enter each professional link as Label | https://example.com.');
          return {label: profile.slice(0, separator).trim(), url: profile.slice(separator + 1).trim()};
        });
        return command('contact.save', {name: valueOf(data, 'name'), role: valueOf(data, 'role'),
          phones: lines(data.get('phones')), emails: lines(data.get('emails')), profiles,
          companyWide, locationIds: companyWide ? [] : selectedIds(data, 'locationIds')}, supplier, contact);
      },
      success: data => { updateSupplier(data); restore?.(); }
    });
  }
  function contactDetails(contact) {
    if (!contact) return;
    const related = supplier.issues.filter(issue => issue.contacts.some(item => item.id === contact.id));
    const linkedIssues = related.map(issue => `<div class="info-row"><span>${issueButton(issue.title, issue, true)}
      <span class="sub">${time(issue.createdAt)}</span></span>${issueStatusBadge(issue.status)}${issueButton('View Supplier Issue', issue)}</div>`).join('');
    const content = `<div data-supplier-contact-details="${contact.id}" class="stock-card-stack">
      <div class="row-between supplier-row"><p class="sub">${safe(contact.role)} ${contact.archived ? badge('archived') : ''}</p>
      <div class="record-page-actions">${editable() ? button('Edit Contact', 'contact-form', contact.id) : ''}</div></div>
      <div class="two-col">
        ${card('Contact Information', info('Telephone', list(contact.phones)) + info('Email', list(contact.emails)) +
          info('Locations', safe(contactScope(contact))) + info('Professional Links', contact.profiles.map(item => webLink(item.url, item.label)).join('<br>')))}
        ${card('Contact Notes', `<div class="stock-card-stack supplier-results">${noteCards(supplier.notes.filter(note => note.contactId === contact.id), true)
          || '<p class="sub">No Contact Notes Yet.</p>'}</div>`, editable() ? button('Add Note', 'new-contact-note', contact.id) : '')}</div>
      ${card('Associated Supplier Issues', linkedIssues || '<p class="sub">No Supplier Issues Are Linked To This Contact.</p>')}
      ${editable() ? `<div class="record-page-actions">${lifecycleButtons('contact', contact)}</div>` : ''}</div>`;
    dialog(contact.name, 'Contact Details', content);
  }
  function noteForm(note, contactId, restore) {
    const contact = findContact(contactId);
    dialog(`${note ? 'Edit' : 'Add'} ${contact ? 'Contact' : 'Supplier'} Note`, contact?.name || supplier.name,
      field('Note *', 'note', note?.text, {type:'textarea', attrs:'rows="5" required maxlength="12000" placeholder="Note or conversation"'}), {
        submit: note ? 'Save Changes' : 'Save Note', restore,
        build: form => command('note.save', {contactId, text: valueOf(new FormData(form), 'note')}, supplier, note),
        success: data => { updateSupplier(data); restore?.(); }
      });
  }
  const issueText = 'rows="4" maxlength="12000"';
  function issueCategoryOptions(company, current) {
    return [['', 'No Category'], ...company.issueCategories.filter(item => !item.archived || item.id === current)
      .map(item => [item.id, issueCategoryName(item)])];
  }
  function issueUpdates(issue) {
    return (issue.updates.map(update => `<article class="card card-padded"><div class="row-between supplier-row">
      <p class="sub">${time(update.createdAt)} · ${safe(update.createdBy)}
      ${update.updatedAt ? `<br>Corrected by ${safe(update.updatedBy)} · ${time(update.updatedAt)}` : ''}</p>
      ${editable() ? button('Edit', 'issue-update', update.id) : ''}</div>
      <p class="supplier-note-text">${safe(update.text)}</p></article>`).join('') || '<p class="sub">No Updates Yet.</p>');
  }
  let shownIssue;
  function issueDialog(company, issue = null, restore) {
    shownIssue = issue && {company, issue, restore};
    const contacts = company.contacts.filter(contact => !contact.archived || issue?.contactIds.includes(contact.id));
    const attribution = issue ? `<p class="sub">Created by ${safe(issue.createdBy)} · ${time(issue.createdAt)}<br>Last updated ${time(issue.updatedAt)}</p>` : '';
    if (!editable()) {
      const linked = company.contacts.filter(contact => issue.contactIds.includes(contact.id))
        .map(contact => safe(contact.name) + (contact.archived ? ' (Archived)' : '')).join(', ');
      dialog('Supplier Issue Details', company.name, attribution + `
        <div class="staff-fields">${info('Issue Title', safe(issue.title))}${info('Issue Status', issueStatusBadge(issue.status))}
        ${info('Issue Category', issueCategoryLabel(issue.categoryId, company.issueCategories))}
        ${info('Associated Contacts', linked || '—')}</div>
        ${card('Description', `<p class="supplier-note-text">${safe(issue.description)}</p>`)}
        ${card('Chronological Updates', `<div class="stock-card-stack">${issueUpdates(issue)}</div>`)}`, {restore});
      return;
    }
    const category = `<div class="record-form-field"><label for="supplier-issue-category">Issue Category</label>
      <select class="input" id="supplier-issue-category" name="issue-category">${options(issueCategoryOptions(company, issue?.categoryId), issue?.categoryId ?? '')}</select>
      <div>${button('Add Issue Category', 'issue-category-inline')}</div>
      <div data-inline-issue-category hidden>${field('Category Name', 'new-issue-category', '', {attrs:'maxlength="70"'})}
        <div class="record-details-actions">${button('Cancel', 'issue-category-inline-cancel')}
        ${button('Save Category', 'issue-category-inline-save', '', 'primary')}</div></div></div>`;
    const status = issue ? `<div class="record-form-field"><label for="supplier-issue-status">Issue Status</label>
      <select class="input" id="supplier-issue-status" name="issue-status">${options(issueStatuses.map(item => [item, item]), issue.status)}</select></div>` : '';
    dialog(issue ? 'Supplier Issue Details' : 'Add Supplier Issue', company.name, attribution +
      `<div class="staff-fields" data-issue-fields>${field('Issue Title *', 'issue-title', issue?.title, {attrs: required, wide: true})}
      ${status}${category}
      ${field('Description *', 'issue-description', issue?.description, {type: 'textarea', attrs: issueText + ' required', wide: true})}</div>` +
      formSection('Associated Contacts', 'Choose contacts who are dealing with this Issue.',
        contacts.length ? checkList('issue-contacts', contacts, issue?.contactIds || []) : '<p class="sub">No Contacts Available.</p>') +
      (issue ? formSection('Chronological Updates', '', `<div class="stock-card-stack">${issueUpdates(issue)}</div>
        ${field('New Dated Update (Optional)', 'issue-new-update', '', {type: 'textarea', attrs: issueText})}`) : ''), {
      submit: issue ? 'Save Issue Changes' : 'Add Issue', restore,
      build(form) {
        const data = new FormData(form);
        if (!form.querySelector('[data-inline-issue-category]').hidden)
          throw Error('Save or cancel the new Issue Category before saving the Issue.');
        const payload = {title: valueOf(data, 'issue-title'), description: valueOf(data, 'issue-description'),
          categoryId: Number(data.get('issue-category')) || null, contactIds: selectedIds(data, 'issue-contacts')};
        if (issue) Object.assign(payload, {status: data.get('issue-status'), newUpdate: valueOf(data, 'issue-new-update')});
        return command('issue.save', payload, company, issue);
      },
      async success(data) {
        await refreshAfterIssueSave(data);
        restore?.();
      }
    });
  }
  async function openIssue(company, id, restore, trigger) {
    const generation = requestId,ownsOpening=config.captureModalOpening();
    try {
      const issue = await request(`${api}/${company}/issues/${id}`);
      if (ownsOpening() && active && generation === requestId && trigger.isConnected && !pending) issueDialog(issue.supplier, issue, restore);
    } catch (failure) {
      if (ownsOpening() && active && generation === requestId) config.notify(failure.message, 'error');
    }
  }
  async function refreshAfterIssueSave(data) {
    if (supplier?.id === data.id) updateSupplier(data);
    else if (purchasing && await show(null, tab, false, '', true) === false) throw Error('Supplier details could not be refreshed.');
  }
  function correctIssueUpdate(identity) {
    if (!shownIssue) return;
    const {company, issue, restore} = shownIssue;
    const update = issue.updates.find(item => item.id === identity);
    if (!update) return;
    config.closeModal(false, () => {
      const backToIssue = () => issueDialog(company, issue, restore);
      dialog('Edit Issue Update', `Recorded by ${update.createdBy} · ${formatDate(update.createdAt)}`,
        field('Issue Update *', 'issue-correction', update.text, {type: 'textarea', attrs: issueText + ' required'}), {
        submit: 'Save Changes', restore: backToIssue,
        build: form => command('issue-update.correct', {issueId: issue.id, text: valueOf(new FormData(form), 'issue-correction')}, company, update),
        async success(data) {
          await refreshAfterIssueSave(data);
          issueDialog(data.issue.supplier, data.issue, restore);
        }
      });
    });
  }
  async function addInlineIssueCategory(form) {
    const entry = form.querySelector('#supplier-new-issue-category');
    const feedback = form.querySelector('[data-supplier-feedback]');
    pending = true;
    form.dataset.saving = 'true';
    let saved = false;
    try {
      const payload = command('issue-category.save', {name: entry.value});
      const result = await withPendingFormControls(form, async () => {
        const data = await request(api, payload);
        saved = true;
        return data;
      });
      const select = form.querySelector('#supplier-issue-category');
      select.innerHTML = options(issueCategoryOptions(result, shownIssue?.issue.categoryId), result.categoryId);
      select.dispatchEvent(new Event('device-dropdown-refresh'));
      applyIssueCategories(result);
      toggleInlineCategory(form, false);
      if(form.clearSupplierFeedback)form.clearSupplierFeedback();else feedback.textContent='';
      config.notify('Issue Category added.');
    } catch (failure) {
      if (saved) {
        entry.value = '';
        if(form.clearSupplierFeedback)form.clearSupplierFeedback();else feedback.textContent='';
        config.notify('Issue Category added. Reload the page to refresh the list before making another change.', 'error');
        return;
      }
      showSupplierFormFeedback(form,failure.message,failure.outcomeUnknown||/permission|unavailable|changed/i.test(failure.message)?null:entry,true);
    } finally {
      pending = false;
      delete form.dataset.saving;
    }
  }
  function toggleInlineCategory(form, visible) {
    form.clearSupplierFeedback?.();
    form.querySelector('[data-inline-issue-category]').hidden = !visible;
    const entry = form.querySelector('#supplier-new-issue-category');
    entry.value = '';
    const category = form.querySelector('#supplier-issue-category + .caffoot-select-host button, #supplier-issue-category:not(.caffoot-search-native)');
    (visible ? entry : category)?.focus();
  }
  function applyIssueCategories(result) {
    const source = supplier || purchasing;
    if (source) source.issueCategories = result.issueCategories;
    if (shownIssue) shownIssue.company.issueCategories = result.issueCategories;
    config.redraw();
  }

  function categoriesDialog(issues = false) {
    const catalogue = issues ? (supplier || purchasing).issueCategories : directory.categories;
    const type = issues ? 'issue-category' : 'category';
    const rows = catalogue.map(item => `<tr><td>${safe(item.name)}</td>
      <td>${issues && item.archived ? '<span class="device-status maintenance">Retired</span>' : badge(item.archived ? 'archived' : 'active')}</td>
      <td class="supplier-table-actions">${button('Rename', type + '-form', item.id)}
      ${button(item.archived ? 'Reactivate' : issues ? 'Retire' : 'Archive', type + (item.archived ? '.reactivate' : '.archive'), item.id)}</td></tr>`).join('');
    dialog(issues ? 'Manage Issue Categories' : 'Manage Supplier Categories',
      issues ? 'Retired Issue Categories are kept on existing Issues.' : 'Archived categories stay on existing Supplier records.',
      table(['Category', 'Status', 'Actions'], rows, 'No Categories') +
      `<div class="record-details-actions">${button('Add Category', type + '-form', '', 'primary')}</div>`);
  }
  function categoryForm(category, issues = false) {
    dialog(category ? 'Rename Category' : 'Add Category', issues ? 'Issue Categories' : 'Supplier Categories',
      field('Category Name *', 'name', category?.name, {attrs:'required maxlength="70"'}), {
        submit: category ? 'Save Category' : 'Add Category', restore: () => categoriesDialog(issues),
        build: form => command(issues ? 'issue-category.save' : 'category.save', {name: valueOf(new FormData(form), 'name')}, null, category),
        success: data => updateCategories(data, issues)
      });
  }

  function command(operation, data, company = null, record = null) {
    const result = {operation, data};
    if (company) Object.assign(result, {supplierId: company.id, revision: company.revision});
    if (record) {
      result.recordId = record.id;
      if (!company) result.revision = record.revision;
    }
    return result;
  }
  function updateSupplier(data, newCompany = false) {
    supplier = data;
    supplierId = data.id;
    if (newCompany) {
      tab = 'overview';
      writeRoute(data.id, tab);
    }
    if (contactFilter && contactFilter !== 'company' && !findLocation(Number(contactFilter))) contactFilter = '';
    config.redraw();
    document.getElementById(newCompany ? 'supplier-page-heading' : 'supplier-tab-' + tab)?.focus({preventScroll: !newCompany});
  }
  function updateCategories(data, issues = false) {
    if (issues) {
      applyIssueCategories(data);
      categoriesDialog(true);
      return;
    }
    directory = data;
    if (categoryFilter && !data.categories.some(item => item.id === Number(categoryFilter) && !item.archived)) categoryFilter = '';
    config.redraw();
    categoriesDialog();
  }
  function statusConfirmation(operation, identity, restore) {
    const [kind, verb] = operation.split('.');
    const issueCategory = kind === 'issue-category';
    const categoryAction = issueCategory || kind === 'category';
    const record = {supplier, location: supplier && findLocation(identity), contact: supplier && findContact(identity),
      note: supplier && findNote(identity), category: directory?.categories.find(item => item.id === identity),
      'issue-category': (supplier || purchasing)?.issueCategories?.find(item => item.id === identity)}[kind];
    if (!record) return;
    const label = {supplier: 'Supplier', category: 'Supplier Category', 'issue-category': 'Issue Category', location: 'Location', contact: 'Contact', note: 'Note'}[kind];
    const title = verb === 'make-main' ? 'Make Main Office' : issueCategory && verb === 'archive' ? 'Retire Issue Category' : `${verb[0].toUpperCase() + verb.slice(1)} ${label}`;
    const descriptions = {
      delete: kind === 'supplier' ? 'Permanently delete this Supplier and its unused Locations and Contacts.' : `Permanently delete this ${label}.`,
      archive: `${issueCategory ? "Retire" : "Archive"} this ${label} and keep its existing history and relationships.`,
      reactivate: `Return this ${label} to active use with its existing record and history.`,
      'make-main': 'Use this Location as the company address. Existing Contact assignments stay with their Locations.'
    };
    dialog(title + '?', record.name || (record.contactId ? findContact(record.contactId)?.name : supplier?.name),
      `<p>${descriptions[verb]}</p>`, {
        submit: title, destructive: verb === 'delete', restore: categoryAction ? () => categoriesDialog(issueCategory) : restore,
        build: () => command(operation, {confirmed: true}, categoryAction ? null : supplier, kind === 'supplier' ? null : record),
        async success(data) {
          if (categoryAction) updateCategories(data, issueCategory);
          else if (kind === 'supplier' && verb === 'delete') {
            if(await show(null)===false)throw Error('Supplier details could not be refreshed.');
          }
          else {
            updateSupplier(data);
            if (kind !== 'contact' || verb !== 'delete') restore?.();
          }
        }
      });
  }
  async function supplyConfirmation(operation) {
    const id = supplier.id,ownsOpening=config.captureModalOpening();
    try{
    const impact = await request(api + '/' + id + '/impact');
    if (!ownsOpening() || !active || supplier?.id !== id) return;
    if (impact.revision !== supplier.revision || !impact.sections.length)
      throw Error('This supplier record changed. Reopen its details to review what the change will affect.');
    const enable = operation === 'supplier.enable';
    const submit = enable ? 'Re-enable Supplier' : 'Disable Supplier';
    dialog(submit + '?', supplier.name, `<p>Affected sections: ${safe(impact.sections.join(' and '))}.</p>
      <p>${enable ? 'This Supplier will be available for new selections.' : 'This Supplier will be unavailable for new selections.'}
      Existing links to this supplier and its supply history will be kept.</p>`, {
        submit,
        build: () => command(operation, {confirmed: true, sections: impact.sections}, supplier),
        success: updateSupplier
      });
    }catch(failure){if(ownsOpening())config.notify(failure.message,'error');}
  }
  function refreshRows() {
    const directoryRows = document.getElementById('supplier-directory-rows');
    if (directoryRows && directory) {
      const {rows, summary} = directoryResults();
      directoryRows.innerHTML = rows || emptyRow(6, 'No Suppliers Match These Filters');
      document.getElementById('supplier-result-count').textContent = summary;
    }
    const issueList = document.getElementById('supplier-issue-rows');
    if (issueList) issueList.innerHTML = issueRows(supplier || purchasing, !supplier)
      || emptyRow(supplier ? 6 : 7, 'No Issues Match These Filters');
    const contacts = document.getElementById('supplier-contact-rows');
    if (contacts && supplier) contacts.innerHTML = contactRows() || emptyRow(6, 'No Contacts Match These Filters');
  }

  document.addEventListener('click', event => {
    const target = event.target.closest('[data-supplier-action]');
    if (!target || pending || (!active && !target.closest('[data-supplier-dialog]'))) return;
    const action = target.dataset.supplierAction;
    const identity = Number(target.dataset.id);
    const details = target.closest('[data-supplier-contact-details]');
    const restore = details && (() => contactDetails(findContact(Number(details.dataset.supplierContactDetails))));
    switch (action) {
      case 'directory':
        if (purchasing) config.navigate('suppliers');
        else if (supplierId || error) void show(null, 'overview', true, 'supplier-page-heading');
        break;
      case 'dashboard': config.navigate('purchasing'); break;
      case 'all-issues':
        statusFilter = target.dataset.id;
        issueCategoryFilter = '';
        void show(null, 'all-issues', true, 'supplier-page-heading');
        break;
      case 'retry': {
        const restore=captureRecoveryFocus(target);
        void show(supplierId, notesView === 'issues' ? 'issues' : tab, false, '', true, restore).finally(()=>restore(null));
        break;
      }
      case 'notes-view': {
        const view = target.dataset.id;
        void show(supplierId, view, true, 'supplier-view-' + view);
        break;
      }
      case 'issue-details': void openIssue(Number(target.dataset.company), identity, restore, target); break;
      case 'open': void show(identity, 'overview', true, 'supplier-page-heading'); break;
      case 'view-device':
      case 'view-receipt': {
        const record = supplier?.equipment?.records.find(item =>
          'view-' + item.source === action && String(item.id) === target.dataset.id);
        if (record) config.viewEquipment(record);
        break;
      }
      case 'tab': {
        const selected = target.dataset.id;
        void show(supplierId, selected, true, 'supplier-tab-' + (selected === 'issues' ? 'notes' : selected));
        break;
      }
      case 'contact-details': contactDetails(findContact(identity)); break;
      default:
        if (!editable()) return;
        switch (action) {
          case 'supplier-form': supplierForm(); break;
          case 'location-form': locationForm(findLocation(identity)); break;
          case 'contact-form': contactForm(findContact(identity), restore); break;
          case 'new-contact-note': noteForm(null, identity, restore); break;
          case 'note-form': {
            const note = findNote(identity);
            noteForm(note, note?.contactId ?? null, restore);
            break;
          }
          case 'issue-add': issueDialog(supplier); break;
          case 'issue-update': correctIssueUpdate(identity); break;
          case 'issue-categories': categoriesDialog(true); break;
          case 'issue-category-form':
            categoryForm((supplier || purchasing).issueCategories.find(item => item.id === identity), true);
            break;
          case 'issue-category-inline': toggleInlineCategory(target.form, true); break;
          case 'issue-category-inline-cancel': toggleInlineCategory(target.form, false); break;
          case 'issue-category-inline-save': void addInlineIssueCategory(target.form); break;
          case 'categories': categoriesDialog(); break;
          case 'category-form': categoryForm(directory.categories.find(item => item.id === identity)); break;
          case 'add-entry': {
            const entries = document.getElementById('supplier-contact-entries');
            entries.insertAdjacentHTML('beforeend', contactEntry(entries.children.length + 1));
            entries.lastElementChild.querySelector('input').focus();
            break;
          }
          case 'remove-entry': {
            const form=target.closest('form');
            form.clearSupplierFeedback?.();
            target.closest('[data-supplier-contact-entry]').remove();
            form.clearLocalFieldFeedback?.(entry=>!entry.field.isConnected);
            [...document.getElementById('supplier-contact-entries').children].forEach((entry, index) => {
              entry.querySelector('h3').textContent = 'Contact ' + (index + 1);
            });
            document.querySelector('[data-supplier-action="add-entry"]').focus();
            break;
          }
          case 'supplier.disable':
          case 'supplier.enable':
            void supplyConfirmation(action);
            break;
          default: statusConfirmation(action, identity, restore);
        }
    }
  });
  function supplierLocalErrors(form){
    const trim=field=>field.required&&['text','textarea'].includes(field.type)&&
      /^(name|description|note|issue-title|issue-description|issue-correction|new-issue-category)$|^contact-.*-name$/.test(field.name);
    return localFieldErrors(form,field=>(field.labels?.[0]?.textContent.replace('*','').trim()||'This field')+': '+
      (field.validationMessage||'Enter a value for this field.'),trim);
  }
  function showSupplierLocalErrors(form,errors){
    showIndependentFieldErrors(form,errors,{id:'supplier-field-error',className:'supplier-feedback formhint',tag:'p',
      place:(hint,field,target)=>{const anchor=target.closest('.record-form-field,label')||target;
        if(anchor.matches('.record-form-field'))anchor.append(hint);else anchor.after(hint);}});
  }
  document.addEventListener('invalid',event=>{
    const form=event.target.form;
    if(!form?.matches('[data-supplier-form]'))return;
    event.preventDefault();
    if(form.dataset.supplierValidationPending)return;
    form.dataset.supplierValidationPending='true';
    queueMicrotask(()=>{delete form.dataset.supplierValidationPending;if(form.isConnected)showSupplierLocalErrors(form,supplierLocalErrors(form));});
  },true);
  document.addEventListener('submit', event => {
    const form = event.target;
    if (!form.matches('form[data-supplier-form]')) return;
    event.preventDefault();
    if (pending || form.querySelector('button[type="submit"]')?.disabled || !submitDialog) return;
    const invalid=supplierLocalErrors(form);
    if(invalid.length){showSupplierLocalErrors(form,invalid);return;}
    form.clearLocalFieldFeedback?.();
    const {build, success, path, equipmentSection} = submitDialog;
    if (equipmentSection ? !config.canAssignEquipmentSupplier(equipmentSection) : !editable()) return;
    // Keep the previous message visible until the server checks this save.
    const submit = form.querySelector('button[type="submit"]');
    pending = submit.disabled = true;
    form.dataset.saving = 'true';
    void (async () => {
      let saved = false, displayUpdated = false;
      try {
        const payload = build(form);
        const data = await withPendingFormControls(form, async () => {
          const result = await request(path, payload);
          saved = true;
          return result;
        });
        delete form.dataset.saving;
        config.closeModal(true);
        await success(data);
        displayUpdated = true;
        config.notify('Supplier changes saved.');
      } catch (failure) {
        if (saved) {
          if (form.isConnected) form.clearSupplierFeedback?.();
          config.notify('Supplier changes saved. Reload the page to see the latest changes.', 'error');
        } else showSupplierFormFeedback(form,failure.message,null,true);
      } finally {
        delete form.dataset.saving;
        pending = false;
        // Do not let a form that could not close submit a confirmed save again.
        submit.disabled = saved && !displayUpdated;
      }
    })();
  });
  document.addEventListener('input', event => {
    if (!active) return;
    if (event.target.id === 'supplier-search') search = event.target.value;
    else if (event.target.id === 'supplier-contact-search') contactSearch = event.target.value;
    else return;
    refreshRows();
  });
  document.addEventListener('change', event => {
    if (!active) return;
    const {id, value, checked} = event.target;
    if (id === 'supplier-category-filter') categoryFilter = value;
    else if (id === 'supplier-contact-filter') contactFilter = value;
    else if (id === 'supplier-issue-status-filter') statusFilter = value;
    else if (id === 'supplier-issue-category-filter') issueCategoryFilter = value;
    else if (id === 'supplier-equipment-type') {
      equipmentType = value;
      document.getElementById('supplier-equipment-rows').innerHTML =
        equipmentRows() || emptyRow(8, 'No Equipment Matches This Type');
      return;
    } else if (id === 'supplier-note-filter') {
      noteFilter = value;
      config.redraw();
      document.getElementById(id)?.focus();
      return;
    } else if (id === 'supplier-company-wide') {
      document.getElementById('supplier-contact-locations').hidden = checked;
      return;
    } else return;
    refreshRows();
  });
  document.addEventListener('keydown', event => {
    const target = event.target.closest('[role="tab"][id^="supplier-tab-"]');
    if (!target || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const visible = supplierTabs();
    const index = visible.findIndex(([key]) => key === tab);
    const next = {Home: 0, End: visible.length - 1, ArrowLeft: (index + visible.length - 1) % visible.length,
      ArrowRight: (index + 1) % visible.length}[event.key];
    const selected = visible[next][0];
    void show(supplierId, selected, true, 'supplier-tab-' + selected);
  });

  window.caffootSuppliers = {
    configure(settings) { config = settings; },
    mountEquipmentChooser,
    openEquipmentAssignment,
    enter(section, fromRoute = false) {
      active = true;
      void show(...(fromRoute ? readRoute(section) : [null, section === 'purchasing' ? 'dashboard' : 'overview']), !fromRoute);
    },
    leave() {
      active = false;
      requestId++;
      directory = supplier = supplierId = purchasing = shownIssue = null;
      loading = false;
      error = '';
    },
    closed(force) {
      const restore = returnDialog;
      returnDialog = submitDialog = shownIssue = null;
      if (!force) restore?.();
    },
    render
  };
})();

// Keep the open supplier list within the available window.
function positionSupplierChoices(){
 for(const list of document.querySelectorAll('ul[role=listbox][aria-label="Available Suppliers"]:not([hidden])')){
  const field=document.querySelector('input[aria-controls="'+CSS.escape(list.id)+'"]');
  if(!field||!list.offsetHeight)continue;
  const box=field.getBoundingClientRect(),top=box.top-12,bottom=innerHeight-box.bottom-12;
  const above=bottom<Math.min(245,list.scrollHeight+3)&&top>bottom;
  const ref=list.offsetParent?.getBoundingClientRect();if(!ref)continue;
  list.style.setProperty('max-height',Math.max(48,Math.min(242,above?top:bottom))+'px','important');
  list.style.setProperty('top',above?'auto':(box.bottom-ref.top+2)+'px','important');
  list.style.setProperty('bottom',above?(ref.bottom-box.top+2)+'px':'auto','important');
 }
}
window.addEventListener('resize',positionSupplierChoices);
document.addEventListener('scroll',positionSupplierChoices,true);
