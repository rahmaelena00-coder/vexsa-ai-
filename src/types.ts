export type ChatMode = "chat" | "study" | "social";
export type Language = "ar" | "en" | "fr" | "es" | "de" | "pt" | "it" | "tr";

export type UserRole = "admin" | "user";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role?: UserRole;
  provider: "email" | "phone" | "google";
}

export interface SocialCaption {
  vibe: string;
  text: string;
  hashtags: string[];
}

export interface SocialPayload {
  intro: string;
  captions: SocialCaption[];
}

export interface MessageImage {
  dataUrl: string;
  mimeType: string;
}

export interface MessageAudio {
  dataUrl: string;
  mimeType: string;
  durationSec: number;
}

export interface Message {
  id: string;
  role: "user" | "model";
  text: string;
  image?: MessageImage;
  images?: MessageImage[];
  audio?: MessageAudio;
  imageUrl?: string;
  imagePrompt?: string;
  isGeneratingImage?: boolean;
  imageCounted?: boolean;
  socialData?: SocialPayload;
  createdAt: number;
  error?: boolean;
  isImageError?: boolean;
  isBusyError?: boolean;
  isRetrying?: boolean;
}

export interface Conversation {
  id: string;
  mode: ChatMode;
  title: string;
  messages: Message[];
  updatedAt: number;
}
