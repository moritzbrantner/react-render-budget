import { Page, TestFixture } from '@playwright/test';
import { e as RenderBudget, R as RenderStatsSnapshot, i as RenderScenarioAction, f as RenderBudgetFixture } from './types-DZEtEy87.js';

declare function expectRenderBudget(page: Page, budget: RenderBudget): Promise<RenderStatsSnapshot>;

declare function expectRenderBudgetAfter(page: Page, action: RenderScenarioAction, budget: RenderBudget): Promise<RenderStatsSnapshot>;

declare function createRenderBudgetFixture(): TestFixture<RenderBudgetFixture, {
    page: Page;
}>;

declare function getRenderStats(page: Page): Promise<RenderStatsSnapshot>;

declare function measureRenderScenario(page: Page, action: RenderScenarioAction): Promise<RenderStatsSnapshot>;

declare function resetRenderStats(page: Page): Promise<void>;

export { createRenderBudgetFixture, expectRenderBudget, expectRenderBudgetAfter, getRenderStats, measureRenderScenario, resetRenderStats };
