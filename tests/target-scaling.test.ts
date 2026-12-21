import { afterEach, expect, it } from "vitest";

import {
  incrementComponentRenderCount,
  readRenderStatsSnapshot,
  recordProfilerRender,
} from "../src/core/browserPageStatsStore";
import { evaluateRenderBudget } from "../src/core/budget";

afterEach(() => {
  delete window.reactRenderBudgetKnownTargets;
  delete window.__RENDER_STATS__;
  delete window.__COMPONENT_RENDER_COUNTS__;
});

function countScans<T extends object>(values: T) {
  let scans = 0;
  return {
    values: new Proxy(values, {
      ownKeys(target) {
        scans++;
        return Reflect.ownKeys(target);
      },
    }),
    scans: () => scans,
  };
}

it("enumerates registered targets at snapshot time only", () => {
  const profiler = countScans<Record<string, true>>({});
  const components = countScans<Record<string, true>>({});
  window.reactRenderBudgetKnownTargets = {
    profiler: profiler.values,
    components: components.values,
  };
  for (const id of ["Editor", "Canvas", "Editor"]) {
    recordProfilerRender({
      id,
      phase: "update",
      actualDuration: 1,
      baseDuration: 2,
      startTime: 0,
      commitTime: 1,
    });
    incrementComponentRenderCount(id);
  }

  expect([profiler.scans(), components.scans()]).toEqual([0, 0]);
  const snapshot = readRenderStatsSnapshot();
  expect(snapshot.profiler.Editor?.commits).toBe(2);
  expect(snapshot.components.Editor).toBe(2);
  expect(snapshot.knownTargets).toEqual({
    profiler: ["Editor", "Canvas"],
    components: ["Editor", "Canvas"],
  });
  expect([profiler.scans(), components.scans()]).toEqual([1, 1]);
});

it("builds ordered target lists once per failing category and skips them on success", () => {
  const profiler = countScans({});
  const components = countScans({ Row: 1, Icon: 2 });
  const snapshot = {
    profiler: profiler.values,
    components: components.values,
    knownTargets: { profiler: ["Panel", "Menu"], components: ["Icon", "Idle"] },
  };
  expect(
    evaluateRenderBudget(snapshot, {
      profiler: { Panel: { commits: 0 }, Menu: { updates: 0 } },
      components: { Row: 1, Icon: 2, Idle: 0 },
    }),
  ).toEqual([]);
  expect([profiler.scans(), components.scans()]).toEqual([0, 0]);

  const violations = evaluateRenderBudget(snapshot, {
    profiler: { Missing: { commits: 0 }, Unknown: { updates: 0 } },
    components: { Row: 0, Missing: 0 },
  });
  expect(violations.map(({ availableIds }) => availableIds)).toEqual([
    ["Panel", "Menu"],
    ["Panel", "Menu"],
    ["Row", "Icon", "Idle"],
    ["Row", "Icon", "Idle"],
  ]);
  expect([profiler.scans(), components.scans()]).toEqual([1, 1]);
});
