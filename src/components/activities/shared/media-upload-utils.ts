'use client';

import { useCallback } from 'react';

// Shared constants
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB
export const MAX_IMAGES = 20;
export const MAX_VIDEOS = 10;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/mpeg',
  'video/quicktime',
  'video/x-msvideo',
  'video/webm',
];

export interface UploadingFile {
  file: File;
  preview: string;
  progress: number;
  error?: string;
  uploaded?: { id: number; url: string };
  type: 'image' | 'video';
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  type?: 'image' | 'video';
}

/**
 * Shared media upload utilities and validation logic
 * Used by both ActivityMediaUpload and ActivityMediaManager
 */

export const useMediaUploadValidation = () => {
  const validateFile = useCallback((file: File): FileValidationResult => {
    const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
    const isVideo = ALLOWED_VIDEO_TYPES.includes(file.type);

    if (!isImage && !isVideo) {
      return {
        valid: false,
        error: `${file.name}: Formato no permitido.`,
      };
    }

    if (isImage && file.size > MAX_IMAGE_SIZE) {
      return {
        valid: false,
        error: `${file.name}: La imagen excede el tamaño máximo de ${(MAX_IMAGE_SIZE / (1024 * 1024)).toFixed(0)}MB.`,
      };
    }

    if (isVideo && file.size > MAX_VIDEO_SIZE) {
      return {
        valid: false,
        error: `${file.name}: El video excede el tamaño máximo de ${(MAX_VIDEO_SIZE / (1024 * 1024)).toFixed(0)}MB.`,
      };
    }

    return {
      valid: true,
      type: isImage ? 'image' : 'video',
    };
  }, []);

  const checkLimits = useCallback(
    (
      existingImageCount: number,
      existingVideoCount: number,
      newImageCount: number,
      newVideoCount: number
    ): string[] => {
      const errors: string[] = [];

      if (existingImageCount + newImageCount > MAX_IMAGES) {
        errors.push(`No puedes subir más de ${MAX_IMAGES} imágenes por actividad.`);
      }

      if (existingVideoCount + newVideoCount > MAX_VIDEOS) {
        errors.push(`No puedes subir más de ${MAX_VIDEOS} videos por actividad.`);
      }

      return errors;
    },
    []
  );

  return {
    validateFile,
    checkLimits,
  };
};

/**
 * Format file size to human readable string
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
};

/**
 * Get file type category
 */
export const getFileTypeCategory = (mimeType: string): 'image' | 'video' | 'unknown' => {
  if (ALLOWED_IMAGE_TYPES.includes(mimeType)) return 'image';
  if (ALLOWED_VIDEO_TYPES.includes(mimeType)) return 'video';
  return 'unknown';
};
