#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { Command } from "commander";
import { startServer } from "../server";
import { defaultExportDir, revisePacket, writePacket } from "../server/packet";
import { loadProjectConfig, ProjectStore } from "../server/project";
import { pruneGenerations } from "../server/prune";
import { ReviewStore } from "../server/storage";
import { latestSubmission, waitForSubmission } from "../server/submissions";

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
  .command("prune")
  .argument("<project>", "project root")
  .argument("[generations...]", "generation ids to delete")
  .option("--asset <assetId>", "select generations of one asset")
  .option("--keep <count>", "with --asset, keep the newest N generations", "1")
  .option("--cascade", "also delete later generations built on the removed ones")
  .option("--keep-exports", "leave exported packets that reference removed generations")
  .option("--dry-run", "print what would be removed without deleting anything")
  .option("--json", "print JSON")
  .description("Delete run bundles and the annotations, crops and exports that point at them")
  .action(
    async (
      projectInput: string,
      generations: string[],
      options: { asset?: string; keep: string; cascade?: boolean; keepExports?: boolean; dryRun?: boolean; json?: boolean },
    ) => {
      const store = await ProjectStore.open(resolve(projectInput));
      const reviews = new ReviewStore(join(store.root, ".mockup"), store.root);
      const ids = [...generations];
      if (options.asset) {
        const asset = store.assetSummaries().find((item) => item.assetId === options.asset);
        if (!asset) throw new Error(`Unknown asset: ${options.asset}`);
        const keep = Number(options.keep);
        if (!Number.isInteger(keep) || keep < 1) throw new Error("--keep must be a whole number of at least 1");
        const drop = asset.generations.slice(0, Math.max(0, asset.generations.length - keep));
        ids.push(...drop.map((generation) => generation.generationId));
      }
      if (!ids.length) {
        throw new Error("No generations selected. Pass generation ids or --asset <id> --keep <n>.");
      }
      const report = await pruneGenerations(store, reviews, ids, {
        cascade: options.cascade,
        keepExports: options.keepExports,
        dryRun: options.dryRun,
      });
      await store.close();
      if (options.json) {
        console.log(JSON.stringify(report, null, 2));
        return;
      }
      const verb = report.dryRun ? "Would remove" : "Removed";
      console.log(`${verb} ${report.removed.length} generation${report.removed.length === 1 ? "" : "s"}:`);
      for (const id of report.removed) {
        const entry = store.generation(id);
        console.log(`  ${id}${entry ? `  (${entry.relDir})` : ""}`);
      }
      console.log(`Annotations removed: ${report.annotationsRemoved.length}`);
      console.log(`Crops removed: ${report.cropsRemoved.length}`);
      console.log(`Links to removed generations cleared: ${report.claimsCleared}`);
      console.log(`${report.dryRun ? "Would remove" : "Removed"} exported packets: ${report.exportsRemoved.length}`);
      console.log(`${report.dryRun ? "Would free" : "Freed"} ${(report.bytesFreed / 1024).toFixed(1)} KB`);
    },
  );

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
    for (const brief of result.briefs) {
      console.log(`Brief written to ${brief.briefPath}`);
      console.log(`Template: ${brief.templatePath}`);
    }
  });

program
  .command("feedback")
  .argument("<project>", "project root")
  .option("--asset <assetId>", "only look at submissions for one asset")
  .option("--json", "print JSON")
  .description("Print the latest submitted review for a project")
  .action(async (projectInput: string, options: { asset?: string; json?: boolean }) => {
    const root = resolve(projectInput);
    const submission = await latestSubmission(root, options.asset);
    if (!submission) {
      console.error("No submitted reviews yet.");
      process.exitCode = 1;
      return;
    }
    if (options.json) {
      console.log(JSON.stringify(submission, null, 2));
      return;
    }
    console.log(`Submission ${submission.submittedAt} for ${submission.assetId} (${submission.openCount} open)`);
    console.log(submission.prompt);
  });

program
  .command("wait")
  .argument("<project>", "project root")
  .option("--asset <assetId>", "only wait for one asset")
  .option("--since <iso>", "only accept submissions newer than this timestamp")
  .option("--timeout <seconds>", "give up after this many seconds; 0 waits forever", "300")
  .option("--json", "print JSON")
  .description("Block until the reviewer submits a review, then print the packet and brief paths")
  .action(
    async (
      projectInput: string,
      options: { asset?: string; since?: string; timeout: string; json?: boolean },
    ) => {
      const root = resolve(projectInput);
      const timeoutSeconds = Number(options.timeout);
      const submission = await waitForSubmission(root, {
        assetId: options.asset,
        since: options.since,
        timeoutMs: Number.isFinite(timeoutSeconds) ? timeoutSeconds * 1000 : 300_000,
      });
      if (!submission) {
        console.error("Timed out waiting for a submitted review.");
        process.exitCode = 1;
        return;
      }
      if (options.json) {
        console.log(JSON.stringify(submission, null, 2));
        return;
      }
      console.log(submission.prompt);
      console.log(`Open annotations: ${submission.openCount}`);
      for (const brief of submission.briefs) {
        console.log(`  ${brief.generationId}: ${brief.briefPath}`);
      }
    },
  );

try {
  await program.parseAsync(process.argv);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}