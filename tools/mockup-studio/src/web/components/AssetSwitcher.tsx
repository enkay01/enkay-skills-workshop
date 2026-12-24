import { useEffect, useMemo, useRef, useState } from "react";
import type { AssetSummary } from "../../protocol";
import { fileUrl, previewFile } from "../api";

function glyph(assetType: string): string {
  if (assetType === "model3d") return "3D";
  if (assetType === "type") return "Aa";
  if (assetType === "icon-set") return "ICO";
  if (assetType === "ui") return "UI";
  return "FILE";
}

export function AssetSwitcher({
  assets,
  activeAssetId,
  onSelect,
  onOverview,
}: {
  assets: AssetSummary[];
  activeAssetId: string | null;
  onSelect: (assetId: string) => void;
  onOverview: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const active = assets.find((asset) => asset.assetId === activeAssetId);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? assets.filter((asset) => asset.assetId.toLowerCase().includes(q)) : assets;
  }, [assets, query]);

  return (
    <div className="asset-switch-wrap" ref={wrapRef}>
      <button
        type="button"
        className="asset-switch"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Switch asset (Cmd+K)"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="asset-switch-name">{active?.assetId ?? "No asset"}</span>
        <span className="asset-switch-meta">
          {active ? `${active.assetType} · ${active.generations.length} gen` : "Pick an asset"}
        </span>
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M2.5 4.5L6 8l3.5-3.5" />
        </svg>
      </button>
      {open && (
        <div className="asset-menu" role="dialog" aria-label="Switch asset">
          <input
            ref={inputRef}
            className="asset-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter assets..."
            aria-label="Filter assets"
            onKeyDown={(event) => {
              if (event.key === "Enter" && filtered[0]) {
                onSelect(filtered[0].assetId);
                setOpen(false);
              }
            }}
          />
          <div className="asset-menu-list">
            {filtered.map((asset) => {
              const latest = asset.generations[asset.generations.length - 1];
              const preview = latest ? previewFile(latest) : undefined;
              const isImage = preview && preview.mediaType.startsWith("image/");
              return (
                <button
                  type="button"
                  key={asset.assetId}
                  className={`asset-menu-item${asset.assetId === activeAssetId ? " active" : ""}`}
                  onClick={() => {
                    onSelect(asset.assetId);
                    setOpen(false);
                  }}
                >
                  <span className="rail-thumb">
                    {isImage && preview ? (
                      <img src={fileUrl(latest.generationId, preview.path)} alt="" />
                    ) : (
                      <span className="rail-glyph">{glyph(asset.assetType)}</span>
                    )}
                  </span>
                  <span className="asset-menu-text">
                    <strong>{asset.assetId}</strong>
                    <span>
                      {asset.assetType}, {asset.generations.length} generation{asset.generations.length === 1 ? "" : "s"}
                    </span>
                  </span>
                </button>
              );
            })}
            {!filtered.length && <p className="tool-note asset-empty">No asset matches "{query}".</p>}
          </div>
          <button
            type="button"
            className="asset-overview"
            onClick={() => {
              onOverview();
              setOpen(false);
            }}
          >
            Project overview
          </button>
        </div>
      )}
    </div>
  );
}
