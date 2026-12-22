import type { Timestamp } from 'firebase/firestore';

export type SocialPlatform =
  | 'Instagram'
  | 'TikTok'
  | 'Facebook'
  | 'WhatsApp'
  | 'X'
  | 'LinkedIn'
  | 'Pinterest'
  | 'Website'
  | 'Referral';

export type LeadStatus = 'New' | 'Contacted' | 'Booked' | 'Converted';

export type AppointmentStatus = 'confirmed' | 'rescheduled' | 'completed' | 'cancelled';

export type BlogCategory = 'Hair Care' | 'Protective Styles' | 'Color Guide' | 'Salon News';

export type AppView = 'home' | 'book' | 'blog' | 'dashboard' | 'account';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  photoURL?: string;
  hairNotes?: string;
  preferredStylist?: string;
  preferredPlatform: SocialPlatform;
  socialHandle?: string;
  notificationsEnabled: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPublic {
  uid: string;
  displayName: string;
  photoURL?: string;
  preferredPlatform: SocialPlatform;
  role: 'client' | 'admin';
  joinedAt: Timestamp;
}

export interface Lead {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  email: string;
  socialPlatform: SocialPlatform;
  status: LeadStatus;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Appointment {
  id: string;
  userId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  serviceId: string;
  serviceName: string;
  stylistName: string;
  priceZar: number;
  durationMinutes: number;
  date: string;
  timeSlot: string;
  status: AppointmentStatus;
  notes?: string;
  referenceCode: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface BlogPost {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  readMinutes: number;
  coverImage?: string;
  published: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  publishedDateLabel?: string;
  isEditorial?: boolean;
}

export interface ChatThread {
  id: string;
  clientId: string;
  clientName: string;
  lastMessage: string;
  lastSenderRole: 'client' | 'admin';
  status: 'open' | 'resolved';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'client' | 'admin';
  text: string;
  createdAt: Timestamp;
}

export interface SalonService {
  id: string;
  name: string;
  category: string;
  durationMinutes: number;
  priceZar: number;
  summary: string;
  image?: string;
  featured?: boolean;
}

export interface Stylist {
  id: string;
  name: string;
  title: string;
  specialty: string;
  experienceYears: number;
  image?: string;
}
