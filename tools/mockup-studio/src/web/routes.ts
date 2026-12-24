export type Route =
  | { kind: "home" }
  | { kind: "overview" }
  | { kind: "asset"; assetId: string; generationId: string };

export function parseHash(hash: string): Route {
  const parts = hash
    .replace(/^#\/?/, "")
    .split("/")
    .filter(Boolean)
    .map((part) => decodeURIComponent(part));
  if (parts[0] === "overview") return { kind: "overview" };
  if ((parts[0] === "asset" || parts[0] === "solo") && parts[1] && parts[2]) {
    return { kind: "asset", assetId: parts[1], generationId: parts[2] };
  }
  return { kind: "home" };
}

export function toHash(route: Route): string {
  if (route.kind === "home") return "#/";
  if (route.kind === "overview") return "#/overview";
  return `#/asset/${encodeURIComponent(route.assetId)}/${encodeURIComponent(route.generationId)}`;
}
