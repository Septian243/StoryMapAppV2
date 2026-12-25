export type LocationPrivacy = 'EXACT' | 'APPROXIMATE';

export interface Category {
  id: string;
  slug: string;
  nameId: string;
  nameEn: string;
  colorHex: string;
  iconName: string;
  isActive?: boolean;
}

export interface StoryPhoto {
  id: string;
  imageUrl: string;
  sortOrder: number;
}

export interface StoryAuthor {
  id: string;
  username: string;
  name: string;
  avatarUrl: string | null;
}

export interface StoryItem {
  id: string;
  clientTempId?: string | null;
  title: string;
  content: string;
  locationName: string;
  locationPrivacy: LocationPrivacy;
  displayLat: number;
  displayLng: number;
  isHidden?: boolean;
  createdAt: string;
  updatedAt: string;
  author: StoryAuthor;
  category: Category;
  photos: StoryPhoto[];
  coverUrl: string | null;
  likesCount: number;
  commentsCount: number;
  isLiked?: boolean;
  isBookmarked?: boolean;
}

export interface MapPinItem {
  id: string;
  title: string;
  locationName: string;
  locationPrivacy: LocationPrivacy;
  displayLat: number;
  displayLng: number;
  thumbnailUrl: string | null;
  category: Category;
  author: Pick<StoryAuthor, 'id' | 'username' | 'name'>;
}
