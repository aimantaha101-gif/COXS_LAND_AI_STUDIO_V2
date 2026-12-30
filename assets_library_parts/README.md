# COX'S LAND — Asset Library Parts

This folder contains ALL 75 original COX'S LAND 3D asset ZIP files
(total 2,920.6 MB), split so that every file here is under 100 MB
for GitHub.

## Contents

- `COXS_LAND_GITHUB_part01.zip` ... `COXS_LAND_GITHUB_part20.zip`
  20 part ZIPs (about 89-94 MB each) containing 68 original asset
  ZIPs, stored unchanged. Each part has a README.txt inside listing
  the original files it contains.
- `SPLIT_<name>/` folders (7 of them)
  The 7 original asset ZIPs that were individually over 100 MB,
  split into binary chunks (`.part001`, `.part002`, ...).
  Each folder has a `README_JOIN.txt` with the exact join command
  and SHA256 checksums.
- `MANIFEST.txt`
  Full list of every part/chunk, its size, and its contents.

## How to use

1. Download the part ZIP you need and unzip it to get the original
   asset ZIPs inside, unchanged.
2. For a split asset, download all chunks in its `SPLIT_<name>/`
   folder and join them back into one ZIP:
   - Linux/Mac: `cat <name>.zip.part* > <name>.zip`
   - Windows: see the `copy /b` command in `README_JOIN.txt`
   Verify the SHA256 in `README_JOIN.txt` after joining.

## Also in Google Drive

The same 75 assets are organized by category in Google Drive:
`COXS_LAND_ASSET_LIBRARY/` (vehicles, aircraft, characters,
weapons, buildings, nature, terrain, water, props, etc.), with the
master inventory spreadsheet in `00_MASTER_INDEX/`.
Documentation: `docs/ASSET_LIBRARY/` in this repository.
