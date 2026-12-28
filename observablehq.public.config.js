// The public edition of the site (npm run build:public): the same pages and
// settings as observablehq.config.js, built from the gated copy of src/ that
// scripts/build_public.js stages in build-public/, into dist-public/. The
// private build (npm run build, dist/) is not touched.

import config from "./observablehq.config.js";

export default {...config, root: "build-public/src", output: "dist-public"};
