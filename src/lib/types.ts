export type UserRole = 'student' | 'admin';

export type ThemeMode = 'light' | 'dark';

export type UserProfile = {
  displayName: string;
  email: string;
  role: UserRole;
  current_coc: number;
  theme: ThemeMode;
  /** Optional admin override: manually unlock up to this COC (effective unlock is max(current_coc, manual_unlock_coc)). */
  manual_unlock_coc?: number;
  /** Optional admin override: manually lock down to this COC (effective unlock is min(effective, manual_lock_coc)). */
  manual_lock_coc?: number;
};

export type AppSettings = {
  /** Passing percentage for quizzes (e.g., 75–80). */
  passing_percent: number;
};

export type LearningOutcome = {
  lo_id: string; // e.g. "lo1"
  title: string;
  /** Editor preference for video input mode. */
  video_source?: 'youtube' | 'upload';
  /** Legacy YouTube ID support. Prefer youtube_url for new data. */
  video_id?: string;
  /** Full YouTube URL (watch/share/embed). */
  youtube_url?: string;
  /** Uploaded video URL from ImageKit. */
  video_url?: string;
  /** ImageKit file id for uploaded video (used for cleanup). */
  video_file_id?: string;
  content_text: string; // Markdown recommended
  /** ImageKit-backed content images inserted in markdown. */
  content_images?: Array<{
    file_id: string;
    url: string;
  }>;
  practical_criteria?: string;
};

export type CurriculumDoc = {
  title: string;
  learning_outcomes: LearningOutcome[];
};

export type QuizQuestion = {
  q_text: string;
  options: string[];
  /** Hash of the correct option text (preferred schema). */
  correct_hash: string;
  /** Legacy fallback for older quiz docs; avoid writing new data with this field. */
  correct_index?: number;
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
