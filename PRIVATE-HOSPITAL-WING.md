# Private BIOMEDAPP hospital wing

The existing tour remains `hospital3d.html`. A separate owner-only static build can be deployed to `virtual-hospital/index.html` on the same private preview site, without replacing, rewriting, or migrating the original hospital or any server data.

Do not commit the supplied ZIP, licensed private project runtime, source map, local server, build/development scripts or reference images to the encyclopedia branch. The reviewed *deployable static runtime* is retained in the owner's private preview project. Keep it separately in a private backup. The optional UI entry in Atlas appears only if the preview builder stamps the output with the verified wing; builds without the wing continue to show the old tour. It is not an account or authorization flag.

Usage from the source checkout:

```bash
python3 tools/build-private-mobile-preview.py /absolute/path/to/fresh-output \
  --hospital-wing /absolute/path/to/reviewed-private-static-directory
```

The directory must be independently audited before passing it to the builder. The allowlisted assets are `index.html`, `style.css`, `app.js`, the asset manifest, Three.js MIT attribution, and exactly the manifest's named GLBs. The builder checks known file depth, caps, ordinary file digests and rejects external glTF dependencies; these checks do not establish code safety by themselves. No browser loading of external assets is permitted. Do not deploy the optional editor as shared or server-backed: the right to view the hospital is hosted access control, but local layout mode only changes the current browser.

Before refreshing this private preview, locate the existing audited wing in the owner's private Site checkout and pass its `dist/virtual-hospital` directory unchanged or rebuild from reviewed sources. Never let an ordinary deployment accidentally orphan the wing or expose new source files and backup links. Check that the signed-out audience remains unchanged, both old/new routes open, and the new back link returns to BIOMEDAPP. The wing is an educational model, not an operating hospital or clinical training system.
