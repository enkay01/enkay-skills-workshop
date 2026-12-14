import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { ProjectSnapshot, Review } from "../protocol";
import { api } from "./api";
import { AssetRail } from "./components/AssetRail";
import { ContactSheet } from "./components/ContactSheet";
import { SoloPage } from "./components/SoloPage";
import { Workspace } from "./components/Workspace";
import { parseHash, toHash, type Route } from "./routes";

export function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ProjectSnapshot | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  const navigate = (next: Route) => {
    setRoute(next);
    const hash = toHash(next);
    if (window.location.hash !== hash) window.location.hash = hash;
  };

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
    source.addEventListener("reviews", () => void refresh());
    return () => source.close();
  }, [refresh]);

  const assetId = route.kind === "home" ? null : route.assetId;

  // The rail is the overview, so an open project lands on its first asset.
  useEffect(() => {
    if (!snapshot || route.kind !== "home" || !snapshot.assets.length) return;
    const asset = snapshot.assets[0];
    const generation = asset.generations[asset.generations.length - 1];
    if (generation) navigate({ kind: "asset", assetId: asset.assetId, generationId: generation.generationId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, route]);

  // A route that points at a deleted asset or generation falls back.
  useEffect(() => {
    if (!snapshot || route.kind === "home") return;
    const asset = snapshot.assets.find((item) => item.assetId === route.assetId);
    if (!asset) {
      navigate({ kind: "home" });
      return;
    }
    if (!asset.generations.some((item) => item.generationId === route.generationId)) {
      const latest = asset.generations[asset.generations.length - 1];
      if (latest) navigate({ kind: route.kind, assetId: asset.assetId, generationId: latest.generationId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, route]);

  useEffect(() => {
    if (!assetId) {
      setReviewId(null);
      return;
    }
    const latest = reviews
      .filter((review) => review.assetId === assetId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    setReviewId(latest?.id ?? null);
  }, [assetId, reviews]);

  const openProject = async (root: string) => {
    const project = await api.openProject(root);
    setSnapshot(project);
    setReviews(await api.reviews());
    setReviewId(null);
    navigate({ kind: "home" });
  };

  const startReview = async () => {
    if (!assetId) return;
    const created = await api.ensureReview(assetId);
    setReviews((previous) => [created, ...previous.filter((item) => item.id !== created.id)]);
    setReviewId(created.id);
  };

  const updateReview = (updated: Review) => {
    setReviews((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
  };

  if (loading) return <div className="boot">Opening studio...</div>;
  if (!snapshot) return <OpenProject onOpen={openProject} error={error} />;

  const asset = route.kind === "home" ? undefined : snapshot.assets.find((item) => item.assetId === route.assetId);
  const generation =
    asset && route.kind !== "home"
      ? asset.generations.find((item) => item.generationId === route.generationId)
      : undefined;
  const review = reviews.find((item) => item.id === reviewId) ?? null;
  const projectName = snapshot.root.split(/[\\/]/).filter(Boolean).pop() ?? snapshot.root;

  return (
    <div className="app">
      <header className="app-head">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">Mockup Studio</span>
        </div>
        <nav className="crumbs" aria-label="Location">
          <span className="crumb" title={snapshot.root}>
            {projectName}
          </span>
          {asset && (
            <>
              <span className="crumb-sep" aria-hidden="true">
                /
              </span>
              <span className="crumb-here">{asset.assetId}</span>
            </>
          )}
        </nav>
        <div className="top-right">
          <button type="button" className="quiet" onClick={() => setSnapshot(null)}>
            Switch project
          </button>
        </div>
      </header>
      {error && <div className="error-bar">{error}</div>}
      <main className="app-main">
        {route.kind === "solo" && asset && generation ? (
          <SoloPage
            asset={asset}
            generation={generation}
            review={review}
            onSelectGeneration={(id) => navigate({ kind: "solo", assetId: asset.assetId, generationId: id })}
            onStartReview={startReview}
            onReviewUpdated={updateReview}
            onBack={() => navigate({ kind: "asset", assetId: asset.assetId, generationId: generation.generationId })}
          />
        ) : (
          <div className="studio-shell">
            <AssetRail
              assets={snapshot.assets}
              activeAssetId={asset?.assetId ?? null}
              onSelect={(id) => {
                const target = snapshot.assets.find((item) => item.assetId === id);
                const latest = target?.generations[target.generations.length - 1];
                if (latest) navigate({ kind: "asset", assetId: id, generationId: latest.generationId });
              }}
            />
            <div className="studio-main">
              {asset && generation ? (
                <Workspace
                  asset={asset}
                  generationId={generation.generationId}
                  review={review}
                  onSelectGeneration={(id) => navigate({ kind: "asset", assetId: asset.assetId, generationId: id })}
                  onOpenSolo={() => navigate({ kind: "solo", assetId: asset.assetId, generationId: generation.generationId })}
                  onStartReview={startReview}
                  onReviewUpdated={updateReview}
                  onGenerationsDeleted={refresh}
                />
              ) : snapshot.assets.length ? (
                <div className="boot">Opening...</div>
              ) : (
                <ContactSheet assets={[]} issues={snapshot.issues} onOpen={() => undefined} />
              )}
            </div>
          </div>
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