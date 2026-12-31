"""Check live accessory edits separately from placement rules shared with imports."""
import math
from .normalisation import published_number as _number
from .device_placement import placement_kind, validate_device_placement
from .shelf_associations import validate_device_shelf_association

ACCESSORY_TYPES = frozenset((
    "blank", "patch", "brush", "cable", "shelf", "pdu_horizontal",
    "ventilation", "fan_tray", "environmental_sensor",
    "pdu_vertical", "cable_vertical",
))
VERTICAL_TYPES = frozenset(("pdu_vertical", "cable_vertical"))


def _integer(value):
    number = _number(value)
    return math.isfinite(number) and number.is_integer()


def _label(record, prefix):
    return prefix + " " + str(record.get("name") or record.get("id") or "(unnamed)")


def validate_accessory_edit(record, previous):
    """Apply today's choices only to new or changed specifications."""
    def unchanged(field):
        return (previous is not None and type(record.get(field)) is type(previous.get(field))
                and record.get(field) == previous.get(field))

    kind = record.get('type')
    if kind not in VERTICAL_TYPES:
        height = record.get('heightU')
        if not unchanged('heightU') or previous.get('type') in VERTICAL_TYPES:
            if type(height) is not int or not 1 <= height <= 12:
                raise ValueError('Enter a whole horizontal accessory height from 1 to 12 U.')
    ports = record.get('portCount')
    if unchanged('portCount') and kind == previous.get('type'):
        return
    if kind == 'patch':
        if type(ports) is not int or ports not in (12, 24, 48):
            raise ValueError('Choose 12, 24 or 48 patch panel ports.')
    elif ports is not None:
        raise ValueError('Only a patch panel can have a patch panel port count.')


def find_rack_import_conflicts(candidate):
    """Return source-compatible conflict messages without mutating candidate."""
    issues = []
    occupied = {}
    ids = set()
    racks = {rack["id"]: rack for rack in candidate["racks"]}

    def place(label, rack_id, face, start, height, rail):
        rack = racks.get(rack_id)
        if rack is None:
            issues.append(label + " references a missing rack.")
            return
        limit = _number(rack.get("heightU"))
        if (not _integer(rack.get("heightU")) or limit < 1 or
                not _integer(start) or not _integer(height) or
                _number(height) < 1 or _number(start) < 1 or
                _number(start) + _number(height) - 1 > limit):
            issues.append(label + " has an invalid rack U position.")
            return
        if face not in ("front", "rear"):
            issues.append(label + " has an invalid rack face.")
            return
        key = (rack_id, face, rail)
        positions = occupied.setdefault(key, [])
        start_number = _number(start)
        end = start_number + _number(height) - 1
        collision = next((p for p in positions
                          if start_number <= p[1] and end >= p[0]), None)
        if collision:
            issues.append(label + " overlaps " + collision[2] + ".")
        positions.append((start_number, end, label))

    for device in candidate["devices"]:
        try:
            validate_device_placement(device)
            if validate_device_shelf_association(device, candidate):
                continue
        except ValueError as error:
            issues.append(str(error))
            continue
        if not device.get("rackId"):
            continue
        place(_label(device, "Device"), device["rackId"],
              device.get("face") or "front", device.get("rackUStart"),
              device.get("rackUHeight"), "rail-" + device["rackSide"] if placement_kind(device) == "vertical" else "horizontal")

    accessories = candidate.get("rackAccessories", [])
    for accessory in accessories if isinstance(accessories, list) else []:
        if not isinstance(accessory, dict):
            issues.append("Backup contains an invalid rack accessory record.")
            continue
        label = _label(accessory, "Accessory")
        identifier = accessory.get("id")
        if not identifier or identifier in ids:
            issues.append(label + " has a missing or duplicate ID.")
        ids.add(identifier)
        kind = accessory.get("type")
        if kind not in ACCESSORY_TYPES:
            issues.append(label + " has an unsupported accessory type.")
            continue
        count = accessory.get("pduOutletCount")
        if count is not None and (kind not in ("pdu_vertical", "pdu_horizontal") or type(count) is not int or not 1 <= count <= 9007199254740991):
            issues.append(label + " has an invalid number of power outlets.")
            continue
        vertical = kind in VERTICAL_TYPES
        if vertical and accessory.get("side") not in ("left", "right"):
            issues.append(label + " has an invalid side rail.")
            continue
        place(label, accessory.get("rackId"), accessory.get("face"),
              accessory.get("startU"), accessory.get("heightU"),
              "rail-" + accessory["side"] if vertical else "horizontal")
    return issues
