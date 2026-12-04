---
"@triplef/dashboard": patch
---

Prevent minimized videos from popping back out when their anchors scroll away with auto-dock disabled. Keep the same video manually docked or dismissed until the playlist maximize action restores normal popout behavior, and reset that override when another video launches. Implements #156.
