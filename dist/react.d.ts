import * as react from 'react';
import { ReactNode, ComponentType } from 'react';
import { h as RenderMetadata } from './types-DZEtEy87.js';

interface RenderProfilerProps {
    id: string;
    children: ReactNode;
    enabled?: boolean;
    metadata?: RenderMetadata;
}
declare function RenderProfiler({ id, children, enabled, metadata, }: RenderProfilerProps): react.JSX.Element;

/**
 * Records one component render for `name` each time the calling component function runs.
 *
 * Unlike `withRenderCounter`, which counts calls of its wrapper, the hook also counts renders
 * that the component triggers itself through its own state, context, or external stores,
 * because those re-run the component without re-running a wrapper around it.
 */
declare function useRenderCounter(name: string): void;

declare function withRenderCounter<Props extends object>(Component: ComponentType<Props>, name: string): ComponentType<Props>;

export { RenderProfiler, type RenderProfilerProps, useRenderCounter, withRenderCounter };
