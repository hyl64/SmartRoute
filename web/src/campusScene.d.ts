import type { Point } from "./api";
export function createCampus(
  stage: HTMLElement,
  redraw: () => void,
  lost: () => void,
): {
  project(point: Point): Point;
  reset(x?: number, z?: number, zoom?: number): void;
  zoom(factor: number): void;
  readonly scale: number;
  readonly bearing: number;
  night(dark: boolean): void;
  dispose(): void;
};
