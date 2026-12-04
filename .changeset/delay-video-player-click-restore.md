---
"@triplef/dashboard": patch
---

Delay restoring click activation after leaving active video players so viewers can re-enter and interact with the iframe/video directly during the configurable grace period. Add an optional overlay reveal delay with a 500ms default and a 2000ms app-level setting, shared by floating popouts and docked video surfaces. Implements #155.
