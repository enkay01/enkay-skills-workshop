# web

The review app. Canvas-first workspace, inline composer, DOM element picker overlay, 3D pins, parent comparison with verification, compact comment thread and the submit handoff.

Rules:
- It talks to the server over HTTP and SSE.
- It never touches the filesystem directly.
- Visual types come from `viewers`, not from code in this folder.