import type { FileEngine } from './types';
import { DemoEngine } from './demoEngine';
import { NativeEngine, hasNativeBridge } from './nativeEngine';

export * from './types';

export type EngineMode = 'auto' | 'demo' | 'native';

export function createEngine(mode: EngineMode = 'auto'): FileEngine {
  if (mode === 'demo') return new DemoEngine();
  if (mode === 'native') return new NativeEngine();
  return hasNativeBridge() ? new NativeEngine() : new DemoEngine();
}

export function engineAvailable(mode: EngineMode): boolean {
  if (mode === 'demo') return true;
  if (mode === 'native') return hasNativeBridge();
  return true;
}
