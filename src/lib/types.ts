export type UserRole = 'student' | 'admin';

export type ThemeMode = 'light' | 'dark';

export type UserProfile = {
  displayName: string;
  email: string;
  role: UserRole;
  current_coc: number;
  theme: ThemeMode;
};

export type LearningOutcome = {
  lo_id: string; // e.g. "lo1"
  title: string;
  video_id: string; // YouTube video id
  content_text: string; // Markdown recommended
  image_url?: string; // External link (Imgur/Drive)
};

export type CurriculumDoc = {
  title: string;
  learning_outcomes: LearningOutcome[];
};

export type QuizQuestion = {
  q_text: string;
  options: string[];
  correct_index: number;
};

export type QuizDoc = {
  questions: QuizQuestion[];
};

export type ProgressDoc = {
  lo_id: string; // e.g. "coc1_lo1"
  score: number; // 0..20
  passed: boolean;
  timestamp?: unknown; // ServerTimestamp
};
