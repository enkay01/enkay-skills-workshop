import type { AssetSummary, GenerationSummary, ProjectIssue } from "../../protocol";
import { fileUrl, previewFile } from "../api";

function Thumb({ generation }: { generation: GenerationSummary }) {
  const file = previewFile(generation);
  const isImage =
    file && (file.mediaType.startsWith("image/") || /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(file.path));
  if (file && isImage) {
    return <img src={fileUrl(generation.generationId, file.path)} alt="" loading="lazy" />;
  }
  const label =
    generation.assetType === "model3d"
      ? "3D"
      : generation.assetType === "type"
        ? "Aa"
        : generation.assetType === "ui"
          ? "UI"
          : generation.assetType === "icon-set"
            ? "Icons"
            : "File";
  return <span className="thumb-fallback">{label}</span>;
}

function Issues({ issues }: { issues: ProjectIssue[] }) {
  return (
    <details className="issues">
      <summary>
        {issues.length} bundle issue{issues.length === 1 ? "" : "s"}
      </summary>
      <ul>
        {issues.map((issue, index) => (
          <li key={`${issue.path}-${index}`}>
            <code>{issue.path}</code> [{issue.code}] {issue.message}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ContactSheet({
  assets,
  issues,
  onOpen,
}: {
  assets: AssetSummary[];
  issues: ProjectIssue[];
  onOpen: (assetId: string, generationId: string) => void;
}) {
  if (!assets.length) {
    return (
      <div className="empty-state">
        <h2>No generations yet</h2>
        <p>Emit a run bundle under this project root and it appears here automatically.</p>
        {issues.length > 0 && <Issues issues={issues} />}
      </div>
    );
  }

  return (
    <div className="contact-sheet">
      {issues.length > 0 && <Issues issues={issues} />}
      {assets.map((asset) => (
        <section className="asset-section" key={asset.assetId}>
          <header className="asset-head">
            <h2>{asset.assetId}</h2>
            <span>{asset.assetType}</span>
            <span>
              {asset.generations.length} generation{asset.generations.length === 1 ? "" : "s"}
            </span>
          </header>
          <div className="generation-row">
            {asset.generations.map((generation) => (
              <button
                type="button"
                className="generation-card"
                key={generation.generationId}
                onClick={() => onOpen(asset.assetId, generation.generationId)}
              >
                <div className="generation-thumb">
                  <Thumb generation={generation} />
                </div>
                <div className="generation-meta">
                  <strong>{generation.generationId}</strong>
                  <span>Round {generation.round}</span>
                  {generation.parentGeneration && <span>from {generation.parentGeneration}</span>}
                  {generation.addresses.length > 0 && (
                    <span className="claim">
                      addresses {generation.addresses.length} annotation{generation.addresses.length === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}