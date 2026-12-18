/* Render one authorised VLAN's documented physical port memberships. */
'use strict';
(function () {
  const filters = [['all', 'All'], ['tagged', 'Tagged'], ['untagged', 'Untagged']];
  let nextView = 0;

  function element(document, tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function quantity(count, singular, plural = singular + 's') {
    return count + ' ' + (count === 1 ? singular : plural);
  }

  function render(container, view, {openPort} = {}) {
    const document = container.ownerDocument;
    const id = 'vlan-membership-' + ++nextView;
    const viewName = 'VLAN ' + view.vlan.number;
    const devices = view.devices.filter(device => device.ports.length);
    const section = element(document, 'section', undefined, 'vlan-membership');
    const heading = element(document, 'h2', viewName + (view.vlan.name ? ' — ' + view.vlan.name : ''));
    heading.id = id;
    section.setAttribute('aria-labelledby', id);
    section.append(element(document, 'p', 'IPAM / VLANs / ' + viewName, 'sub'), heading);
    if (view.subnets.length) {
      section.append(element(document, 'p', view.subnets.map(subnet => subnet.cidr).join(', '), 'sub'));
    }
    const overview = element(document, 'ul', undefined, 'vlan-membership-metrics');
    for (const [number, label] of [
      [devices.length, 'Devices'],
      [devices.reduce((count, device) => count + device.ports.length, 0), 'Ports'],
      [view.subnets.length, view.subnets.length === 1 ? 'Subnet' : 'Subnets'],
    ]) {
      const box = element(document, 'li');
      box.append(element(document, 'strong', String(number)), element(document, 'span', label));
      overview.append(box);
    }
    section.append(overview);

    const searchLabel = element(document, 'label', undefined, 'field');
    searchLabel.append(element(document, 'span', 'Search Devices'));
    const search = element(document, 'input', undefined, 'input');
    search.type = 'search';
    search.placeholder = 'Search Devices';
    searchLabel.append(search);
    section.append(searchLabel);

    const controls = element(document, 'fieldset', undefined, 'vlan-membership-filters');
    controls.append(element(document, 'legend', 'Membership Filter', 'visually-hidden'));
    for (const [value, label] of filters) {
      const choice = element(document, 'label');
      const radio = element(document, 'input');
      radio.type = 'radio';
      radio.name = id;
      radio.value = value;
      radio.checked = value === 'all';
      radio.className = 'visually-hidden';
      choice.append(radio, element(document, 'span', label));
      controls.append(choice);
    }
    section.append(controls);
    const status = element(document, 'p', undefined, 'sub');
    status.setAttribute('role', 'status');
    section.append(status);

    const groups = devices.map(device => {
      const group = element(document, 'details', undefined, 'vlan-membership-device');
      const summary = element(document, 'summary');
      const count = element(document, 'span', undefined, 'sub');
      summary.append(element(document, 'strong', device.name), count);
      const list = element(document, 'ul', undefined, 'vlan-membership-ports');
      const ports = device.ports.map(port => {
        const choice = element(document, 'li');
        const label = port.membership === 'tagged' ? 'Tagged' : 'Untagged';
        const editable = port.canEdit === true && typeof openPort === 'function';
        const tile = element(document, editable ? 'button' : 'div', undefined, 'vlan-membership-port');
        tile.dataset.membership = port.membership;
        tile.append(element(document, 'strong', port.label));
        const marker = element(document, 'span', label.charAt(0));
        marker.setAttribute('aria-hidden', 'true');
        tile.append(marker, element(document, 'span', label, 'visually-hidden'));
        if (editable) {
          tile.type = 'button';
          tile.setAttribute('aria-label', device.name + ', ' + port.label + ', ' + label);
          tile.addEventListener('click', () => openPort({deviceId: device.id, accessoryId:device.accessoryId, portId: port.id, trigger: tile}));
        }
        choice.append(tile);
        list.append(choice);
        return {choice, membership: port.membership};
      });
      group.append(summary, list);
      section.append(group);
      return {group, count, ports, name: device.name};
    });
    section.append(element(document, 'p', 'Tagged (T) · Untagged (U)', 'sub'));

    function applyFilters() {
      const value = controls.querySelector('input:checked').value;
      const query = search.value.trim().toLocaleLowerCase('en-GB');
      let visibleDevices = 0;
      let visiblePorts = 0;
      for (const {group, count, ports, name} of groups) {
        let matchingPorts = 0;
        for (const {choice, membership} of ports) {
          choice.hidden = value !== 'all' && value !== membership;
          if (!choice.hidden) matchingPorts++;
        }
        group.hidden = !matchingPorts || !name.toLocaleLowerCase('en-GB').includes(query);
        count.textContent = quantity(matchingPorts, 'Port');
        if (!group.hidden) {
          visibleDevices++;
          visiblePorts += matchingPorts;
        }
      }
      status.textContent = visibleDevices
        ? quantity(visibleDevices, 'Device') + ', ' + quantity(visiblePorts, 'Port')
        : 'No documented port memberships match.';
    }

    controls.addEventListener('change', applyFilters);
    search.addEventListener('input', applyFilters);
    applyFilters();
    container.replaceChildren(section);
  }

  window.CaffootVlanMembership = {render};
}());
