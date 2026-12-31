import { R as RenderStatsSnapshot } from './types-DZEtEy87.js';
export { C as ComponentRenderCounts, K as KnownRenderTargets, N as NumericRenderBudget, P as ProfilerBudgetMetric, a as ProfilerRenderBudget, b as ProfilerRenderEvent, c as ProfilerRenderPhase, d as ProfilerRenderStats, e as RenderBudget, f as RenderBudgetFixture, g as RenderBudgetViolation, h as RenderMetadata, i as RenderScenarioAction } from './types-DZEtEy87.js';

declare function diffRenderStats(before: RenderStatsSnapshot, after: RenderStatsSnapshot): RenderStatsSnapshot;

export { RenderStatsSnapshot, diffRenderStats };
