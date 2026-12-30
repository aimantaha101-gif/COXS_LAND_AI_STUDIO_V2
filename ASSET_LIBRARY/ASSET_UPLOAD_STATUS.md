# COX'S LAND — Asset Upload Status

- Target repository: `aimantaha101-gif/COXS_LAND_AI_STUDIO_V2`, branch `main`, directory `ASSET_LIBRARY/`
- Original files: 75 ZIP files
- Total original size: 3,062,525,698 bytes (2,920.6 MiB / 3.06 GB)
- Part files prepared: 37 (`ASSET_PART_001` … `ASSET_PART_037`), each ≤ 100 MB
- Git LFS: NOT used — the available GitHub connector tooling does not
  support Git LFS, and its file-push path accepts only UTF-8 text
  snapshots up to 16 MiB total. Normal git parts under 100 MB were
  prepared instead, as instructed.
- Successful uploads to `ASSET_LIBRARY/`: the text files
  `README.md`, `UPLOAD_MANIFEST.md`, `ASSET_UPLOAD_STATUS.md`.
- Remaining / blocked: 37 binary part files, about 2.92 GiB.
  Attempted push of `ASSET_PART_001.zip` (98,559,832 bytes) was
  rejected by the connector before writing:
  "snapshot file `ASSET_LIBRARY/ASSET_PART_001.zip` exceeds the
  connector limit of 16777216 bytes". The connector also rejects
  non-UTF-8 (binary) content. No binary part has been uploaded yet;
  nothing was partially or silently uploaded.
- To finish: upload the 37 part files with a real git client
  (`git add ASSET_LIBRARY/ASSET_PART_* && git commit && git push`,
  each file < 100 MB so plain git accepts them), or drag-and-drop
  them into `ASSET_LIBRARY/` on github.com (web upload limit
  100 MB per file), or use Git LFS from a local checkout.
- Note: an earlier instruction briefly created `assets_library_parts/`
  containing only 9 text files (README/MANIFEST/join instructions,
  no binaries) in commit 35fd504327d4cfdf8d1817e5ac43a10835cd3d31.
  It was left in place (delete-nothing rule); `ASSET_LIBRARY/` is
  the canonical location per the updated spec.
- Nothing existing was deleted or modified; game code, other
  branches and projects were not touched.
