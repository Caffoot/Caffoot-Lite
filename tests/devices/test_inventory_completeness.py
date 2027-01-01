"""Check the approved contextual reasons and permission-safe inheritance."""
import copy
import json
import unittest

from backend.inventory_completeness import device_documentation_reasons
from backend.inventory_projection import project_inventory_response
import test_devices


class InventoryCompletenessTests(unittest.TestCase):
    setUp = test_devices.DeviceTests.setUp

    def record(self, kind='Switch', **values):
        return dict(dict(id='device', type=kind, status='Active', location='Office'), **values)

    def reasons(self, record, **state):
        return device_documentation_reasons(dict(devices=[record], **state), racks_visible=True)['device']

    def test_network_matrix_and_optional_information(self):
        self.assertEqual(self.reasons(self.record(typeDetails={'management': 'Unmanaged'})), [])
        self.assertEqual(self.reasons(self.record(typeDetails={'management': 'Managed'})), ['ip'])
        self.assertEqual(self.reasons(self.record('Printer', typeDetails={'printerConnectionMethod': 'Wi-Fi'})), [])
        for kind in ('Router', 'Firewall', 'Switch', 'Layer 3 Switch', 'Access Point', 'AP',
                     'Wireless Access Point', 'Wireless LAN Controller', 'Print Server',
                     'Print Servers', '__caffoot_builtin_print_server__', 'NAS', 'Server', 'Server - Physical', 'Physical Server',
                     'Server - Virtual', 'Virtual Server'):
            with self.subTest(kind=kind):
                self.assertEqual(self.reasons(self.record(kind)), ['ip'])
        for kind in ('Desktop', 'Workstation PC', 'Laptop', 'Tablet', 'Phone System', 'Tape Drive', 'Custom'):
            self.assertEqual(self.reasons(self.record(kind, typeDetails={'networkConnection':'Ethernet'})), [])
        for kind in ('Printer', 'Scanner', 'UPS', 'PDU'):
            for method in ('Ethernet', 'Wi-Fi', 'Fibre', 'Other'):
                self.assertEqual(self.reasons(self.record(kind, typeDetails={'networkConnection':method})), ['ip'])
            self.assertEqual(self.reasons(self.record(kind, typeDetails={'networkCard':'10 Gbps','portCount':24})), [])
            self.assertEqual(self.reasons(self.record(kind), batch1={'devices':{'device':{'networkInterfaces':[
                {'addresses':[], 'name':'Unused', 'portType':'Ethernet'}]}}}), [])

    def test_effective_addresses_and_dhcp_override_legacy_summary(self):
        for address, mode in (('192.0.2.2','basic'), ('2001:db8::2','managed'),
                              ('fe80::2','interface-local'), ('198.51.100.2','wan-upstream')):
            for kind in ('Switch', 'Printer'):
                self.assertEqual(self.reasons(self.record(kind),batch1={'devices':{'device':{'networkInterfaces':[
                    {'addresses':[{'address':address,'mode':mode}], 'dhcpAssigned':False},
                    {'addresses':[]}]}}}), [])
        self.assertEqual(self.reasons(self.record(dhcpAssigned=True)), [])
        self.assertEqual(self.reasons(self.record(),batch1={'devices':{'device':{'networkInterfaces':[
            {'addresses':[], 'dhcpAssigned':True}, {'addresses':[]}]}}}), [])
        self.assertEqual(self.reasons(self.record(primaryIp='192.0.2.2', dhcpAssigned=True),
            batch1={'devices':{'device':{'networkInterfaces':[{'addresses':[]}]}}}), ['ip'])

    def test_mounted_host_and_guest_follow_current_rack_even_with_old_locations(self):
        host = self.record('Server - Physical', id='server', location='Old', rackId='rack',
                           typeDetails={'serverService_Hypervisor': True})
        guest = self.record('Desktop', isVirtual=True, virtualHostId='server', location='Old')
        rack = dict(id='rack', location='Unknown')
        state = dict(devices=[host, guest], racks=[rack])
        before = copy.deepcopy(state['devices'])
        for visible, reason in ((True, ['location']), (False, [])):
            result = device_documentation_reasons(state, racks_visible=visible)
            self.assertEqual(result, {'device': reason, 'server': [*reason, 'ip']})
        rack['location'] = 'Studio'
        self.assertEqual(device_documentation_reasons(state, racks_visible=True), {'device': [], 'server': ['ip']})
        self.assertEqual(state['devices'], before)

    def test_location_inheritance_and_retired_records(self):
        rack={'id':'rack','location':'Office'}
        host=self.record('Server - Physical',id='host',location='Unknown',rackId='rack',
                         typeDetails={'serverService_Hypervisor':True})
        device=self.record('Desktop',isVirtual=True,location='Unknown',virtualHostId='host')
        state=dict(devices=[device,host],racks=[rack])
        self.assertEqual(device_documentation_reasons(state,racks_visible=True)['device'], [])
        self.assertEqual(device_documentation_reasons(state,racks_visible=False)['device'], [])
        for location in ('', 'Unknown', ' Blank ', 'Racked'):
            record=self.record('Custom',location=location,rackShelfAccessoryId='shelf')
            self.assertEqual(self.reasons(record,racks=[rack],rackAccessories=[{'id':'shelf','rackId':'rack'}]), [])
            self.assertEqual(self.reasons(record,racks=[dict(rack,location='Unknown')],
                                          rackAccessories=[{'id':'shelf','rackId':'rack'}]), ['location'])
        self.assertEqual(self.reasons(self.record('Desktop',location='Mobile Working')), [])
        self.assertEqual(self.reasons(self.record(' Unknown ',location='Unknown',status='Retired')), [])
        self.assertEqual(self.reasons(self.record(' Unknown ',location='Unknown',status='Maintenance')), ['type','location'])
        self.assertEqual(self.reasons(self.record('Switch',location='Unknown',rackId='missing')), ['location','ip'])
        cyclic=self.record('Desktop',isVirtual=True,virtualHostId='device',location='Unknown')
        self.assertEqual(self.reasons(cyclic), ['location'])

    def test_projection_never_exposes_hidden_sources_or_disabled_device_reasons(self):
        source=dict(devices=[self.record(location='Unknown',rackId='secret')],
                    racks=[{'id':'secret','name':'Hidden Name','location':'Hidden Room'}],rackAccessories=[])
        before=copy.deepcopy(source)
        projected=project_inventory_response(self.database,2,copy.deepcopy(source))
        self.assertNotIn('racks',projected)
        self.assertEqual(projected['deviceDocumentationReasons'],{'device':['ip']})
        self.assertNotIn('Hidden',json.dumps(projected))
        self.assertEqual(source,before)
        self.database.execute("UPDATE organisation_features SET enabled=0 WHERE feature='devices'")
        self.assertNotIn('deviceDocumentationReasons',project_inventory_response(self.database,self.owner,source))
        self.assertNotIn('devices',source)

    def test_distinct_devices_and_correction(self):
        state={'devices':[self.record('',location='Unknown'),self.record('Switch',id='switch',location='Unknown')]}
        reasons=device_documentation_reasons(state,racks_visible=True)
        self.assertEqual(sum(bool(value) for value in reasons.values()),2)
        self.assertEqual(sum('location' in value for value in reasons.values()),2)
        state['devices'][0].update(type='Desktop',location='Office')
        state['devices'][1].update(primaryIp='192.0.2.2',location='Office')
        self.assertEqual(device_documentation_reasons(state,racks_visible=True),{'device':[],'switch':[]})


if __name__ == '__main__':
    unittest.main()
