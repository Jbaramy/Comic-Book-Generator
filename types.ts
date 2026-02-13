
export type AspectRatio = "1:1" | "4:3" | "16:9" | "9:16" | "3:4";
export type ReferenceType = "realistic" | "comic";

export interface Character {
  id: string;
  name: string;
  description: string;
  imageUrl: string; // Base64
}

export interface Panel {
  id: string;
  pageNumber: number;
  narration: string;
  prompt: string;
  imageUrl: string | null;
  status: 'idle' | 'analyzing' | 'clarifying' | 'generating' | 'completed' | 'error';
  clarifyingQuestions?: string[];
  answers?: string[];
}

export interface ComicProject {
  id: string;
  title: string;
  characters: Character[];
  panels: Panel[];
  aspectRatio: AspectRatio;
  referenceType: ReferenceType;
  artStyle: string;
}
