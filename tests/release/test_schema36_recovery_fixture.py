"""Check the final recovery fixture locally without starting containers."""
from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.application_integrity import validate_live_application_state
from backend.inventory import reconstruct_inventory
from backend.inventory_projection import project_inventory_response
from backend.mfa import code_at
from backend.schema import initialise_database
from fixtures.enabled_inventory import enable_inventory_features
from fixtures.schema36_recovery import (
    BATCH1_GUEST, BATCH1_HOST, BATCH1_IPV4, BATCH1_IPV6, BATCH1_LAN, BATCH1_ROUTER,
    BATCH1_UPSTREAM, BATCH1_V6, batch1_recovery_view, seed_batch1_recovery,
)


class Schema36RecoveryFixtureTests(unittest.TestCase):
    def test_batch1_relationships_and_historical_collisions_survive_sqlite_copy(self):
        with TemporaryDirectory() as folder:
            target = Path(folder) / 'restored.sqlite3'
            with closing(sqlite3.connect(':memory:')) as db, closing(sqlite3.connect(target)) as copy:
                db.execute('PRAGMA foreign_keys=ON')
                initialise_database(db)
                enable_inventory_features(db)
                db.execute("UPDATE organisation_features SET enabled=0 WHERE feature='racks'")
                db.commit()
                actor, secret = bootstrap_first_admin(db, 'restore-owner', 'Fictional password')
                confirm_admin_mfa(db, actor, code_at(secret, time.time()))
                expected = seed_batch1_recovery(db, actor)
                self.assertEqual(validate_live_application_state(reconstruct_inventory(db)), [])
                db.backup(copy)

            with closing(sqlite3.connect(target)) as restored:
                restored.execute('PRAGMA foreign_keys=ON')
                initialise_database(restored)
                state = reconstruct_inventory(restored)
                self.assertEqual(validate_live_application_state(state), [])
                self.assertEqual(batch1_recovery_view(state, state.batch1), expected)
                projection = project_inventory_response(restored, actor, {
                    section: state[section] for section in ('devices', 'subnets', 'ipAllocations')
                })
                self.assertEqual(batch1_recovery_view(projection, projection['batch1']), expected)
                self.assertEqual(restored.execute('PRAGMA integrity_check').fetchall(), [('ok',)])
                self.assertEqual(restored.execute('PRAGMA foreign_key_check').fetchall(), [])

            records, active = expected['records'], expected['active']
            router = records['devices'][BATCH1_ROUTER]
            self.assertEqual(router['mountType'], 'Unknown')
            self.assertEqual(records['devices'][BATCH1_HOST]['mountType'], 'Unknown')
            self.assertEqual(records['devices'][BATCH1_GUEST]['mountType'], 'Not Applicable')
            self.assertEqual(router['networkInterfaces'], [{'id':'historical-lan','name':'Historical LAN'}])
            self.assertEqual(router['wanConnections'], 'Historical WAN description')
            self.assertEqual(router['primaryIp'], BATCH1_IPV4)
            lan, wan = active['devices'][BATCH1_ROUTER]['networkInterfaces']
            self.assertEqual(wan['addresses'][0]['address'], BATCH1_UPSTREAM)
            self.assertEqual(wan['addresses'][0]['mode'], 'upstream')
            self.assertNotIn(BATCH1_UPSTREAM, state['ipAllocations'])
            connection, = active['devices'][BATCH1_ROUTER]['wanConnections']
            self.assertEqual(connection['interfaceId'], wan['id'])
            self.assertEqual(connection['assignment'], 'static')
            self.assertEqual(lan['addresses'][0]['id'], active['devices'][BATCH1_ROUTER]['primaryAddressId'])
            for address, ip, subnet in zip(lan['addresses'], (BATCH1_IPV4, BATCH1_IPV6), (BATCH1_LAN, BATCH1_V6)):
                self.assertEqual((address['address'], address['subnetId']), (ip, subnet))
                self.assertEqual(active['ipAllocations'][ip]['addressId'], address['id'])
                self.assertEqual(records['ipAllocations'][ip]['deviceId'], BATCH1_ROUTER)
                self.assertEqual(records['ipAllocations'][ip]['status'], 'Assigned')

            guest = records['devices'][BATCH1_GUEST]
            self.assertEqual(guest['virtualHostId'], BATCH1_HOST)
            self.assertEqual(guest['typeDetails'], {'vmDiskGb':'0240', 'virtualDrives':'Historical drive description'})
            system, scratch = active['devices'][BATCH1_GUEST]['typeDetails']['virtualDrives']
            self.assertEqual((system['capacity'], system['unit']), (1.5, 'TB'))
            self.assertNotIn('capacity', scratch)
            self.assertEqual(records['subnets'][BATCH1_LAN]['dhcpServers'], 'Historical DHCP description')
            self.assertEqual(records['subnets'][BATCH1_LAN]['dnsServers'], [{'address':'192.0.2.53'}])
            services = active['subnets'][BATCH1_LAN]
            self.assertEqual(services['dhcpServers'][0]['address'], '198.51.100.2')
            linked, external = services['dnsServers']
            self.assertEqual((linked['deviceId'], linked['address'], linked['addressId']),
                             (BATCH1_ROUTER, BATCH1_IPV6, active['ipAllocations'][BATCH1_IPV6]['addressId']))
            self.assertEqual(external['address'], '2001:db8::54')
            self.assertEqual(records['ipAllocations'][BATCH1_IPV4]['honeypot'], 'Historical designation text')
            self.assertTrue(active['ipAllocations'][BATCH1_IPV4]['honeypot'])
