---
'xnest-kit': patch
---

Simplify the public API surface for the 12.1.x line by removing unused `config`/`core` exports and replacing the rate-limit module wrapper with a single `throttleConfig` helper.
