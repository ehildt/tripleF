---
"@triplef/server": major
"@triplef/memory": major
"@triplef/dashboard": patch
---

Normalize application-owned environment configuration around explicit, vendor-neutral names: `DATABASE_URL`, `QUEUE_*`, `IMAGE_PREPROCESSING_*`, `VECTOR_DATABASE_*`, and `MEMORY_ENCYCLOPEDIA_*`. Remove unused free-form logger base metadata settings and synchronize runtime adapters, Prisma, Compose, environment examples, localized dashboard guidance, and current operator documentation.

**Migration:** Rename existing server and memory deployment variables according to their `.env.example` files before upgrading; the previous application-specific names are no longer read. Provider-mandated and intentionally provider-specific variable names remain unchanged.
