# COX'S LAND — Asset Archive Layout & Transfer Status

**Repository:** `COXS_LAND_AI_STUDIO_V2`  
**Updated:** 2026-12-30  
**Purpose:** Make the six supplied large archive parts easy to identify, preserve, and restore.

## 1. Source-file map

Keep the original source names recorded below. The numbered folder names provide a clean order without changing the source filenames.

| Order | Source filename | Size (bytes) | Suggested repository location |
|---|---|---:|---|
| 01 | `COXS_LAND_ASSETS_part01.zip` | 218,103,808 | `Assets/Original_Archives/Part_01/` |
| 02 | `COXS_LAND_ASSETS_part02.zip` | 239,075,328 | `Assets/Original_Archives/Part_02/` |
| 03 | `COXS_LAND_ASSETS_part03.zip` | 240,156,672 | `Assets/Original_Archives/Part_03/` |
| 04 | `Part 04.zip` | 291,536,896 | `Assets/Original_Archives/Part_04/` |
| 05 | `Part 05.zip` | 294,420,480 | `Assets/Original_Archives/Part_05/` |
| 06 | `Part 06.zip` | 206,929,920 | `Assets/Original_Archives/Part_06/` |

## 2. Recommended folder layout

```text
Assets/
├── Original_Archives/
│   ├── Part_01/  (COXS_LAND_ASSETS_part01.zip)
│   ├── Part_02/  (COXS_LAND_ASSETS_part02.zip)
│   ├── Part_03/  (COXS_LAND_ASSETS_part03.zip)
│   ├── Part_04/  (Part 04.zip)
│   ├── Part_05/  (Part 05.zip)
│   └── Part_06/  (Part 06.zip)
├── 3D_Models/
├── Vehicles/
│   ├── Cars/
│   ├── Trucks/
│   ├── Trains/
│   ├── Aircraft/
│   └── Boats/
├── Characters/
├── Weapons/
├── Military_Equipment/
├── Buildings/
├── Environment/
├── Props/
└── Other/

 docs/
 ├── ASSET_ARCHIVE_INVENTORY.md
 ├── ASSET_ARCHIVE_LAYOUT_AND_STATUS.md
 ├── ASSET_FILE_MANIFEST.csv
 ├── ASSET_CHECKSUMS.txt
 └── ASSET_RESTORE_GUIDE.md
```

The category folders are a proposed destination structure only. Do not move files into a category until the archive contents have been successfully read and identified.

## 3. Validation warning

A fresh check of the six files available in the working session found that each begins with a ZIP signature, but standard ZIP validation reports a missing end-of-central-directory record. This means they cannot currently be treated as six independently readable, complete ZIP archives. They may be split/incomplete archive pieces, or the supplied files may be truncated.

**Do not extract, rename, recompress, or split these source files yet.** First establish whether the six parts belong to one multi-part archive or are individually damaged. Preserve the exact bytes and filenames until that is resolved.

## 4. Safe handling plan

1. Preserve the six originals in the numbered `Original_Archives/Part_XX/` locations.
2. Determine the correct archive joining/restoration method from the original packaging format.
3. Validate the restored archive(s) and list every internal file.
4. Generate `ASSET_FILE_MANIFEST.csv` with columns: source part, internal path, file type, byte size, proposed category, validation status.
5. Generate SHA-256 checksums for every original part and every restored archive.
6. Only after validation, place identified assets in the category folders. Keep the original archive parts as an untouched source copy.
7. For GitHub storage, do not commit files over the normal GitHub per-file limit as ordinary Git blobs. Use an approved large-file storage route and verify a downloaded copy.

## 5. Status

- [x] Six source filenames and byte sizes recorded.
- [x] Clear numbered folder map documented.
- [x] Proposed category structure documented.
- [ ] Determine whether the six files are split pieces or incomplete archives.
- [ ] Restore and validate archive contents.
- [ ] Generate detailed file manifest and SHA-256 checksums.
- [ ] Transfer binary data to suitable storage.
- [ ] Verify the transferred data.

**Truthful status:** this document organizes the plan and identifies the six parts. It does not mean the six binary files have been uploaded to this GitHub repository.
