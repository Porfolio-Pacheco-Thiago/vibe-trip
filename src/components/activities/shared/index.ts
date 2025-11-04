/**
 * Shared Activity Components
 * Centralized exports for reusable activity-related components
 */

// Card Components
export { default as ActivityCardGrid } from './activity-card-grid';
export { default as ActivityCardList } from '../activity-card-list';

// Media Components
export { default as ActivityImageCarousel } from './activity-image-carousel';

// Loading & Empty States
export {
  ActivityListLoading,
  ActivityFormLoading,
  EmptyState,
} from './activity-loading-states';

// Media Upload Utilities
export {
  useMediaUploadValidation,
  formatFileSize,
  getFileTypeCategory,
  MAX_IMAGE_SIZE,
  MAX_VIDEO_SIZE,
  MAX_IMAGES,
  MAX_VIDEOS,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
} from './media-upload-utils';

export type { UploadingFile, FileValidationResult } from './media-upload-utils';
