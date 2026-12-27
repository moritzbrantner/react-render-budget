import { bench, describe } from "vitest";

import { evaluateRenderBudget } from "../src/core/budget";
import {
  incrementComponentRenderCount,
  recordProfilerRender,
  readRenderStatsSnapshot,
  resetBrowserPageStatsStore,
} from "../src/core/browserPageStatsStore";
import type { RenderBudget, RenderStatsSnapshot } from "../src/core/types";

function createSnapshot(size: number): RenderStatsSnapshot {
  const profiler: RenderStatsSnapshot["profiler"] = {};
  const components: RenderStatsSnapshot["components"] = {};

  for (let index = 0; index < size; index += 1) {
    const id = `Component${index}`;

    profiler[id] = {
      id,
      commits: 5,
      mounts: 1,
      updates: 4,
      nestedUpdates: 0,
      totalActualDuration: 4.5,
      totalBaseDuration: 8,
      events: [],
    };
    components[id] = 5;
  }

  return { profiler, components };
}

describe("render budget evaluation", () => {
  for (const size of [100, 1500]) {
    const snapshot = createSnapshot(size);
    const ids = Object.keys(snapshot.profiler);
    const budget: RenderBudget = {
      profiler: Object.fromEntries(
        ids.map((id) => [id, { commits: { max: 10 } }]),
      ),
      components: Object.fromEntries(ids.map((id) => [id, { max: 10 }])),
    };
    const idle = {
      profiler: {},
      components: {},
      knownTargets: { profiler: ids, components: ids },
    };

    bench(
      `evaluates a snapshot with ${size} profilers and component counters`,
      () => {
        evaluateRenderBudget(snapshot, budget);
      },
    );
    bench(
      `evaluates ${size} idle profiler and component targets after reset`,
      () => {
        evaluateRenderBudget(idle, budget);
      },
    );
  }
});

describe("browser-page stats store", () => {
  bench("records 100 profiler events and reads a snapshot", () => {
    resetBrowserPageStatsStore();

    for (let index = 0; index < 100; index += 1) {
      recordProfilerRender({
        id: `Component${index % 10}`,
        phase: index === 0 ? "mount" : "update",
        actualDuration: 1,
        baseDuration: 2,
        startTime: index,
        commitTime: index + 1,
      });
    }

    readRenderStatsSnapshot();
  });

  const ids = Object.keys(createSnapshot(1500).components);
  bench("records 1500 distinct profiler and component targets", () => {
    resetBrowserPageStatsStore();
    for (const id of ids) {
      incrementComponentRenderCount(id);
      recordProfilerRender({
        id,
        phase: "mount",
        actualDuration: 1,
        baseDuration: 2,
        startTime: 0,
        commitTime: 1,
      });
    }
  });
});
