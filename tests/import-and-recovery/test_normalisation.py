"""Check how imported inventory records are normalised, validated and reconciled."""
import copy
import unittest

from backend.normalisation import normalise_published_fields
from backend.normalisation_addresses import validate_normalisation_addresses
from backend.normalisation_pipeline import normalise_detached_v133_state
from backend.normalisation_validation import (
    validate_normalisation_devices, validate_normalisation_vlans,
)


def inventory_state():
    return {
        "devices": [{"id": "d", "name": "Workstation", "type": "Custom Type",
                     "location": "Blank", "historical": {"notes": "retain"}}],
        "subnets": [], "vlans": [], "racks": [],
        "ipAllocations": {}, "stateVersion": 1,
        "hardwareSeedPreferences": {"retained": True},
    }


def normalise(data):
    return normalise_published_fields(data, ["Desktop"], ["Office"])


class NormalisationTests(unittest.TestCase):
    def test_managed_types_and_locations(self):
        result = normalise(inventory_state())
        self.assertEqual(result["deviceTypes"], [
            "Desktop", "Custom Type", "Layer 3 Switch", "Wireless LAN Controller",
        ])
        self.assertEqual(result["deviceLocations"], ["Office", "Unknown"])
        self.assertEqual(result["devices"][0]["location"], "Unknown")
        self.assertEqual(result["stateVersion"], 3)

    def test_historical_fields_and_original_preserved(self):
        source = inventory_state()
        before = copy.deepcopy(source)
        result = normalise(source)
        self.assertEqual(source, before)
        self.assertEqual(result["devices"][0]["historical"], {"notes": "retain"})
        self.assertEqual(result["hardwareSeedPreferences"], {"retained": True})

    def test_legacy_rack_location(self):
        source = inventory_state()
        source["devices"][0].update({
            "location": "Racked", "mountType": "Rack Mounted", "rackId": "r",
        })
        result = normalise(source)
        self.assertEqual(result["devices"][0]["location"], "Unknown")

    def test_legacy_accessory_identifiers(self):
        source = inventory_state()
        source["rackAccessories"] = [
            {"id": "a", "type": "fan"}, {"id": "b", "type": "pdu"},
            {"id": "c", "type": "vent"}, {"id": "d", "type": "unknown"},
        ]
        self.assertEqual([x["type"] for x in normalise(source)["rackAccessories"]],
                         ["fan_tray", "pdu_horizontal", "ventilation", "unknown"])

    def test_managed_lists_deduplicated(self):
        source = inventory_state()
        source["deviceTypes"] = ["Custom Type", "Custom Type"]
        source["deviceLocations"] = ["Blank", "Racked", "Office", "Office"]
        result = normalise(source)
        self.assertEqual(result["deviceTypes"].count("Custom Type"), 1)
        self.assertEqual(result["deviceLocations"], ["Office", "Unknown"])

    def test_invalid_collection_is_rejected(self):
        source = inventory_state()
        source["vlans"] = None
        with self.assertRaisesRegex(ValueError, "valid vlans array"):
            normalise(source)

    def test_invalid_device_is_rejected(self):
        source = inventory_state()
        source["devices"] = [None]
        with self.assertRaisesRegex(ValueError, "Invalid device in migration"):
            normalise(source)

    def test_optional_graphics_fallback(self):
        source = inventory_state()
        source["deviceTypeGraphics"] = []
        self.assertEqual(normalise(source)["deviceTypeGraphics"], {})


def address_candidate():
    return {
        "devices": [{"id": "d1", "name": "A", "primaryIp": "192.168.4.10"}],
        "subnets": [{"cidr": "192.168.4.0/24"}],
        "ipAllocations": {
            "192.168.4.10": {"deviceId": "d1", "status": "Assigned", "notes": "keep"}
        },
    }


class NormalisationAddressesTests(unittest.TestCase):
    def test_valid_addresses(self):
        validate_normalisation_addresses(address_candidate())

    def test_duplicate_primary_ip(self):
        state = address_candidate()
        state["devices"].append({"id": "d2", "name": "B", "primaryIp": "192.168.4.10"})
        with self.assertRaisesRegex(ValueError, "Duplicate primary IP"):
            validate_normalisation_addresses(state)

    def test_primary_ip_outside_subnet(self):
        state = address_candidate()
        state["devices"][0]["primaryIp"] = "192.168.8.10"
        with self.assertRaisesRegex(ValueError, "does not belong to an existing subnet"):
            validate_normalisation_addresses(state)

    def test_allocation_outside_subnet(self):
        state = address_candidate()
        state["ipAllocations"]["192.168.8.10"] = {"status": "Available"}
        with self.assertRaisesRegex(ValueError, "does not belong to any configured subnet"):
            validate_normalisation_addresses(state)

    def test_invalid_allocation_address(self):
        state = address_candidate()
        state["ipAllocations"]["bad"] = {"status": "Available"}
        with self.assertRaisesRegex(ValueError, "Invalid IP allocation record"):
            validate_normalisation_addresses(state)

    def test_invalid_allocation_value(self):
        state = address_candidate()
        state["ipAllocations"]["192.168.4.11"] = None
        with self.assertRaisesRegex(ValueError, "Invalid IP allocation record"):
            validate_normalisation_addresses(state)

    def test_missing_device_reference_rejected_before_repair(self):
        state = address_candidate()
        state["ipAllocations"]["192.168.4.11"] = {
            "status": "Assigned", "deviceId": "missing",
        }
        with self.assertRaisesRegex(ValueError, "references missing device"):
            validate_normalisation_addresses(state)

    def test_stale_existing_device_link_left_for_reconciliation(self):
        state = address_candidate()
        state["ipAllocations"]["192.168.4.11"] = {
            "status": "Assigned", "deviceId": "d1", "notes": "retain",
        }
        validate_normalisation_addresses(state)
        self.assertEqual(state["ipAllocations"]["192.168.4.11"]["deviceId"], "d1")

    def test_unallocated_address_allowed(self):
        state = address_candidate()
        state["ipAllocations"] = {}
        validate_normalisation_addresses(state)

    def test_network_and_broadcast_not_usable(self):
        state = address_candidate()
        state["devices"][0]["primaryIp"] = "192.168.4.0"
        with self.assertRaisesRegex(ValueError, "does not belong"):
            validate_normalisation_addresses(state)


def pipeline_state():
    return {
        "subnets": [{
            "id": "s", "name": "Office", "cidr": "192.168.4.0/24",
            "gateway": "192.168.4.1", "vlan": 20,
        }],
        "vlans": [{"id": "v", "name": "Office", "vlanId": 20}],
        "racks": [],
        "devices": [{
            "id": "d", "name": "Laptop", "type": "Laptop",
            "location": "Blank", "primaryIp": "192.168.4.10",
            "history": [{"action": "preserved"}],
        }],
        "ipAllocations": {
            "192.168.4.10": {
                "deviceId": "d", "status": "Available",
                "hostname": "Old", "notes": "keep",
            }
        },
        "hardwareSeedPreferences": {"keep": True},
    }


class NormalisationPipelineTests(unittest.TestCase):
    def test_full_valid_candidate_preserves_and_repairs(self):
        source = pipeline_state()
        before = copy.deepcopy(source)
        result = normalise_detached_v133_state(source)
        self.assertEqual(source, before)
        self.assertEqual(result["stateVersion"], 3)
        self.assertEqual(result["devices"][0]["location"], "Unknown")
        self.assertEqual(result["devices"][0]["history"], [{"action": "preserved"}])
        self.assertEqual(result["hardwareSeedPreferences"], {"keep": True})
        self.assertEqual(result["ipAllocations"]["192.168.4.10"]["notes"], "keep")
        self.assertEqual(result["ipAllocations"]["192.168.4.10"]["status"], "Assigned")
        self.assertEqual(result["ipAllocations"]["192.168.4.10"]["hostname"], "Laptop")

    def test_missing_required_array_not_hidden_by_defaults(self):
        source = pipeline_state()
        del source["vlans"]
        with self.assertRaisesRegex(ValueError, "valid vlans array"):
            normalise_detached_v133_state(source)

    def test_missing_ipam_not_hidden_by_defaults(self):
        source = pipeline_state()
        del source["ipAllocations"]
        with self.assertRaisesRegex(ValueError, "valid ipAllocations object"):
            normalise_detached_v133_state(source)

    def test_subnet_validation_before_vlan_validation(self):
        source = pipeline_state()
        source["subnets"][0]["cidr"] = "not-cidr"
        source["vlans"][0]["vlanId"] = 9999
        with self.assertRaisesRegex(ValueError, "Every subnet must have"):
            normalise_detached_v133_state(source)

    def test_vlan_validation_before_device_validation(self):
        source = pipeline_state()
        source["vlans"][0]["vlanId"] = 9999
        source["devices"][0]["name"] = ""
        with self.assertRaisesRegex(ValueError, "Invalid VLAN ID"):
            normalise_detached_v133_state(source)

    def test_device_validation_before_ipam_repair(self):
        source = pipeline_state()
        source["devices"][0]["primaryIp"] = "invalid"
        before = copy.deepcopy(source)
        with self.assertRaisesRegex(ValueError, "Invalid primary IP"):
            normalise_detached_v133_state(source)
        self.assertEqual(source, before)

    def test_missing_device_ipam_link_rejected_before_repair(self):
        source = pipeline_state()
        source["ipAllocations"]["192.168.4.10"]["deviceId"] = "missing"
        with self.assertRaisesRegex(ValueError, "references missing device"):
            normalise_detached_v133_state(source)

    def test_missing_allocation_created_after_validation(self):
        source = pipeline_state()
        source["ipAllocations"] = {}
        result = normalise_detached_v133_state(source)
        self.assertEqual(result["ipAllocations"]["192.168.4.10"]["deviceId"], "d")

    def test_rejects_unrelated_overlapping_subnets(self):
        source = pipeline_state()
        source["subnets"].append({
            "id": "s2", "name": "Other", "cidr": "192.168.4.0/25",
            "gateway": "192.168.4.2", "vlan": 21,
        })
        with self.assertRaisesRegex(ValueError, "Every subnet must have|Overlapping"):
            normalise_detached_v133_state(source)

    def test_default_managed_values_come_from_published_source(self):
        result = normalise_detached_v133_state(pipeline_state())
        self.assertIn("Server - Physical", result["deviceTypes"])
        self.assertEqual(result["deviceLocations"], ["Unknown"])
        self.assertEqual(result["serverFunctions"], [])
        self.assertFalse(result["managedOptionsCleared"])


def record_candidate():
    return {"vlans": [{"id": "v", "name": "Office", "vlanId": 20}],
            "devices": [{"id": "d", "name": "Router", "type": "Router",
                         "mountType": "Desktop", "location": "Office"}],
            "racks": [{"id": "r", "name": "Rack", "heightU": 12}]}


class NormalisationValidationTests(unittest.TestCase):
    def test_valid_records(self):
        state = record_candidate()
        validate_normalisation_vlans(state)
        validate_normalisation_devices(state)

    def test_duplicate_vlan_id(self):
        state = record_candidate()
        state["vlans"].append({"id": "v", "name": "Other", "vlanId": 21})
        with self.assertRaisesRegex(ValueError, "Duplicate VLAN ID"):
            validate_normalisation_vlans(state)

    def test_duplicate_vlan_number_same_parent(self):
        state = record_candidate()
        state["vlans"].append({"id": "v2", "name": "Other", "vlanId": "20"})
        with self.assertRaisesRegex(ValueError, "Duplicate VLAN number"):
            validate_normalisation_vlans(state)

    def test_same_vlan_number_different_parent_allowed(self):
        state = record_candidate()
        state["vlans"][0]["parentId"] = "a"
        state["vlans"].append({"id": "v2", "name": "Other",
                               "vlanId": 20, "parentId": "b"})
        validate_normalisation_vlans(state)

    def test_invalid_vlan_range(self):
        state = record_candidate()
        state["vlans"][0]["vlanId"] = 4095
        with self.assertRaisesRegex(ValueError, "Invalid VLAN ID"):
            validate_normalisation_vlans(state)

    def test_duplicate_device_id(self):
        state = record_candidate()
        state["devices"].append(dict(state["devices"][0]))
        with self.assertRaisesRegex(ValueError, "Duplicate device ID"):
            validate_normalisation_devices(state)

    def test_rack_assignment_requires_rack_mount(self):
        state = record_candidate()
        state["devices"][0]["rackId"] = "r"
        with self.assertRaisesRegex(ValueError, "not Rack Mounted"):
            validate_normalisation_devices(state)

    def test_valid_rack_position(self):
        state = record_candidate()
        state["devices"][0].update({
            "rackId": "r", "mountType": "Rack Mounted", "rackUStart": 3,
            "rackUHeight": 2, "rackUEnd": 4, "face": "rear",
        })
        validate_normalisation_devices(state)

    def test_rack_end_inconsistent(self):
        state = record_candidate()
        state["devices"][0].update({
            "rackId": "r", "mountType": "Rack Mounted", "rackUStart": 3,
            "rackUHeight": 2, "rackUEnd": 5,
        })
        with self.assertRaisesRegex(ValueError, "Rack end U"):
            validate_normalisation_devices(state)

    def test_rack_capacity(self):
        state = record_candidate()
        state["devices"][0].update({
            "rackId": "r", "mountType": "Rack Mounted", "rackUStart": 12,
            "rackUHeight": 2, "rackUEnd": 13,
        })
        with self.assertRaisesRegex(ValueError, "exceeds rack capacity"):
            validate_normalisation_devices(state)

    def test_invalid_primary_ip(self):
        state = record_candidate()
        state["devices"][0]["primaryIp"] = "not-an-ip"
        with self.assertRaisesRegex(ValueError, "Invalid primary IP"):
            validate_normalisation_devices(state)


if __name__ == "__main__":
    unittest.main()
