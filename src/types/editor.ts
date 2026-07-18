export interface BlockContent {
  type: string;
  content?: BlockContent[];
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

export interface EditorBlock {
  id: string;
  type: string;
  content: BlockContent;
  order: number;
}
