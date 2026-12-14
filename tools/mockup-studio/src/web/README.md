# web

The review app. Contact sheet, compare, annotation overlay and export actions.

Rules:
- It talks to the server over HTTP and SSE.
- It never touches the filesystem directly.
- Visual types come from `viewers`, not from code in this folder.