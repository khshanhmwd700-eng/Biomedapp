# BIOMEDAPP starter kit assets used in this preview

These three visual-only glTF 2.0 binaries come byte-for-byte from BIOMEDAPP-Hospital-3D-Kit.zip, version 1.0, supplied for BIOMEDAPP. The kit manifest describes them as original, generic models made for this project from geometric shapes, not branded devices or clinical or manufacturer specifications. The runtime adds pose, room collision clearance, and selectable highlighted parts; it does not modify the GLB files.

| File | Bytes | Triangles (kit manifest) | SHA-256 |
| --- | ---: | ---: | --- |
| operating-lamp.glb | 72960 | 1736 | c6755aefa24759adf858fba2da3cea321b5c543fed0e7715e2aa85c5acf3686e |
| microscope.glb | 99012 | 1924 | 8b0c9ece0faeec622ba34ec1b067331d1e09ce17f48b626b91b300b3f03f85ac |
| dialysis-machine.glb | 256316 | 5980 | b647efc77436c1cf9f29ee608d93862cc2c9aee35efdf083cbb17278d66bab17 |

Three.js addons GLTFLoader and BufferGeometryUtils are from the exact Three.js 0.160.0 package, covered by the bundled MIT license in vendor/three/LICENSE.txt. The only vendor source edit is replacing the bare module import with the local Three.js path; all assets and dependencies are local. No external files or scripts from the kit are run or requested.

## More realistic third-party references (not shipped)

- [Medical Ventilator by lazarys](https://sketchfab.com/3d-models/medical-ventilator-a03a99fab9314aab96fd41ec69acf1a3) lists CC Attribution/download and 66.9k triangles. Confirm exact license and authorized local download, document attribution and translations/changes, and budget performance before considering integration.
- [MRI Scanner by METAS Studio](https://sketchfab.com/3d-models/mri-scanner-m0420210001-b575183e3a3348f1ac0ff38f2b9ec613) lists CC Attribution/download and 276.4k triangles; not a default mobile asset at that density.
- [CT Scanner by Ng Jun Wei](https://sketchfab.com/3d-models/ct-scanner-cb17c5eed1cd43a2aa2787a8ec4bb612) does not show a download or a reusable license in the reviewed listing. Do not use it as an asset without further proof.
- The bed, monitor and full operating-room links in the kit were not verifiable in this review. They remain references only. No external geometry/audio/textures were included.
