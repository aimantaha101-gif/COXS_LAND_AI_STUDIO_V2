# COX'S LAND — Asset Archive Inventory

> Purpose: preserve a clear record of the six asset archive packages supplied for the COX'S LAND project.
>
> **Important status note (2026-12-30):** This document is an inventory/transfer record only. The six binary ZIP packages have **not** been uploaded into this repository. Do not treat this file as a backup of the assets.

## Source packages

| Package | Original filename | Previously inspected contents |
|---|---|---:|
| 01 | `COXS_LAND_ASSETS_part01.zip` | 15 entries |
| 02 | `COXS_LAND_ASSETS_part02.zip` | 4 entries |
| 03 | `COXS_LAND_ASSETS_part03.zip` | 5 entries |
| 04 | `Part 04.zip` | 8 entries |
| 05 | `Part 05.zip` | 11 entries |
| 06 | `Part 06.zip` | 32 entries |
| **Total** | **6 source archives** | **75 nested asset ZIP files + 6 README.txt files = 81 entries** |

The earlier archive inventory reported approximately 3.06 GB of uncompressed contents across these packages. Preserve each original archive unchanged; do not rename or recompress the source files.

## Intended repository organization

When the binary packages are transferred, use this structure:

```text
Assets/
  Original_Archives/
    Part_01/COXS_LAND_ASSETS_part01.zip
    Part_02/COXS_LAND_ASSETS_part02.zip
    Part_03/COXS_LAND_ASSETS_part03.zip
    Part_04/Part 04.zip
    Part_05/Part 05.zip
    Part_06/Part 06.zip
  3D_Models/
  Vehicles/
  Characters/
  Weapons/
  Military_Equipment/
  Buildings/
  Environment/
  Props/
  Other/
docs/
  ASSET_ARCHIVE_INVENTORY.md
  ASSET_FILE_MANIFEST.csv
  ASSET_RESTORE_GUIDE.md
  ASSET_CHECKSUMS.txt
```

## Transfer and integrity rules

1. Keep all six original archives intact as the source of truth.
2. Do not claim an asset is present until its binary file is uploaded and can be fetched back from GitHub.
3. For files larger than GitHub's normal per-file limit, use Git LFS or a suitable external object store/release workflow. If splitting is necessary, record exact part order, original filename, original byte size, and a SHA-256 checksum, plus clear reassembly instructions.
4. Generate the detailed CSV manifest and checksums from the actual archive contents during transfer.
5. Verify the uploaded files by downloading/fetching them and comparing checksums before marking the transfer complete.

## Current transfer checklist

- [x] Record the six source archive names.
- [x] Record the previously inspected entry counts (75 nested asset ZIPs and 6 README files).
- [ ] Upload all six original binary archives.
- [ ] Generate and upload the detailed file manifest.
- [ ] Upload checksums and restore instructions.
- [ ] Verify every uploaded binary file against its source checksum.

**Current result:** inventory recorded; binary asset transfer remains pending.
