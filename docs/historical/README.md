# Caffoot Lite — Historical Documentation

This directory preserves version-specific release material and completed website-release planning for reference. **Historical records do not authorise new development or release work.** The [v2.3.4 release notes](release-notes/Release-Notes-v2.3.4.md) describe the release published on 1 January 2027. Check [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases) for availability.

## Archived Materials

**Release acceptance records:** Retain version-specific handovers required by published release documentation and release preflight. They are historical records, never permission to restart completed tasks. See the [v2.3.4 acceptance record](development-handovers/v2.3.4.md), [v2.3.3 acceptance record](development-handovers/v2.3.3.md), [v2.3.2 acceptance record](development-handovers/v2.3.2.md) and the [v2.3.1 acceptance record](development-handovers/v2.3.1.md). Use Git history for other completed development material.

- [Release Notes](release-notes/) — version history, including earlier releases and v2.2.1 preparation notes; the original release-preparation wording is preserved inside the records.
- [Complete v2.1 Feature Guides](features-and-instructions/v2.1/README.md) — all eight original guides, with their existing screenshot paths retained.
- [Published v2.1 installation guide](installation/INSTALLATION-v2.1.md) — original claims retained, with links corrected for this location.
- [Previous Portainer Examples](portainer/) — older, published version-specific installation stacks. The [published v2.1 Portainer example](portainer/portainer-v2.1.yaml) is archived here.

When a newer version is prepared for release, keep its Portainer YAML in the repository root and move the superseded version's YAML into this historical folder. Do not remove existing users' referenced files or alter their data volume mappings. Moving a file in `main` does not change previously published Git tags, releases or Docker images.

The [root README](../../README.md) and [root installation page](../../INSTALLATION.md) identify v2.3.4 and preserve earlier version records, including the [v2.3.3 installation guide](../how-tos/features-and-instructions/v2.3.3/Installation.md) and [v2.3.3 Portainer stack](portainer/portainer-v2.3.3.yaml), the [v2.3.2 installation guide](../how-tos/features-and-instructions/v2.3.2/Installation.md) and [v2.3.2 Portainer stack](portainer/portainer-v2.3.2.yaml), the [v2.3.1 installation guide](../how-tos/features-and-instructions/v2.3.1/Installation.md) and [v2.3.1 Portainer stack](portainer/portainer-v2.3.1.yaml). Earlier guidance includes the [v2.2.2 installation guide](../how-tos/features-and-instructions/v2.2.2/Installation.md), [v2.2.2 Portainer stack](portainer/portainer-v2.2.2.yaml), [v2.2.1 installation archive](installation/INSTALLATION-v2.2.1.md), [v2.2.1 Portainer stack](portainer/portainer-v2.2.1.yaml) and [v2.2 installation archive](installation/INSTALLATION-v2.2.md).

Earlier standalone and Docker releases remain accessible through [GitHub Releases](https://github.com/Caffoot/Caffoot-Lite/releases).
