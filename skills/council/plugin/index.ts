// Sweeps abandoned council swarms after a session finishes a turn.
//
// The council skill writes its swarm board outside the project, under
// ~/.local/share/opencode/swarm (or COUNCIL_SWARM_HOME). A council that finishes
// is cleaned by the skill itself. This plugin catches the runs that were
// abandoned, so swarms do not pile up on disk.
//
// Install by adding the plugin directory to "plugins" in
// ~/.config/opencode/opencode.jsonc:
//
//   { "plugins": ["file:///absolute/path/to/skills/council/plugin"] }
//
// Options, via the object form of a plugins entry:
//   olderThan  age passed to swarm.py sweep, default "7d"
//   disabled   set true to turn the sweep off

import type { Plugin } from "@opencode/plugin"
import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)

const PLUGIN_ID = "council.sweep"
const SWEEP_INTERVAL_MS = 60 * 60 * 1000
const SWEEP_TIMEOUT_MS = 20_000
const DEFAULT_OLDER_THAN = "7d"

// session.idle covers an idle TUI session. session.execution.succeeded covers a
// finished turn, which is what a headless run emits.
const TRIGGERS = ["session.idle", "session.execution.succeeded"] as const

const here = dirname(fileURLToPath(import.meta.url))
const script = resolve(here, "..", "scripts", "swarm.py")

function swarmHome(): string {
  return process.env.COUNCIL_SWARM_HOME || join(homedir(), ".local", "share", "opencode", "swarm")
}

function option(options: unknown, key: string): unknown {
  if (options && typeof options === "object" && key in options) {
    return (options as Record<string, unknown>)[key]
  }
  return undefined
}

const plugin: Plugin.Plugin = {
  id: PLUGIN_ID,
  async setup(ctx) {
    if (option(ctx.options, "disabled") === true) return

    const olderThan = option(ctx.options, "olderThan")
    const age = typeof olderThan === "string" && olderThan.trim() ? olderThan.trim() : DEFAULT_OLDER_THAN

    let lastSweep = 0
    let warned = false

    async function sweep() {
      const now = Date.now()
      if (now - lastSweep < SWEEP_INTERVAL_MS) return
      if (!existsSync(swarmHome())) return
      lastSweep = now
      try {
        const { stdout } = await run("python3", [script, "sweep", "--older-than", age], {
          timeout: SWEEP_TIMEOUT_MS,
        })
        const removed = stdout.split("\n").filter((line) => line.startsWith("removed "))
        if (removed.length > 0) console.log(`[${PLUGIN_ID}] ${removed.join(", ")}`)
      } catch (error) {
        if (!warned) {
          warned = true
          console.error(`[${PLUGIN_ID}] sweep failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    }

    const controller = new AbortController()
    void (async () => {
      try {
        for await (const _event of ctx.event.subscribe({ types: [...TRIGGERS], signal: controller.signal })) {
          await sweep()
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(`[${PLUGIN_ID}] event stream ended: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    })()

    return () => controller.abort()
  },
}

export default plugin
