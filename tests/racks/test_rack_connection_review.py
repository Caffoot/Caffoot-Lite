"""Verify the read-only and permission-scoped projection for a between-Rack Device move."""
import json
import sqlite3
import time
import unittest

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.mfa import code_at, new_secret
from backend.network_connectivity import save_network_cable
from backend.permissions import create_user
from backend.power_connections import save_power_connection, validate_power_cycles
from backend.rack_connection_review import (StaleRackConnectionReview, project_rack_connection_review,
                                            rack_connection_review, require_rack_connection_review)
from backend.schema import initialise_database
from enabled_inventory import enable_inventory_features


def endpoint(device, position=1):
    return dict(kind='group', deviceId=device, groupId='ports', position=position)


class RackConnectionReviewTests(unittest.TestCase):

    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('PRAGMA foreign_keys=ON')
        initialise_database(self.db)
        enable_inventory_features(self.db)
        self.owner, secret = bootstrap_first_admin(self.db, 'network-owner', 'Fictional password')
        confirm_admin_mfa(self.db, self.owner, code_at(secret, time.time()))
        for order, (identity, name) in enumerate((('first','South Rack'), ('second','North Rack'))):
            self.db.execute('INSERT INTO inventory_racks VALUES (?,?,?)',
                            (identity, json.dumps(dict(id=identity, name=name)), order))
        for order, (identity, name, kind, rack) in enumerate((
                ('switch', 'Willow Switch', 'Switch', 'first'),
                ('camera', 'Alder Camera', 'IP Camera', None),
                ('ups', 'Birch UPS', 'UPS', 'second'),
                ('empty', 'Hazel Switch', 'Switch', 'first'))):
            record = dict(id=identity, name=name, type=kind, rackId=rack)
            if kind == 'UPS':
                record['typeDetails'] = {'powerOutlets': 8}
            if identity == 'switch':
                record['typeDetails'] = {'powerInputCount': 1}
            self.db.execute('INSERT INTO inventory_devices VALUES (?,?,?,?,?)',
                            (identity, name, json.dumps(record), 0, order))
            self.db.execute('INSERT INTO inventory_batch1_devices VALUES (?,?)',
                            (identity, json.dumps({'portGroups': [{'id': 'ports', 'count': 8, 'firstPortNumber': 1}]})))
        self.db.execute('INSERT INTO inventory_rack_accessories VALUES (?,?,?,0)',
                        ('panel', 'second', json.dumps(dict(id='panel', rackId='second',
                                                           name='Alder Panel', type='patch', portCount=12))))
        self.db.commit()

    def actor(self, username, rights):
        identity = create_user(self.db, self.owner, username, 'Fictional password')
        self.db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',
                        (new_secret(), identity))
        self.db.executemany('INSERT INTO account_permission_overrides VALUES (?,?,?)',
                            [(identity, section, level) for section, level in rights.items()])
        self.db.commit()
        return identity

    def cable(self, first, second, **kwargs):
        return save_network_cable(self.db, self.owner, endpoint_a=first, endpoint_b=second,
                                  validate_power=validate_power_cycles, **kwargs)

    def test_same_rack_unracked_and_no_links_require_no_review(self):
        self.cable(endpoint('switch'), endpoint('camera'))
        self.assertIsNone(project_rack_connection_review(self.db, self.owner, 'switch', 'first'))
        self.assertIsNone(project_rack_connection_review(self.db, self.owner, 'camera', 'first'))
        self.assertIsNone(project_rack_connection_review(self.db, self.owner, 'empty', 'second'))

    def test_proposed_move_projects_network_power_and_poe_without_mutation(self):
        patch = dict(kind='patch', accessoryId='panel', position=3)
        self.cable(endpoint('switch', 2), patch, poe_source='a')
        self.cable(patch, endpoint('camera', 5))
        save_power_connection(self.db, self.owner, dict(
            id='feed', inputDeviceId='switch', inputAccessoryId=None, inputNumber=1,
            sourceDeviceId='ups', sourceAccessoryId=None, sourceLocationId=None,
            sourceSocketId=None, outletNumber=7))
        before = list(self.db.iterdump())
        result = project_rack_connection_review(self.db, self.owner, 'switch', 'second')
        self.assertEqual(result['device']['name'], 'Willow Switch')
        self.assertEqual(result['currentRack']['name'], 'South Rack')
        self.assertEqual(result['destinationRack']['name'], 'North Rack')
        self.assertEqual(result['networkConnections'], [dict(localPort='Port 2', remoteEquipment='Alder Panel',
                                                            remoteRack='North Rack', remoteLocation=None,
                                                            remotePort='Port 3')])
        power = {row['kind']: row for row in result['powerConnections']}
        self.assertEqual(power['Feed']['localInput'], 1)
        self.assertEqual(power['Feed']['remoteOutlet'], 7)
        self.assertEqual(power['Feed']['remoteEquipment'], 'Birch UPS')
        self.assertEqual(power['PoE Supply']['localPort'], 'Port 2')
        self.assertEqual(power['PoE Supply']['remoteEquipment'], 'Alder Camera')
        self.assertEqual(power['PoE Supply']['remotePort'], 'Port 5')
        self.assertEqual(list(self.db.iterdump()), before)
        self.assertFalse(self.db.in_transaction)

    def test_permission_gate_and_hidden_connections_do_not_disclose_relationships(self):
        self.cable(endpoint('switch'), endpoint('camera'), poe_source='a')
        restricted = self.actor('rack-editor', {'Racks': 'edit'})
        self.assertIsNone(project_rack_connection_review(self.db, restricted, 'switch', 'second'))
        self.assertIsNone(project_rack_connection_review(self.db, restricted, 'nonexistent', 'second'))
        unprivileged = self.actor('rack-reader', {'Racks': 'read', 'Devices': 'read'})
        with self.assertRaises(PermissionError):
            project_rack_connection_review(self.db, unprivileged, 'switch', 'second')

    def test_visible_review_revision_is_rechecked_before_saving(self):
        before, proposed = {'id': 'switch', 'rackId': 'first'}, {'rackId': 'second'}
        require_rack_connection_review(self.db, self.owner, before, proposed, None)
        self.cable(endpoint('switch'), endpoint('camera'))
        with self.assertRaises(StaleRackConnectionReview):
            require_rack_connection_review(self.db, self.owner, before, proposed, None)
        preview = rack_connection_review(self.db, self.owner, 'switch', 'second')
        self.assertEqual(len(preview['revision']), 64)
        require_rack_connection_review(self.db, self.owner, before, proposed, preview['revision'])
        # A newly documented visible route changes the decision the user reviewed.
        self.cable(endpoint('switch', 2), endpoint('camera', 2))
        with self.assertRaises(StaleRackConnectionReview):
            require_rack_connection_review(self.db, self.owner, before, proposed, preview['revision'])
        restricted = self.actor('limited-rack-editor', {'Racks': 'edit'})
        self.assertEqual(rack_connection_review(self.db, restricted, 'switch', 'second'),
                         {'review': None, 'revision': None})
        require_rack_connection_review(self.db, restricted, before, proposed, None)

    def test_uses_an_existing_transaction_without_ending_it(self):
        self.db.execute('BEGIN IMMEDIATE')
        self.addCleanup(self.db.rollback)
        self.assertIsNone(project_rack_connection_review(self.db, self.owner, 'empty', 'second'))
        self.assertTrue(self.db.in_transaction)


if __name__ == '__main__':
    unittest.main()
