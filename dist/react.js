// src/react/RenderProfiler.tsx
import {
  Profiler,
  useCallback
} from "react";

// src/core/browserPageStatsStore.ts
function hasWindow() {
  return typeof window !== "undefined";
}
function getKnownRenderTargetRegistry() {
  if (!hasWindow()) {
    return void 0;
  }
  window.reactRenderBudgetKnownTargets ??= {
    profiler: {},
    components: {}
  };
  return window.reactRenderBudgetKnownTargets;
}
function registerProfilerTarget(id) {
  const registry = getKnownRenderTargetRegistry();
  if (registry) {
    registry.profiler[id] = true;
  }
}
function registerComponentTarget(name) {
  const registry = getKnownRenderTargetRegistry();
  if (registry) {
    registry.components[name] = true;
  }
}
function createEmptyRenderStats() {
  return {};
}
function createEmptyComponentRenderCounts() {
  return {};
}
function getActivityStore() {
  if (!hasWindow()) {
    return void 0;
  }
  window.__RENDER_STATS__ ??= createEmptyRenderStats();
  window.__COMPONENT_RENDER_COUNTS__ ??= createEmptyComponentRenderCounts();
  return {
    profiler: window.__RENDER_STATS__,
    components: window.__COMPONENT_RENDER_COUNTS__
  };
}
function recordProfilerRender(event) {
  registerProfilerTarget(event.id);
  const store = getActivityStore();
  if (!store) {
    return;
  }
  const current = store.profiler[event.id] ?? {
    id: event.id,
    commits: 0,
    mounts: 0,
    updates: 0,
    nestedUpdates: 0,
    totalActualDuration: 0,
    totalBaseDuration: 0,
    events: []
  };
  current.commits += 1;
  current.totalActualDuration += event.actualDuration;
  current.totalBaseDuration += event.baseDuration;
  current.events.push(event);
  if (event.phase === "mount") {
    current.mounts += 1;
  } else if (event.phase === "nested-update") {
    current.nestedUpdates += 1;
  } else {
    current.updates += 1;
  }
  store.profiler[event.id] = current;
}
function incrementComponentRenderCount(name) {
  registerComponentTarget(name);
  const store = getActivityStore();
  if (!store) {
    return;
  }
  store.components[name] = (store.components[name] ?? 0) + 1;
}

// src/react/RenderProfiler.tsx
import { Fragment, jsx } from "react/jsx-runtime";
function RenderProfiler({
  id,
  children,
  enabled = true,
  metadata
}) {
  const handleRender = useCallback(
    (profilerId, phase, actualDuration, baseDuration, startTime, commitTime) => {
      recordProfilerRender({
        id: profilerId,
        phase,
        actualDuration,
        baseDuration,
        startTime,
        commitTime,
        ...metadata === void 0 ? {} : { metadata }
      });
    },
    [metadata]
  );
  if (!enabled) {
    return /* @__PURE__ */ jsx(Fragment, { children });
  }
  return /* @__PURE__ */ jsx(Profiler, { id, onRender: handleRender, children });
}

// src/react/useRenderCounter.ts
function useRenderCounter(name) {
  incrementComponentRenderCount(name);
}

// src/react/withRenderCounter.tsx
import { createElement } from "react";
function withRenderCounter(Component, name) {
  function WithRenderCounter(props) {
    incrementComponentRenderCount(name);
    return createElement(Component, props);
  }
  WithRenderCounter.displayName = `withRenderCounter(${Component.displayName ?? Component.name ?? name})`;
  return WithRenderCounter;
}
export {
  RenderProfiler,
  useRenderCounter,
  withRenderCounter
};
//# sourceMappingURL=react.js.map