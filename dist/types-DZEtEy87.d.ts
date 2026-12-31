type ProfilerRenderPhase = "mount" | "update" | "nested-update";
type RenderMetadata = Record<string, unknown>;
interface ProfilerRenderEvent {
    id: string;
    phase: ProfilerRenderPhase;
    actualDuration: number;
    baseDuration: number;
    startTime: number;
    commitTime: number;
    metadata?: RenderMetadata;
}
interface ProfilerRenderStats {
    id: string;
    commits: number;
    mounts: number;
    updates: number;
    nestedUpdates: number;
    totalActualDuration: number;
    totalBaseDuration: number;
    events: ProfilerRenderEvent[];
}
type ComponentRenderCounts = Record<string, number>;
interface KnownRenderTargets {
    profiler: string[];
    components: string[];
}
interface RenderStatsSnapshot {
    profiler: Record<string, ProfilerRenderStats>;
    components: ComponentRenderCounts;
    knownTargets?: KnownRenderTargets;
    documentId?: string;
}
type ProfilerBudgetMetric = "commits" | "mounts" | "updates" | "nestedUpdates" | "totalActualDuration" | "totalBaseDuration";
type NumericRenderBudget = number | {
    max: number;
};
type ProfilerRenderBudget = Partial<Record<ProfilerBudgetMetric, NumericRenderBudget>>;
interface RenderBudget {
    profiler?: Record<string, ProfilerRenderBudget>;
    components?: Record<string, NumericRenderBudget>;
}
interface RenderBudgetViolation {
    target: "profiler" | "component";
    id: string;
    metric: string;
    actual?: number;
    max?: number;
    availableIds: string[];
    message: string;
}
type RenderScenarioAction = () => unknown | Promise<unknown>;
interface RenderBudgetFixture {
    reset: () => Promise<void>;
    get: () => Promise<RenderStatsSnapshot>;
    expectBudget: (budget: RenderBudget) => Promise<RenderStatsSnapshot>;
    measure: (action: RenderScenarioAction) => Promise<RenderStatsSnapshot>;
    expectAfter: (action: RenderScenarioAction, budget: RenderBudget) => Promise<RenderStatsSnapshot>;
}
declare global {
    interface Window {
        __RENDER_STATS__?: Record<string, ProfilerRenderStats>;
        __COMPONENT_RENDER_COUNTS__?: ComponentRenderCounts;
        reactRenderBudgetKnownTargets?: {
            profiler: Record<string, true>;
            components: Record<string, true>;
        };
        reactRenderBudgetDocumentId?: string;
    }
}

export type { ComponentRenderCounts as C, KnownRenderTargets as K, NumericRenderBudget as N, ProfilerBudgetMetric as P, RenderStatsSnapshot as R, ProfilerRenderBudget as a, ProfilerRenderEvent as b, ProfilerRenderPhase as c, ProfilerRenderStats as d, RenderBudget as e, RenderBudgetFixture as f, RenderBudgetViolation as g, RenderMetadata as h, RenderScenarioAction as i };
