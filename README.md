# react-render-budget

Measure React render counts and render budgets in Playwright tests.

`react-render-budget` gives you small, explicit instrumentation tools for tests:

- `RenderProfiler` records React Profiler commits for a subtree.
- `withRenderCounter` records component function render calls.
- `useRenderCounter` records render calls from inside a component, including renders it triggers itself.
- Playwright helpers reset, read, diff, measure, and assert render budgets from the browser page.

There is no global React patching, monkey-patching, automatic instrumentation, framework coupling, or hard-coded component naming. Apps only record stats where they explicitly render or wrap these helpers.

## Installation

```sh
npm install --save-dev react-render-budget
```

Install the peer dependencies you use in the consuming project:

```sh
npm install react
npm install --save-dev @playwright/test
```

`react` is a peer dependency. `@playwright/test` is an optional peer dependency, so projects that only import `react-render-budget/react` do not need Playwright installed.

## Basic Usage

Wrap a subtree with `RenderProfiler`:

```tsx
import { RenderProfiler } from "react-render-budget/react";

export function TestApp() {
  return (
    <RenderProfiler id="TimelineEditor">
      <TimelineEditor />
    </RenderProfiler>
  );
}
```

`RenderProfiler` accepts:

- `id: string`
- `children: React.ReactNode`
- `enabled?: boolean`
- `metadata?: Record<string, unknown>`

It records committed React Profiler events in an internal browser-page stats store. Prefer `RenderProfiler` as the default budget target for committed subtree work.

## Terminology

A render budget is an upper bound on allowed render work during a measurement window. A measurement window can start after `resetRenderStats(page)`, or it can be defined immutably by comparing snapshots before and after one explicit action.

A budget target is the string key used for profiler stats or component render counts. Profiler budget targets come from `RenderProfiler` ids, and component budget targets come from `withRenderCounter` names.

Known targets are registered independently from their activity counts. This lets a budget distinguish a real zero-render result from a target name that was never instrumented.

A **render stats snapshot** is the serializable view of profiler commits and component function-call counts collected during a window. A **budget assertion** compares that snapshot with upper bounds and reports a **budget violation** for each missing target or exceeded metric. A missing target is not an observed zero. Profiler instrumentation records committed work; component render counters can also include calls from abandoned concurrent renders. These are different metrics, not interchangeable names for the same event.

## Component Render Counter

Use `withRenderCounter` when you need exact component function render calls:

```tsx
import { withRenderCounter } from "react-render-budget/react";

const CountedTimelineItem = withRenderCounter(TimelineItem, "TimelineItem");
```

It increments the named component render count in the internal browser-page stats store each time the wrapped component function renders.

`RenderProfiler` and `withRenderCounter` measure different things:

- `RenderProfiler` measures committed subtree renders through React's built-in Profiler.
- `withRenderCounter` measures component function render calls, including calls that may not map one-to-one to committed subtree updates.

Use component render counts for hot spots and diagnosis when subtree-level Profiler stats are too broad.

### Counting self-triggered renders

`withRenderCounter` counts calls of its wrapper, and the wrapper only runs when the parent renders it. A component that re-renders because of its own state, a context it reads, or an external store re-runs without its wrapper, so those renders are not counted.

Call `useRenderCounter` inside the component to count every call of the component function, whatever triggered it:

```tsx
import { useRenderCounter } from "react-render-budget/react";

function TimelineCursor() {
  useRenderCounter("TimelineCursor");
  const time = usePlaybackTime(); // context or store subscription
  return <Cursor time={time} />;
}
```

Both record into the same component budget targets, so budgets and helpers treat them alike. Use the same name for one target in one place only; duplicate names aggregate.

## Playwright Helpers

```ts
import {
  expectRenderBudget,
  getRenderStats,
  resetRenderStats,
} from "react-render-budget/playwright";

test("selecting a clip stays within render budget", async ({ page }) => {
  await page.goto("/timeline");

  await resetRenderStats(page);
  await page.getByText("Clip 1").click();

  const stats = await getRenderStats(page);
  console.log(stats);

  await expectRenderBudget(page, {
    profiler: {
      TimelineEditor: {
        commits: { max: 3 },
        updates: { max: 2 },
        totalActualDuration: { max: 16 },
      },
    },
    components: {
      TimelineItem: { max: 10 },
      LayerRow: { max: 5 },
    },
  });
});
```

Component budgets also support numeric shorthand:

```ts
await expectRenderBudget(page, {
  components: {
    TimelineItem: 10,
  },
});
```

`resetRenderStats(page)` clears measured activity without forgetting which profiler and component targets have already been observed on the page. A known target that records no work after reset can therefore be asserted at zero:

```ts
await resetRenderStats(page);
await page.getByText("Unrelated control").click();

await expectRenderBudget(page, {
  components: {
    TimelineItem: 0,
  },
});
```

An unknown target still fails closed instead of being treated as zero.

## Immutable Scenario Measurement

For interaction budgets, prefer measuring one explicit action from immutable before and after snapshots. This avoids destructive resets and keeps startup work separate from the action being tested:

```ts
import {
  expectRenderBudgetAfter,
  measureRenderScenario,
} from "react-render-budget/playwright";

const measurement = await measureRenderScenario(page, () =>
  page.getByText("Clip 1").click(),
);

expect(measurement.components.TimelineItem).toBe(1);

await expectRenderBudgetAfter(
  page,
  () => page.getByText("Clip 2").click(),
  {
    profiler: {
      TimelineEditor: { updates: 1 },
    },
    components: {
      TimelineItem: 1,
      StableToolbar: 0,
    },
  },
);
```

`measureRenderScenario` captures a snapshot, awaits the supplied action, captures another snapshot, and returns `diffRenderStats(before, after)`. The action should include any application-specific waiting needed to define the end of the scenario. The helper does not add arbitrary sleeps or hidden stabilization rules.

Each enriched measurement snapshot also carries an internal per-document identity. If the supplied action performs a full-page navigation or otherwise replaces the browser document, the comparison fails closed instead of subtracting counters from unrelated document epochs.

`diffRenderStats` is also exported from the package root for pure snapshot comparison. It rejects mismatched document identities and counters that move backwards, so cross-document and reset-crossing comparisons fail instead of producing false zero or negative render work.

## Playwright Fixture

```ts
import { test as base, expect } from "@playwright/experimental-ct-react";
import type { RenderBudgetFixture } from "react-render-budget";
import { createRenderBudgetFixture } from "react-render-budget/playwright";

export const test = base.extend<{
  renderStats: RenderBudgetFixture;
}>({
  renderStats: createRenderBudgetFixture(),
});

export { expect };
```

Then use it in a component or browser test:

```tsx
test("selecting a clip stays within render budget", async ({
  mount,
  page,
  renderStats,
}) => {
  await mount(
    <RenderProfiler id="TimelineEditor">
      <TimelineEditor />
    </RenderProfiler>,
  );

  await renderStats.expectAfter(
    () => page.getByText("Clip 1").click(),
    {
      profiler: {
        TimelineEditor: {
          updates: { max: 2 },
        },
      },
    },
  );
});
```

The fixture keeps the existing `reset`, `get`, and `expectBudget` helpers and adds `measure(action)` plus `expectAfter(action, budget)` for immutable interaction windows. It works with Playwright component tests and normal browser/e2e tests, as long as the app imports and renders the React instrumentation.

## Metrics

Profiler stats are stored by profiler budget target id:

- `commits`: total committed Profiler callbacks.
- `mounts`: commits where the Profiler phase is `mount`.
- `updates`: commits where the Profiler phase is `update`.
- `nestedUpdates`: commits where the Profiler phase is `nested-update`.
- `totalActualDuration`: sum of React Profiler `actualDuration`.
- `totalBaseDuration`: sum of React Profiler `baseDuration`.
- `events`: raw Profiler events with `id`, `phase`, `actualDuration`, `baseDuration`, `startTime`, `commitTime`, and optional `metadata`.

`metadata` is diagnostic event data. It is not used for aggregation, grouping, or budget evaluation.

Component counts are stored by component budget target name:

- `components[name]`: number of times the wrapped component function rendered.

If multiple profilers use the same `id`, or multiple component wrappers use the same name, their stats intentionally aggregate under that shared budget target.

## Caveats

Run authoritative render-budget tests against a production-like build and calibrate budgets in the same environment where they are enforced. Profiler budgets require React's profiling-capable production bundle; a standard production React bundle may omit Profiler callbacks. Development React behavior, including StrictMode double invocation, can distort render counts compared with production builds.

Concurrent rendering can start work that is later abandoned. `RenderProfiler` records committed Profiler events. `withRenderCounter` and `useRenderCounter` record component function calls, including calls that may not commit.

Use upper-bound budgets, not exact render counts. Render counts can change across React versions, development modes, and harmless implementation details.

Duration metrics such as `totalActualDuration` and `totalBaseDuration` are more environment-sensitive than render counts. Treat duration budgets as advanced checks calibrated to a consistent browser and CI environment.

## API Reference

```ts
// react-render-budget/react
export { RenderProfiler } from "react-render-budget/react";
export { withRenderCounter } from "react-render-budget/react";
export { useRenderCounter } from "react-render-budget/react";

// react-render-budget/playwright
export { resetRenderStats } from "react-render-budget/playwright";
export { getRenderStats } from "react-render-budget/playwright";
export { expectRenderBudget } from "react-render-budget/playwright";
export { measureRenderScenario } from "react-render-budget/playwright";
export { expectRenderBudgetAfter } from "react-render-budget/playwright";
export { createRenderBudgetFixture } from "react-render-budget/playwright";

// react-render-budget
export { diffRenderStats } from "react-render-budget";
export type {
  RenderBudget,
  RenderStatsSnapshot,
  ProfilerRenderStats,
  ComponentRenderCounts,
  KnownRenderTargets,
  RenderScenarioAction,
  RenderBudgetFixture,
} from "react-render-budget";
```

## Example

See `examples/playwright-react` for a tiny Vite React app with a Playwright test.
The example runs Playwright against Vite preview and aliases `react-dom/client` to `react-dom/profiling` so production-like Profiler callbacks are available.

From the package root:

```sh
npm install
npm run build
cd examples/playwright-react
npm install
npm test
```

## Measuring instrumentation overhead

Run `npm run bench` to compare recording, active budgets and idle budgets after reset. Add a target count to the size list in `benchmarks/render-budget.bench.ts` to exercise both evaluation cases. Compare results on the same machine and runtime.

Recording updates the named target directly. A snapshot enumerates registered targets. Passing budgets use direct lookups and build a membership set only when checking unobserved targets. Failed budgets also include the available names, so their cost depends on the size of the diagnostics.

## Publishing Checklist

1. Run tests
2. Run typecheck
3. Run build
4. Run npm pack --dry-run
5. Inspect package contents
6. Publish with npm publish --access public, or configure trusted publishing
