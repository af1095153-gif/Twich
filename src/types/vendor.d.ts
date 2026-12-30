declare module "gifuct-js" {
  export interface ParsedGif {
    lsd: { width: number; height: number };
  }
  export interface DecompressedFrame {
    dims: { width: number; height: number; left: number; top: number };
    disposalType: number;
    delay: number;
    patch: Uint8ClampedArray;
  }
  export function parseGIF(buffer: ArrayBuffer): ParsedGif;
  export function decompressFrames(gif: ParsedGif, buildPatch: boolean): DecompressedFrame[];
}

declare module "gifenc" {
  export interface GifWriter {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options?: {
        palette?: number[][];
        delay?: number;
        transparent?: boolean;
        transparentIndex?: number;
        dispose?: number;
      }
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(): GifWriter;
  export function quantize(
    rgba: Uint8ClampedArray,
    maxColors: number,
    options?: { format?: string; oneBitAlpha?: boolean }
  ): number[][];
  export function applyPalette(
    rgba: Uint8ClampedArray,
    palette: number[][],
    format?: string
  ): Uint8Array;
}

declare module "pica" {
  export interface PicaInstance {
    resize(
      from: HTMLCanvasElement | HTMLImageElement,
      to: HTMLCanvasElement,
      options?: {
        quality?: number;
        alpha?: boolean;
        unsharpAmount?: number;
        unsharpRadius?: number;
        unsharpThreshold?: number;
      }
    ): Promise<HTMLCanvasElement>;
  }
  export default function Pica(options?: { features?: string[] }): PicaInstance;
}
