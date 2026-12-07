import type { Visibility } from "./types";

export interface SampleKb {
  model: string;
  docs: {
    id: string;
    title: string;
    fileName: string;
    size: number;
    visibility: Visibility;
    chunks: { headingPath: string[]; text: string; position: number; embedding: string }[];
  }[];
}
