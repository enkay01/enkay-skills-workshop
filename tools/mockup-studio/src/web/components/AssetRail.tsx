import type { AssetSummary } from "../../protocol";
import { fileUrl, previewFile } from "../api";

function glyph(assetType: string): string {
  if (assetType === "model3d") return "3D";
  if (assetType === "type") return "Aa";
  if (assetType === "icon-set") return "ICO";
  if (assetType === "ui") return "UI";
  return "FILE";
}

export function AssetRail({
  assets,
  activeAssetId,
  onSelect,
}: {
  assets: AssetSummary[];
  activeAssetId: string | null;
  onSelect: (assetId: string) => void;
}) {
  return (
    <nav className="asset-rail" aria-label="Assets">
      <div className="rail-head">
        <span className="rail-title">Assets</span>
        <span className="rail-count">{assets.length}</span>
      </div>
      {assets.map((asset) => {
        const latest = asset.generations[asset.generations.length - 1];
        const preview = latest ? previewFile(latest) : undefined;
        const isImage = preview && preview.mediaType.startsWith("image/");
        return (
          <button
            type="button"
            key={asset.assetId}
            className={`rail-asset${asset.assetId === activeAssetId ? " active" : ""}`}
            onClick={() => onSelect(asset.assetId)}
          >
            <span className="rail-thumb">
              {isImage && preview ? (
                <img src={fileUrl(latest.generationId, preview.path)} alt="" />
              ) : (
                <span className="rail-glyph">{glyph(asset.assetType)}</span>
              )}
            </span>
            <span className="rail-text">
              <strong>{asset.assetId}</strong>
              <span>
                {asset.assetType}, {asset.generations.length} generation{asset.generations.length === 1 ? "" : "s"}
              </span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}