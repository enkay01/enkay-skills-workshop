# viewers

Viewer plugins and the registry. Each plugin owns one visual type behind the interface in `docs/viewer-plugins.md`.

Rules:
- A plugin depends on `protocol` types, not on the review core.
- Every plugin declares what it can capture, so annotation works for new types without core changes.