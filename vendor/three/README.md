# Three.js used by the local 3D laboratory

- Version: 0.160.0, unchanged upstream ESM browser build from the `three` npm package.
- Package: https://registry.npmjs.org/three/-/three-0.160.0.tgz
- Package integrity: `sha512-DLU8lc0zNIPkM7rH5/e1Ks1Z8tWCGRq6g8mPowdDJpw1CFBJMU7UoJjC6PefXW7z//SSl0b2+GCw14LB+uDhng==`
- `three.module.min.js` (670681 bytes) SHA-256: `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6`
- `LICENSE.txt`, verbatim npm package LICENSE, SHA-256: `852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d`

The application constructs its own simplified educational meshes. This vendored renderer is not a manufacturer asset. Open the app from the local preview server or a hosted site; browser ES module imports do not generally work from a double-clicked `file:` URL. A public PWA can serve the module from its shell cache after installation; the WebGL path still requires a compatible browser and driver.
