---
category: changed
audience: operators
area: release-pipeline
action: none
breaking: false
---

Drop a redundant pinned node-gyp and the tar override so native modules build with npm's bundled toolchain and the dependency tree is free of vulnerable tar releases.
