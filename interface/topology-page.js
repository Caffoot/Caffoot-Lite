// Use a single saved-data snapshot for the diagram, Connection List and their downloads.
(() => {
    'use strict';

    const filterLabels = {location:'All Locations', network:'All Networks', vlan:'All VLANs'};
    const filterKeys = {location:'locations',network:'networks',vlan:'vlans'};
    const viewLabels = {network:'Network', dependencies:'Dependencies', power:'Power'};
    let activeView = 'network';
    let showList = false;
    const settings = Object.fromEntries(Object.keys(viewLabels).map(view => [view, {detail:false}]));

    function availableViews(sections) {
        const available = [];
        if (sections.Devices || sections.IPAM || sections.Racks) available.push('network');
        if (sections.Devices) available.push('dependencies');
        if (sections.Devices || sections.Racks) available.push('power');
        return available;
    }

    function fillFilter(filter, options, value) {
        filter.replaceChildren(new Option(filterLabels[filter.dataset.topologyFilter], ''),
            ...options.map(item => new Option(item.label, item.id)));
        filter.value = value || '';
    }

    function mount(root, {read, openDevice}) {
        if (!root) return;
        const tabs = [...root.querySelectorAll('[data-topology-view]')];
        const filters = [...root.querySelectorAll('[data-topology-filter]')];
        // These three filters are already searchable by their native selector.
        for (const field of filters) field.dataset.caffootSearch = 'native';
        const detail = root.querySelector('[data-topology-detail]');
        const panel = root.querySelector('[role="tabpanel"]');
        const status = root.querySelector('[data-topology-status]');
        const diagramHost = root.querySelector('[data-topology-diagram-host]');
        const listHost = root.querySelector('[data-topology-list-host]');
        const exportMenu = root.querySelector('[data-topology-export]');
        const listButton = root.querySelector('[data-topology-list]');
        const back = root.querySelector('[data-topology-diagram]');
        let snapshot;
        let projection;
        let diagram;
        let available = [];
        let projectionOptions;

        function setStatus(message) {
            status.textContent = message;
            status.hidden = !message;
        }

        function renderTopology() {
            if (!snapshot || !available.length) return;
            const choices = settings[activeView];
            const {graph, inventory, sections} = snapshot;
            projectionOptions = {view:activeView, detail:choices.detail, location:choices.location,
                ...(activeView === 'network' && sections.IPAM ? {network:choices.network, vlan:choices.vlan} : {})};
            projection = window.caffootTopologyModel.project(graph, inventory, projectionOptions);
            for (const key of Object.keys(filterLabels)) {
                if (projectionOptions[key] && !projection.filters[filterKeys[key]].some(row => row.id === projectionOptions[key])) {
                    delete projectionOptions[key];
                    delete choices[key];
                }
            }
            projection = window.caffootTopologyModel.project(graph, inventory, projectionOptions);
            for (const tab of tabs) {
                const selected = tab.dataset.topologyView === activeView;
                tab.hidden = !available.includes(tab.dataset.topologyView);
                tab.tabIndex = selected ? 0 : -1;
                tab.classList.toggle('active', selected);
                tab.setAttribute('aria-selected', String(selected));
                if (selected) panel.setAttribute('aria-labelledby', tab.id);
            }
            for (const filter of filters) {
                const key = filter.dataset.topologyFilter;
                filter.closest('[data-topology-filter-field]').hidden = key !== 'location' && (activeView !== 'network' || !sections.IPAM);
                fillFilter(filter, projection.filters[filterKeys[key]], projectionOptions[key]);
            }
            root.querySelector('[data-topology-filters]').hidden = false;
            detail.hidden = showList || activeView === 'dependencies';
            detail.querySelector('[data-topology-level="overview"]').setAttribute('aria-pressed', String(!choices.detail));
            const detailChoice = detail.querySelector('[data-topology-level="detail"]');
            detailChoice.textContent = activeView === 'power' ? 'Outlet Detail' : 'Port Detail';
            detailChoice.setAttribute('aria-pressed', String(choices.detail));
            diagramHost.hidden = showList;
            listHost.hidden = !showList;
            back.hidden = !showList;
            listButton.hidden = showList;
            exportMenu.hidden = showList || !projection.nodes.length;
            diagram?.destroy();
            diagram = null;
            if (showList) window.caffootTopologyConnectionList.mount(listHost, projection, {view:activeView});
            else {
                listHost.replaceChildren();
                diagram = window.caffootTopologyDiagram.mount(diagramHost, {projection, view:activeView,
                    detail:choices.detail, onOpenDevice:openDevice, onTrace: endpoint => {
                        diagram.setTrace(window.caffootTopologyModel.trace(graph, projection, endpoint));
                    }});
            }
            setStatus('');
        }

        function selectView(key, focus = false) {
            if (!available.includes(key)) return;
            activeView = key;
            renderTopology();
            if (focus) tabs.find(tab => tab.dataset.topologyView === key)?.focus();
        }

        for (const tab of tabs) {
            tab.addEventListener('click', () => selectView(tab.dataset.topologyView));
            tab.addEventListener('keydown', event => {
                const index = available.indexOf(tab.dataset.topologyView);
                const next = {ArrowLeft:(index + available.length - 1) % available.length,
                    ArrowRight:(index + 1) % available.length, Home:0, End:available.length - 1}[event.key];
                if (next === undefined) return;
                event.preventDefault();
                selectView(available[next], true);
            });
        }
        for (const filter of filters) filter.addEventListener('change', () => {
            settings[activeView][filter.dataset.topologyFilter] = filter.value;
            renderTopology();
        });
        for (const button of detail.querySelectorAll('button')) button.addEventListener('click', () => {
            settings[activeView].detail = button.dataset.topologyLevel === 'detail';
            renderTopology();
        });
        listButton.addEventListener('click', () => {
            showList = true;
            renderTopology();
            back.focus({preventScroll:true});
        });
        back.addEventListener('click', () => {
            showList = false;
            renderTopology();
            listButton.focus({preventScroll:true});
        });
        exportMenu.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || !exportMenu.open) return;
            exportMenu.open = false;
            exportMenu.querySelector('summary').focus();
            event.preventDefault();
        });
        exportMenu.addEventListener('click', event => {
            const button = event.target.closest('[data-topology-download]');
            if (!button || !projection || !diagram) return;
            try {
                const geometry = diagram.geometry();
                window.caffootTopologyExports.downloadProjectedDiagram(button.dataset.topologyDownload,
                    projection, geometry);
                exportMenu.open = false;
                exportMenu.querySelector('summary').focus();
            } catch (error) {
                setStatus(error.message);
            }
        });

        Promise.resolve().then(read).then(data => {
            if (!root.isConnected) return;
            snapshot = data;
            available = availableViews(data.sections);
            if (!available.length) return setStatus('Topology is unavailable with your current access.');
            if (!available.includes(activeView)) activeView = available[0];
            renderTopology();
        }).catch(() => {
            if (root.isConnected) setStatus('Unable to load documented connections. Open Topology to try again.');
        });
    }

    window.caffootTopologyPage = Object.freeze({mount});
})();
