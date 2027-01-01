"""Keep physical links and logical membership separate from legacy inventory JSON."""
import json
from collections import defaultdict

from .normalisation_validation import _number

# Child tables come first so Clean Start can use the same list.
TABLES = ('port_tags', 'port_memberships', 'subnet_vlans', 'vlan_definitions', 'equipment_dependencies',
          'physical_links', 'connection_points', 'socket_locations')

DDL = """
CREATE TABLE socket_locations (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE CHECK(length(trim(name))>0)
);
CREATE TABLE connection_points (
    id TEXT PRIMARY KEY NOT NULL,
    device TEXT REFERENCES inventory_devices(id),
    accessory TEXT REFERENCES inventory_rack_accessories(id),
    location TEXT REFERENCES socket_locations(id),
    kind TEXT NOT NULL CHECK(kind IN ('network','powerInput','powerOutput','poeOut','wallPower','wallNetwork')),
    slot TEXT NOT NULL,
    label TEXT NOT NULL,
    CHECK((device IS NOT NULL)+(accessory IS NOT NULL)+(location IS NOT NULL)=1),
    CHECK((location IS NOT NULL)=(kind IN ('wallPower','wallNetwork'))),
    UNIQUE(device,kind,slot), UNIQUE(accessory,kind,slot), UNIQUE(location,kind,slot)
);
CREATE TABLE physical_links (
    id TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('network','power')),
    source TEXT NOT NULL REFERENCES connection_points(id),
    target TEXT NOT NULL REFERENCES connection_points(id),
    poe INTEGER NOT NULL CHECK(poe IN (0,1) AND (poe=0 OR kind='network')),
    CHECK(source<>target)
);
CREATE INDEX physical_sources ON physical_links(source);
CREATE INDEX physical_targets ON physical_links(target);
CREATE UNIQUE INDEX cable_pair ON physical_links(min(source,target),max(source,target)) WHERE kind='network';
CREATE TABLE equipment_dependencies (
    id TEXT PRIMARY KEY NOT NULL,
    device TEXT NOT NULL REFERENCES inventory_devices(id),
    provider TEXT NOT NULL REFERENCES inventory_devices(id),
    category TEXT NOT NULL,
    notes TEXT NOT NULL,
    UNIQUE(device,provider,category),
    CHECK(device<>provider)
);
CREATE INDEX dependency_providers ON equipment_dependencies(provider);
CREATE TABLE vlan_definitions (vlan TEXT PRIMARY KEY NOT NULL REFERENCES inventory_vlans(id) ON DELETE CASCADE);
CREATE TABLE subnet_vlans (
    subnet TEXT PRIMARY KEY NOT NULL REFERENCES inventory_subnets(id) ON DELETE CASCADE,
    vlan TEXT NOT NULL REFERENCES inventory_vlans(id)
);
CREATE INDEX vlan_networks ON subnet_vlans(vlan);
CREATE TABLE port_memberships (
    point TEXT PRIMARY KEY NOT NULL REFERENCES connection_points(id),
    native TEXT REFERENCES inventory_vlans(id),
    native_none INTEGER NOT NULL CHECK(native_none IN (0,1) AND (native_none=0 OR native IS NULL)),
    tagged_none INTEGER NOT NULL CHECK(tagged_none IN (0,1))
);
CREATE INDEX native_members ON port_memberships(native);
CREATE TABLE port_tags (
    point TEXT NOT NULL REFERENCES port_memberships(point) ON DELETE CASCADE,
    vlan TEXT NOT NULL REFERENCES inventory_vlans(id),
    PRIMARY KEY(point,vlan)
);
CREATE INDEX tagged_members ON port_tags(vlan)
"""


def scope_key(record, field):
    value = record.get(field)
    if value not in (None, '') and record.get('kind') != 'container':
        return record.get('parentId') or '', _number(value)


def migrate_infrastructure(connection):
    for statement in DDL.split(';'):
        connection.execute(statement)
    adopt_subnet_vlans(connection)


def adopt_subnet_vlans(connection):
    """Use the same strict rules on upgrade and on a reviewed legacy import."""
    # A matching number alone cannot resolve a historical scope or a collision.
    catalogues = defaultdict(list)
    networks = defaultdict(list)
    for table, field, index in (('inventory_vlans', 'vlanId', catalogues),
                                ('inventory_subnets', 'vlan', networks)):
        for identity, raw in connection.execute(f'SELECT id,record_json FROM {table}'):
            key = scope_key(json.loads(raw), field)
            if key:
                index[key].append(identity)
    for key, records in catalogues.items():
        if key[0] or (len(networks[key]) == 1 and len(records) == 1):
            connection.executemany('INSERT INTO vlan_definitions VALUES(?)', [(item,) for item in records])
    for key, identities in networks.items():
        if len(identities) == 1 and len(catalogues[key]) == 1 and 1 <= key[1] <= 4094:
            connection.execute('INSERT INTO subnet_vlans VALUES(?,?)', (identities[0], catalogues[key][0]))


def validate_infrastructure_storage(connection):
    # Wall socket names can also be "management". Only equipment uses this
    # reserved identity, and it cannot carry a VLAN assignment or supply power.
    if connection.execute("""SELECT 1 FROM connection_points p
            WHERE p.location IS NULL AND p.slot='management' AND (
                p.device IS NULL OR p.kind<>'network' OR p.label<>''
                OR NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=41)
                OR EXISTS (SELECT 1 FROM port_memberships WHERE point=p.id)
                OR EXISTS (SELECT 1 FROM physical_links WHERE (source=p.id OR target=p.id)
                           AND (poe OR kind<>'network'))
                OR (SELECT count(*) FROM physical_links WHERE source=p.id OR target=p.id)<>1)
            LIMIT 1""").fetchone():
        raise RuntimeError('Review the saved management connection.')
    for table in TABLES:
        if connection.execute(f'PRAGMA foreign_key_check({table})').fetchone():
            raise RuntimeError('A connection refers to a missing inventory record.')
    if connection.execute("""SELECT 1 FROM port_tags t JOIN port_memberships m USING(point)
                             WHERE t.vlan=m.native OR m.tagged_none=1 LIMIT 1""").fetchone():
        raise RuntimeError('Inconsistent port VLAN membership.')


def has_infrastructure(connection):
    return connection.execute('SELECT 1 FROM schema_migrations WHERE version=40').fetchone() is not None
