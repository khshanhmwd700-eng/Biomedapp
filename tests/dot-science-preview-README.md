# Local BIOMEDAPP science preview
Open the Library's “معاينة الحزمة العلمية المحلية” entry on this branch or serve `science-preview.html` directly. It reads a selected single JSON with schema `biomedapp-science-preview-v1`, containing `catalog`, `training`, `review`, and optional `baselineIds`. Do not point this feature at production, import the draft through the backup editor, or commit the recovered private data. The viewer has no network, persistence, cloud writes, or user-role side effects. It displays bibliography as text and the answer only after the learner attempts a response; the calculations are finite, hard-coded simulation examples, not evaluations of data strings.

- `node --test tests/dot-science-preview.test.cjs`
- `node tests/dot-science-preview-browser.cjs` with Playwright/Chromium available
- Optional private fixture paths may be supplied with `DOT_SCIENCE_PRIVATE_PACK` and `DOT_SCIENCE_PRIVATE_HTML` for the locally retained original pack.
- `node tests/dot-navigation-browser.cjs` exercises existing public routes unchanged; the test fixture blocks non-local requests.

The standalone private preview embedded separately by the maintainer may include audited, attributed original diagram images. Loading a JSON in the public preview does not permit it to supply image destinations, links, scripts, or inline markup. This is draft review, not authorization to publish the content or a clinical validation.
