/* Review authorised documented connections before moving a Device between racks. */
'use strict';
(function () {
    const notRecorded = 'Not Recorded';
    let activeReview;

    function control(tag, caption, className) {
        const node = document.createElement(tag);
        node.textContent = caption || '';
        if (className) node.className = className;
        return node;
    }

    function icon(name) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('width', '20');
        svg.setAttribute('height', '20');
        const use = document.createElementNS(ns, 'use');
        use.setAttribute('href', '#' + name);
        svg.append(use);
        return svg;
    }

    function card(caption, rack) {
        const node = control('div', '', 'rack-review-card');
        node.append(control('span', caption), icon('i-rack'), control('strong', rack.name || notRecorded));
        return node;
    }

    function connectionTable(title, columns, data, projection) {
        const section = control('section', '', 'rack-review-section');
        const heading = control('header');
        heading.append(control('h3', title),
            control('span', data.length + (data.length === 1 ? ' Connection' : ' Connections'), 'rack-review-count'));
        section.append(heading);
        if (!data.length) {
            section.append(control('p', 'No documented connections to review.', 'sub'));
            return section;
        }
        const table = control('table');
        table.setAttribute('aria-label', title);
        const head = table.createTHead().insertRow();
        for (const title of columns) {
            const th = control('th', title);
            th.scope = 'col';
            head.append(th);
        }
        const rows = table.createTBody();
        for (const record of data) {
            const values = projection(record);
            const row = rows.insertRow();
            row.insertCell().textContent = values.local || notRecorded;
            const remote = row.insertCell();
            remote.append(control('span', values.remote || notRecorded));
            if (values.location) remote.append(control('span', values.location, 'sub'));
        }
        section.append(table);
        return section;
    }

    function networkConnection(row) {
        return {
            local: row.localPort,
            remote: [row.remoteEquipment, row.remotePort].filter(Boolean).join(' · '),
            location: row.remoteRack || row.remoteLocation,
        };
    }

    function powerConnection(row) {
        const port = row.remoteOutlet ? 'Outlet ' + row.remoteOutlet :
            row.remoteInput ? 'PSU ' + row.remoteInput : row.remotePort || row.remoteSocket;
        const name = [row.remoteEquipment, port].filter(Boolean).join(' · ');
        const outgoing = row.kind === 'Supply' || row.kind === 'PoE Supply';
        return {
            local: row.localInput ? 'PSU ' + row.localInput : row.localOutlet ? 'Outlet ' + row.localOutlet : row.localPort,
            remote: (outgoing ? 'Supplies: ' : '') + (name || notRecorded),
            location: row.remoteRack || row.remoteLocation,
        };
    }

    function present(review, deviceType) {
        if (activeReview) return Promise.resolve(false);
        const dialog = control('dialog', '', 'rack-connection-review device-review-dialog');
        dialog.setAttribute('aria-labelledby', 'rack-connection-review-title');
        const header = control('header', '', 'device-review-head');
        const headline = control('div', '', 'device-review-headline');
        const title = control('h2', 'Review Connections');
        title.id = 'rack-connection-review-title';
        const close = control('button', '×', 'btn btn-outline device-review-close');
        close.type = 'button';
        close.setAttribute('aria-label', 'Close Review Connections');
        headline.append(title, close);
        header.append(headline);
        const body = control('div', '', 'rack-review-body device-review-body');
        const device = control('div', '', 'rack-review-device');
        const identity = control('div');
        identity.append(control('strong', review.device.name || notRecorded), control('span', deviceType || notRecorded, 'sub'));
        device.append(icon('i-box'), identity);
        const racks = control('div', '', 'rack-review-racks');
        const arrow = control('span', '→');
        arrow.setAttribute('aria-hidden', 'true');
        racks.append(card('Current Rack', review.currentRack), arrow, card('Destination Rack', review.destinationRack));
        body.append(device, racks,
            connectionTable('Network Connections', ['Interface', 'Connected To'], review.networkConnections, networkConnection),
            connectionTable('Power Connections', ['Power Input', 'Power Source'], review.powerConnections, powerConnection));
        const foot = control('footer', '', 'rack-review-footer');
        const note = control('p', 'Moving this Device will not change its documented connections.');
        note.append(control('span', 'You can update them through Device Details.'));
        const actions = control('div', '', 'rack-review-actions');
        const cancel = control('button', 'Cancel', 'btn btn-outline');
        const confirm = control('button', 'Confirm Move', 'btn btn-primary');
        cancel.type = confirm.type = 'button';
        actions.append(cancel, confirm);
        foot.append(note, actions);
        dialog.append(header, body, foot);
        const trigger = document.activeElement;
        return new Promise(resolve => {
            activeReview = dialog;
            function finish(confirmed) {
                if (activeReview !== dialog) return;
                activeReview = null;
                dialog.close();
                dialog.remove();
                if (trigger?.isConnected) trigger.focus({preventScroll: true});
                resolve(confirmed);
            }
            close.addEventListener('click', () => finish(false));
            cancel.addEventListener('click', () => finish(false));
            confirm.addEventListener('click', () => finish(true));
            dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
            dialog.addEventListener('keydown', event => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                event.stopPropagation();
                finish(false);
            });
            document.body.append(dialog);
            dialog.showModal();
            cancel.focus({preventScroll: true});
        });
    }

    window.caffootRackConnectionReview = {present};
})();
