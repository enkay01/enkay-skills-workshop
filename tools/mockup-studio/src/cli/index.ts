#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { Command } from "commander";
import { startServer } from "../server";
import { defaultExportDir, revisePacket, writePacket } from "../server/packet";
import { loadProjectConfig, ProjectStore } from "../server/project";
import { ReviewStore } from "../server/storage";

const program = new Command();

program
  .name("mockup")
  .description("Review agent-generated visual assets and turn the review into the next generation brief.")
  .version("0.1.0");

function openBrowser(url: string): void {
  const command = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(command, args, { stdio: "ignore", detached: true });
  child.unref();
}

function printIssues(issues: { path: string; code: string; message: string }[]): void {
  for (const issue of issues) console.error(`  ${issue.path} [${issue.code}] ${issue.message}`);
}

program
  .command("serve")
  .argument("[project]", "project root to open")
  .option("-p, --port <port>", "port to listen on", "4517")
  .option("--host <host>", "host to bind", "127.0.0.1")
  .option("--open", "open the studio in a browser")
  .description("Run the studio")
  .action(async (project: string | undefined, options: { port: string; host: string; open?: boolean }) => {
    const running = await startServer({
      projectRoot: project ? resolve(project) : undefined,
      port: Number(options.port),
      host: options.host,
    });
    console.log(`Mockup Studio running at ${running.url}`);
    if (project) console.log(`Project: ${resolve(project)}`);
    if (options.open) openBrowser(running.url);
  });

program
  .command("validate")
  .argument("<target>", "project root or a single run bundle")
  .option("--json", "print JSON")
  .description("Validate run bundles")
  .action(async (target: string, options: { json?: boolean }) => {
    const abs = resolve(target);
    const isBundle = existsSync(join(abs, "manifest.json"));
    const root = isBundle ? dirname(abs) : abs;
    const project = await ProjectStore.open(root);
    const snapshot = project.snapshot();
    const prefix = isBundle ? relative(root, abs).split(sep).join("/") : "";
    const issues = prefix
      ? snapshot.issues.filter((issue) => issue.path === prefix || issue.path.startsWith(`${prefix}/`))
      : snapshot.issues;
    if (options.json) {
      console.log(JSON.stringify({ root, bundles: project.allGenerations().length, issues }, null, 2));
    } else {
      console.log(`${project.allGenerations().length} bundle(s) under ${root}`);
      if (issues.length) {
        console.error(`${issues.length} issue(s):`);
        printIssues(issues);
      } else {
        console.log("No issues.");
      }
    }
    if (issues.length) process.exitCode = 1;
  });

program
  .command("list")
  .argument("<project>", "project root")
  .option("--json", "print JSON")
  .description("List assets and generations")
  .action(async (project: string, options: { json?: boolean }) => {
    const store = await ProjectStore.open(resolve(project));
    const snapshot = store.snapshot();
    if (options.json) {
      console.log(JSON.stringify(snapshot, null, 2));
      return;
    }
    console.log(`Project: ${snapshot.root}`);
    for (const asset of snapshot.assets) {
      console.log(`\n${asset.assetId} (${asset.assetType})`);
      for (const generation of asset.generations) {
        const parent = generation.parentGeneration ? ` from ${generation.parentGeneration}` : "";
        const answers = generation.addresses.length ? ` answers ${generation.addresses.length}` : "";
        console.log(`  round ${generation.round}  ${generation.generationId}${parent}${answers}  ${generation.createdAt}`);
      }
    }
    if (snapshot.issues.length) {
      console.error(`\n${snapshot.issues.length} issue(s):`);
      printIssues(snapshot.issues);
    }
  });

program
  .command("ingest")
  .argument("<source>", "bundle or project to copy from")
  .requiredOption("--into <project>", "project to copy into")
  .option("--dry-run", "print what would be copied")
  .description("Copy run bundles into a project")
  .action(async (source: string, options: { into: string; dryRun?: boolean }) => {
    const sourceStore = await ProjectStore.open(resolve(source));
    const target = resolve(options.into);
    const { config } = await loadProjectConfig(target);
    const runsRoot = config.runsRoots?.[0] ? resolve(target, config.runsRoots[0]) : join(target, "runs");
    const entries = sourceStore.allGenerations();
    if (!entries.length) {
      console.log(`No bundles found under ${resolve(source)}`);
      return;
    }
    for (const entry of entries) {
      const destination = join(runsRoot, entry.manifest.assetId, entry.manifest.generationId);
      if (existsSync(destination)) {
        console.log(`skip (exists) ${destination}`);
        continue;
      }
      if (options.dryRun) {
        console.log(`would copy ${entry.dir} -> ${destination}`);
        continue;
      }
      await mkdir(dirname(destination), { recursive: true });
      await cp(entry.dir, destination, { recursive: true, force: false, errorOnExist: true });
      console.log(`copied ${entry.manifest.generationId} -> ${destination}`);
    }
  });

program
  .command("export")
  .argument("<project>", "project root")
  .requiredOption("--review <id>", "review id")
  .option("--out <dir>", "output directory")
  .description("Export a review packet")
  .action(async (project: string, options: { review: string; out?: string }) => {
    const store = await ProjectStore.open(resolve(project));
    const reviews = new ReviewStore(join(store.root, ".mockup"), store.root);
    const review = await reviews.get(options.review);
    if (!review) throw new Error(`Review not found: ${options.review}`);
    const out = options.out ? resolve(options.out) : defaultExportDir(store, review);
    const result = await writePacket(store, review, out);
    console.log(`Packet written to ${result.dir}`);
    console.log(`  packet.json, summary.md, instruction.md, ${result.packet.annotations.length} annotation(s)`);
  });

program
  .command("revise")
  .argument("<packet>", "packet.json")
  .requiredOption("--out <dir>", "output directory")
  .description("Turn a packet into the next generation brief")
  .action(async (packet: string, options: { out: string }) => {
    const result = await revisePacket(resolve(packet), resolve(options.out));
    console.log(`Brief written to ${result.primary.briefPath}`);
    console.log(`Template: ${result.primary.templatePath}`);
  });

try {
  await program.parseAsync(process.argv);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}