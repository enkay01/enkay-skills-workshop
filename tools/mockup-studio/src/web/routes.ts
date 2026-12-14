export type Route =
  | { kind: "home" }
  | { kind: "asset"; assetId: string; generationId: string }
  | { kind: "mockup"; assetId: string; generationId: string };

export function parseHash(hash: string): Route {
  const parts = hash
    .replace(/^#\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((part) => decodeURIComponent(part));
  if (parts[0] === "asset" && parts[1] && parts[2]) {
    return { kind: "asset", assetId: parts[1], generationId: parts[2] };
  }
  if (parts[0] === "mockup" && parts[1] && parts[2]) {
    return { kind: "mockup", assetId: parts[1], generationId: parts[2] };
  }
  return { kind: "home" };
}

export function toHash(route: Route): string {
  if (route.kind === "home") return "#/";
  return `#/${route.kind}/${encodeURIComponent(route.assetId)}/${encodeURIComponent(route.generationId)}`;
}