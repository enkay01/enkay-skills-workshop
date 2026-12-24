import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { ProjectSnapshot, Review } from "../protocol";
import { api } from "./api";
import { AssetSwitcher } from "./components/AssetSwitcher";
import { ContactSheet } from "./components/ContactSheet";
import { Workspace } from "./components/Workspace";
import { parseHash, toHash, type Route } from "./routes";

export function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ProjectSnapshot | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  const navigate = useCallback((next: Route) => {
    setRoute(next);
    const hash = toHash(next);
    if (window.location.hash !== hash) window.location.hash = hash;
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const project = await api.project();
      setSnapshot(project);
      setReviews(project ? await api.reviews() : []);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const source = new EventSource("/api/events");
    source.addEventListener("bundles", () => void refresh());
    source.addEventListener("reviews", () => {
      void api.reviews().then(setReviews).catch(() => undefined);
    });
    return () => source.close();
  }, [refresh]);

  // Opening a project lands on its first asset; the overview stays reachable from the switcher.
  useEffect(() => {
    if (!snapshot || route.kind !== "home" || !snapshot.assets.length) return;
    const asset = snapshot.assets[0];
    const generation = asset.generations[asset.generations.length - 1];
    if (generation) navigate({ kind: "asset", assetId: asset.assetId, generationId: generation.generationId });
  }, [snapshot, route, navigate]);

  // A route that points at a deleted asset or generation falls back.
  useEffect(() => {
    if (!snapshot || route.kind !== "asset") return;
    const asset = snapshot.assets.find((item) => item.assetId === route.assetId);
    if (!asset) {
      navigate({ kind: "overview" });
      return;
    }
    if (!asset.generations.some((item) => item.generationId === route.generationId)) {
      const latest = asset.generations[asset.generations.length - 1];
      if (latest) navigate({ kind: "asset", assetId: asset.assetId, generationId: latest.generationId });
    }
  }, [snapshot, route, navigate]);

  const asset = route.kind === "asset" ? snapshot?.assets.find((item) => item.assetId === route.assetId) : undefined;
  const generation =
    asset && route.kind === "asset"
      ? asset.generations.find((item) => item.generationId === route.generationId)
      : undefined;

  const review = useMemo(() => {
    if (!asset) return null;
    return (
      reviews
        .filter((item) => item.assetId === asset.assetId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
    );
  }, [asset, reviews]);

  const openProject = async (root: string) => {
    const project = await api.openProject(root);
    setSnapshot(project);
    setReviews(await api.reviews());
    navigate({ kind: "home" });
  };

  const ensureReview = useCallback(async (assetId: string): Promise<Review> => {
    const created = await api.ensureReview(assetId);
    setReviews((previous) => [created, ...previous.filter((item) => item.id !== created.id)]);
    return created;
  }, []);

  const updateReview = useCallback((updated: Review) => {
    setReviews((previous) => {
      const exists = previous.some((item) => item.id === updated.id);
      return exists ? previous.map((item) => (item.id === updated.id ? updated : item)) : [updated, ...previous];
    });
  }, []);

  if (loading) return <div className="boot">Opening studio...</div>;
  if (!snapshot) return <OpenProject onOpen={openProject} error={error} />;

  const projectName = snapshot.root.split(/[\\/]/).filter(Boolean).pop() ?? snapshot.root;

  return (
    <div className="app">
      <header className="app-head">
        <button
          type="button"
          className="brand"
          title="Project overview"
          onClick={() => navigate({ kind: "overview" })}
          aria-label="Open project overview"
        >
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">Mockup Studio</span>
        </button>
        <nav className="crumbs" aria-label="Location">
          <button
            type="button"
            className="crumb crumb-button"
            title={snapshot.root}
            onClick={() => navigate({ kind: "overview" })}
          >
            {projectName}
          </button>
          {route.kind === "asset" && asset && (
            <>
              <span className="crumb-sep" aria-hidden="true">
                /
              </span>
              <AssetSwitcher
                assets={snapshot.assets}
                activeAssetId={asset.assetId}
                onSelect={(id) => {
                  const target = snapshot.assets.find((item) => item.assetId === id);
                  const latest = target?.generations[target.generations.length - 1];
                  if (latest) navigate({ kind: "asset", assetId: id, generationId: latest.generationId });
                }}
                onOverview={() => navigate({ kind: "overview" })}
              />
            </>
          )}
        </nav>
        <div className="top-right">
          {route.kind !== "overview" && snapshot.assets.length > 0 && (
            <button type="button" className="quiet overview-quiet" onClick={() => navigate({ kind: "overview" })}>
              Overview
            </button>
          )}
          <button type="button" className="quiet" onClick={() => setSnapshot(null)}>
            Switch project
          </button>
        </div>
      </header>
      {error && <div className="error-bar">{error}</div>}
      <main className="app-main">
        {route.kind === "asset" && asset && generation ? (
          <Workspace
            asset={asset}
            generationId={generation.generationId}
            review={review}
            projectRoot={snapshot.root}
            ensureReview={ensureReview}
            onSelectGeneration={(id) => navigate({ kind: "asset", assetId: asset.assetId, generationId: id })}
            onReviewUpdated={updateReview}
            onGenerationsDeleted={refresh}
          />
        ) : (
          <ContactSheet
            assets={snapshot.assets}
            issues={snapshot.issues}
            onOpen={(assetId, generationId) => navigate({ kind: "asset", assetId, generationId })}
          />
        )}
      </main>
    </div>
  );
}

function OpenProject({ onOpen, error }: { onOpen: (root: string) => Promise<void>; error: string | null }) {
  const [root, setRoot] = useState(() => {
    try {
      return localStorage.getItem("mockup:last") ?? "";
    } catch {
      return "";
    }
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!root.trim()) return;
    setBusy(true);
    setLocalError(null);
    try {
      await onOpen(root.trim());
      try {
        localStorage.setItem("mockup:last", root.trim());
      } catch {
        // Storage can be unavailable. Opening still works.
      }
    } catch (cause) {
      setLocalError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="open-screen">
      <div className="open-card">
        <p className="wordmark">Mockup Studio</p>
        <h1>Review what your agents make.</h1>
        <p className="open-sub">Open a project folder to see every run bundle it contains.</p>
        <form onSubmit={(event) => void submit(event)}>
          <label htmlFor="project-root">Project root</label>
          <div className="open-row">
            <input
              id="project-root"
              value={root}
              onChange={(event) => setRoot(event.target.value)}
              placeholder="/Users/you/projects/my-assets"
              autoFocus
            />
            <button type="submit" className="primary" disabled={busy || !root.trim()}>
              {busy ? "Opening..." : "Open"}
            </button>
          </div>
        </form>
        <p className="hint">
          Any folder with run bundles works. You can also start the server with <code>mockup serve &lt;project&gt;</code>.
        </p>
        {(localError || error) && <p className="error">{localError ?? error}</p>}
      </div>
    </div>
  );
}
