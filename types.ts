
export type AspectRatio = "1:1" | "4:3" | "16:9" | "9:16" | "3:4";
export type ReferenceType = "realistic" | "comic";

export interface Character {
  id: string;
  name: string;
  description: string;
  imageUrl: string; // Base64
  size?: string; // e.g. "Tall", "Petite", "Muscular", "Average"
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
  aspectRatio?: AspectRatio; // Per-panel aspect ratio
  
  // New fields for per-panel character management
  characterIds: string[]; // IDs of characters present in this specific panel
  characterOverrides: { [characterId: string]: string }; // Map ID -> Custom Description/Costume for this panel
}

export interface Story {
  id: string;
  title: string;
  actPremise?: string; // Overall goal/setting for this act
  panels: Panel[];
  activeCharacterIds: string[]; // IDs of characters selected for this specific issue/story
}

export interface ComicProject {
  id: string;
  title: string;
  characters: Character[];
  stories: Story[];
  activeStoryId: string;
  aspectRatio: AspectRatio;
  referenceType: ReferenceType;
  artStyle: string;
  isProMode?: boolean;
}
