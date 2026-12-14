import { serve } from "@hono/node-server";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { openProject, createApp, createState, type ServerState } from "./api";

export interface StartOptions {
  projectRoot?: string;
  port?: number;
  host?: string;
  webDist?: string;
}

export interface RunningServer {
  server: ReturnType<typeof serve>;
  state: ServerState;
  port: number;
  url: string;
}

export async function startServer(options: StartOptions = {}): Promise<RunningServer> {
  const state = createState();
  if (options.projectRoot) await openProject(state, options.projectRoot);

  const here = fileURLToPath(new URL(".", import.meta.url));
  const webDist = options.webDist ?? join(here, "web");
  const app = createApp(state, webDist);
  const port = options.port ?? 4517;
  const host = options.host ?? "127.0.0.1";
  const server = serve({ fetch: app.fetch, port, hostname: host });

  await new Promise<void>((resolve, reject) => {
    server.once("listening", () => resolve());
    server.once("error", reject);
  });

  const address = server.address();
  const actualPort = address && typeof address === "object" ? address.port : port;
  return { server, state, port: actualPort, url: `http://${host}:${actualPort}` };
}