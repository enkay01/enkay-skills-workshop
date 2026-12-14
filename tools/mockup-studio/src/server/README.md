# server

The local backend. It opens a project root, discovers and watches run bundles, serves files read-only, stores reviews and crops, and exports packets.

Rules:
- It must not import from `web` or `viewers`.
- It never writes inside a run bundle.
- Served files stay inside the opened project root.