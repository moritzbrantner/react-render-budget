// src/core/budget.ts
var profilerBudgetMetrics = [
  "commits",
  "mounts",
  "updates",
  "nestedUpdates",
  "totalActualDuration",
  "totalBaseDuration"
];
function normalizeMax(budget) {
  return typeof budget === "number" ? budget : budget.max;
}
function targetLookup(observed, registered = []) {
  let known;
  let available;
  return {
    get(id) {
      return Object.hasOwn(observed, id) ? observed[id] : void 0;
    },
    isRegistered(id) {
      known ??= new Set(registered);
      return known.has(id);
    },
    availableIds() {
      available ??= [.../* @__PURE__ */ new Set([...Object.keys(observed), ...registered])];
      return available.slice();
    }
  };
}
function formatAvailable(ids) {
  return ids.length > 0 ? ids.join(", ") : "none";
}
function evaluateRenderBudget(snapshot, budget) {
  const violations = [];
  const profilers = targetLookup(
    snapshot.profiler,
    snapshot.knownTargets?.profiler
  );
  const components = targetLookup(
    snapshot.components,
    snapshot.knownTargets?.components
  );
  for (const [id, profilerBudget] of Object.entries(budget.profiler ?? {})) {
    const stats = profilers.get(id);
    if (stats === void 0 && !profilers.isRegistered(id)) {
      const availableIds = profilers.availableIds();
      violations.push({
        target: "profiler",
        id,
        metric: "profiler",
        availableIds,
        message: `Profiler budget target "${id}" was not found. Available profiler budget targets: ${formatAvailable(
          availableIds
        )}.`
      });
      continue;
    }
    for (const metric of profilerBudgetMetrics) {
      const metricBudget = profilerBudget[metric];
      if (metricBudget === void 0) {
        continue;
      }
      const max = normalizeMax(metricBudget);
      const actual = stats?.[metric] ?? 0;
      if (actual > max) {
        violations.push({
          target: "profiler",
          id,
          metric,
          actual,
          max,
          availableIds: profilers.availableIds(),
          message: `Profiler budget target "${id}" metric "${metric}" exceeded budget: actual ${actual}, expected max ${max}.`
        });
      }
    }
  }
  for (const [id, componentBudget] of Object.entries(budget.components ?? {})) {
    const observed = components.get(id);
    if (observed === void 0 && !components.isRegistered(id)) {
      const availableIds = components.availableIds();
      violations.push({
        target: "component",
        id,
        metric: "renders",
        availableIds,
        message: `Component budget target "${id}" was not found. Available component budget targets: ${formatAvailable(
          availableIds
        )}.`
      });
      continue;
    }
    const actual = observed ?? 0;
    const max = normalizeMax(componentBudget);
    if (actual > max) {
      violations.push({
        target: "component",
        id,
        metric: "renders",
        actual,
        max,
        availableIds: components.availableIds(),
        message: `Component budget target "${id}" metric "renders" exceeded budget: actual ${actual}, expected max ${max}.`
      });
    }
  }
  return violations;
}
function assertRenderBudget(snapshot, budget) {
  const violations = evaluateRenderBudget(snapshot, budget);
  if (violations.length === 0) {
    return;
  }
  const detail = violations.map((violation) => `- ${violation.message}`).join("\n");
  throw new Error(`Render budget failed:
${detail}`);
}

// src/playwright/getRenderStats.ts
async function getRenderStats(page) {
  return page.evaluate(() => ({
    profiler: window.__RENDER_STATS__ ?? {},
    components: window.__COMPONENT_RENDER_COUNTS__ ?? {}
  }));
}
async function getRenderStatsWithKnownTargets(page) {
  return page.evaluate(() => {
    const profiler = window.__RENDER_STATS__ ?? {};
    const components = window.__COMPONENT_RENDER_COUNTS__ ?? {};
    const knownTargets = window.reactRenderBudgetKnownTargets;
    window.reactRenderBudgetDocumentId ??= crypto.randomUUID();
    return {
      profiler,
      components,
      knownTargets: {
        profiler: [
          .../* @__PURE__ */ new Set([
            ...Object.keys(profiler),
            ...Object.keys(knownTargets?.profiler ?? {})
          ])
        ],
        components: [
          .../* @__PURE__ */ new Set([
            ...Object.keys(components),
            ...Object.keys(knownTargets?.components ?? {})
          ])
        ]
      },
      documentId: window.reactRenderBudgetDocumentId
    };
  });
}

// src/playwright/expectRenderBudget.ts
async function expectRenderBudget(page, budget) {
  const snapshot = await getRenderStatsWithKnownTargets(page);
  assertRenderBudget(snapshot, budget);
  return {
    profiler: snapshot.profiler,
    components: snapshot.components
  };
}

// src/core/renderStatsDiff.ts
function uniqueIds(...groups) {
  return [...new Set(groups.flat())];
}
function knownProfilerIds(snapshot) {
  return uniqueIds(
    Object.keys(snapshot.profiler),
    snapshot.knownTargets?.profiler ?? []
  );
}
function knownComponentIds(snapshot) {
  return uniqueIds(
    Object.keys(snapshot.components),
    snapshot.knownTargets?.components ?? []
  );
}
function createEmptyProfilerStats(id) {
  return {
    id,
    commits: 0,
    mounts: 0,
    updates: 0,
    nestedUpdates: 0,
    totalActualDuration: 0,
    totalBaseDuration: 0,
    events: []
  };
}
function assertSameDocument(before, after) {
  if (before.documentId !== void 0 && after.documentId !== void 0 && before.documentId !== after.documentId) {
    throw new Error(
      "Cannot diff render stats: the browser document changed during the measurement window."
    );
  }
}
function subtractMonotonic(target, metric, before, after) {
  const difference = after - before;
  if (difference < 0) {
    throw new Error(
      `Cannot diff render stats: ${target} metric "${metric}" decreased from ${before} to ${after}.`
    );
  }
  return difference;
}
function diffProfilerStats(id, before, after) {
  const beforeStats = before ?? createEmptyProfilerStats(id);
  const afterStats = after ?? createEmptyProfilerStats(id);
  const commits = subtractMonotonic(
    `Profiler "${id}"`,
    "commits",
    beforeStats.commits,
    afterStats.commits
  );
  const mounts = subtractMonotonic(
    `Profiler "${id}"`,
    "mounts",
    beforeStats.mounts,
    afterStats.mounts
  );
  const updates = subtractMonotonic(
    `Profiler "${id}"`,
    "updates",
    beforeStats.updates,
    afterStats.updates
  );
  const nestedUpdates = subtractMonotonic(
    `Profiler "${id}"`,
    "nestedUpdates",
    beforeStats.nestedUpdates,
    afterStats.nestedUpdates
  );
  const totalActualDuration = subtractMonotonic(
    `Profiler "${id}"`,
    "totalActualDuration",
    beforeStats.totalActualDuration,
    afterStats.totalActualDuration
  );
  const totalBaseDuration = subtractMonotonic(
    `Profiler "${id}"`,
    "totalBaseDuration",
    beforeStats.totalBaseDuration,
    afterStats.totalBaseDuration
  );
  if (afterStats.events.length < beforeStats.events.length) {
    throw new Error(
      `Cannot diff render stats: Profiler "${id}" event count decreased from ${beforeStats.events.length} to ${afterStats.events.length}.`
    );
  }
  const events = afterStats.events.slice(beforeStats.events.length).map((event) => Object.assign({}, event));
  if (commits === 0 && mounts === 0 && updates === 0 && nestedUpdates === 0 && totalActualDuration === 0 && totalBaseDuration === 0 && events.length === 0) {
    return void 0;
  }
  return {
    id,
    commits,
    mounts,
    updates,
    nestedUpdates,
    totalActualDuration,
    totalBaseDuration,
    events
  };
}
function diffRenderStats(before, after) {
  assertSameDocument(before, after);
  const knownTargets = {
    profiler: uniqueIds(knownProfilerIds(before), knownProfilerIds(after)),
    components: uniqueIds(
      knownComponentIds(before),
      knownComponentIds(after)
    )
  };
  const profiler = {};
  const components = {};
  for (const id of knownTargets.profiler) {
    const difference = diffProfilerStats(
      id,
      before.profiler[id],
      after.profiler[id]
    );
    if (difference) {
      profiler[id] = difference;
    }
  }
  for (const id of knownTargets.components) {
    const beforeCount = before.components[id] ?? 0;
    const afterCount = after.components[id] ?? 0;
    const difference = subtractMonotonic(
      `Component "${id}"`,
      "renders",
      beforeCount,
      afterCount
    );
    if (difference > 0) {
      components[id] = difference;
    }
  }
  return {
    profiler,
    components,
    knownTargets
  };
}

// src/playwright/measureRenderScenario.ts
async function measureRenderScenario(page, action) {
  const before = await getRenderStatsWithKnownTargets(page);
  await action();
  const after = await getRenderStatsWithKnownTargets(page);
  return diffRenderStats(before, after);
}

// src/playwright/expectRenderBudgetAfter.ts
async function expectRenderBudgetAfter(page, action, budget) {
  const snapshot = await measureRenderScenario(page, action);
  assertRenderBudget(snapshot, budget);
  return snapshot;
}

// src/playwright/resetRenderStats.ts
async function resetRenderStats(page) {
  await page.evaluate(() => {
    window.__RENDER_STATS__ = {};
    window.__COMPONENT_RENDER_COUNTS__ = {};
  });
}

// src/playwright/fixture.ts
function createRenderBudgetFixture() {
  return async ({ page }, use) => {
    await use({
      reset: () => resetRenderStats(page),
      get: () => getRenderStats(page),
      expectBudget: (budget) => expectRenderBudget(page, budget),
      measure: (action) => measureRenderScenario(page, action),
      expectAfter: (action, budget) => expectRenderBudgetAfter(page, action, budget)
    });
  };
}
export {
  createRenderBudgetFixture,
  expectRenderBudget,
  expectRenderBudgetAfter,
  getRenderStats,
  measureRenderScenario,
  resetRenderStats
};
//# sourceMappingURL=playwright.js.map