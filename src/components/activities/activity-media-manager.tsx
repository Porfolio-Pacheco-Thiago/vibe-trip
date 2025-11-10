"use client";

import type React from "react";
import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Upload, ImageIcon, Video, AlertCircle, Loader2, CheckCircle2, Trash2, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  activityMediaService,
  type ActivityImageOut,
  type ActivityVideoOut,
} from "@/services/activityMediaService";
import { Alert, AlertIcon, AlertTitle, AlertDescription } from "@/components/ui/alert-1";
import Image from "next/image";

interface ActivityMediaManagerProps {
  activityId: number;
  token: string;
  disabled?: boolean;
}

interface UploadingFile {
  file: File;
  preview: string;
  progress: number;
  error?: string;
  type: 'image' | 'video';
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 100 * 1024 * 1024;
const MAX_IMAGES = 20;
const MAX_VIDEOS = 10;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/mpeg', 'video/quicktime', 'video/x-msvideo', 'video/webm'];

export default function ActivityMediaManager({
  activityId,
  token,
  disabled = false,
}: ActivityMediaManagerProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [existingImages, setExistingImages] = useState<ActivityImageOut[]>([]);
  const [existingVideos, setExistingVideos] = useState<ActivityVideoOut[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [deletingIds, setDeletingIds] = useState<Set<number>>(new Set());

  // Load existing media
  useEffect(() => {
    const loadExistingMedia = async () => {
      try {
        setLoadingExisting(true);
        console.log('📦 ActivityMediaManager: Loading media for activity:', activityId);
        const [images, videos] = await Promise.all([
          activityMediaService.getImages(activityId),
          activityMediaService.getVideos(activityId),
        ]);
        console.log('✅ ActivityMediaManager: Loaded', images.length, 'images and', videos.length, 'videos');
        console.log('🖼️ Images:', images);
        console.log('🎥 Videos:', videos);
        setExistingImages(images);
        setExistingVideos(videos);
      } catch (err) {
        console.error('❌ ActivityMediaManager: Error loading existing media:', err);
        // Don't show error for empty results
        if (err instanceof Error && !err.message.includes('404')) {
          setError('Error al cargar medios existentes');
        }
      } finally {
        setLoadingExisting(false);
      }
    };

    loadExistingMedia();
  }, [activityId]);

  const validateFile = (file: File): { valid: boolean; error?: string; type?: 'image' | 'video' } => {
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
  };

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;

      setError(null);
      const fileArray = Array.from(files);
      
      const validFilesData: Array<{ file: File; type: 'image' | 'video' }> = [];
      const errors: string[] = [];

      // Validate and categorize files
      fileArray.forEach((file) => {
        const validation = validateFile(file);
        if (!validation.valid || !validation.type) {
          errors.push(validation.error!);
        } else {
          validFilesData.push({ file, type: validation.type });
        }
      });

      // Check limits
      const totalImages = existingImages.length + uploadingFiles.filter(f => f.type === 'image').length + validFilesData.filter(f => f.type === 'image').length;
      const totalVideos = existingVideos.length + uploadingFiles.filter(f => f.type === 'video').length + validFilesData.filter(f => f.type === 'video').length;

      if (totalImages > MAX_IMAGES) {
        errors.push(`No puedes subir más de ${MAX_IMAGES} imágenes por actividad.`);
      }
      if (totalVideos > MAX_VIDEOS) {
        errors.push(`No puedes subir más de ${MAX_VIDEOS} videos por actividad.`);
      }

      if (errors.length > 0) {
        setError(errors.join('\n'));
        return;
      }

      if (validFilesData.length === 0) return;

      // Create previews and add to uploading list
      const newUploadingFiles: UploadingFile[] = validFilesData.map(({ file, type }) => ({
        file,
        preview: URL.createObjectURL(file),
        progress: 0,
        type,
      }));

      setUploadingFiles((prev) => [...prev, ...newUploadingFiles]);
      
      // Start uploading immediately
      uploadFiles(newUploadingFiles);
    },
    [existingImages.length, existingVideos.length, uploadingFiles]
  );

  const uploadFiles = async (filesToUpload: UploadingFile[]) => {
    for (const uploadingFile of filesToUpload) {
      try {
        // Update progress
        setUploadingFiles((prev) =>
          prev.map((uf) =>
            uf.file === uploadingFile.file ? { ...uf, progress: 50 } : uf
          )
        );

        // Upload based on type
        const response = uploadingFile.type === 'image'
          ? await activityMediaService.uploadImage(activityId, uploadingFile.file, token)
          : await activityMediaService.uploadVideo(activityId, uploadingFile.file, token);

        // Mark as completed
        setUploadingFiles((prev) =>
          prev.map((uf) =>
            uf.file === uploadingFile.file
              ? { ...uf, progress: 100 }
              : uf
          )
        );

        // Refresh existing media list
        if (uploadingFile.type === 'image') {
          const images = await activityMediaService.getImages(activityId);
          setExistingImages(images);
        } else {
          const videos = await activityMediaService.getVideos(activityId);
          setExistingVideos(videos);
        }

        setSuccessMessage(`${uploadingFile.type === 'image' ? 'Imagen' : 'Video'} subido exitosamente`);
      } catch (err) {
        console.error('Error uploading file:', err);
        const errorMsg = err instanceof Error ? err.message : 'Error al subir archivo';
        
        setUploadingFiles((prev) =>
          prev.map((uf) =>
            uf.file === uploadingFile.file
              ? { ...uf, progress: 0, error: errorMsg }
              : uf
          )
        );
      }
    }

    // Clear completed uploads after 2 seconds
    setTimeout(() => {
      setUploadingFiles((prev) =>
        prev.filter((uf) => uf.progress !== 100 && !uf.error)
      );
      setSuccessMessage(null);
    }, 2000);
  };

  const handleDeleteImage = async (imageId: number) => {
    if (!confirm('¿Estás seguro de que deseas eliminar esta imagen?')) {
      return;
    }

    setDeletingIds(prev => new Set(prev).add(imageId));
    
    try {
      await activityMediaService.deleteImage(activityId, imageId, token);
      setExistingImages(prev => prev.filter(img => img.id !== imageId));
      setSuccessMessage('Imagen eliminada exitosamente');
      setTimeout(() => setSuccessMessage(null), 2000);
    } catch (err) {
      console.error('Error deleting image:', err);
      setError(err instanceof Error ? err.message : 'Error al eliminar imagen');
    } finally {
      setDeletingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(imageId);
        return newSet;
      });
    }
  };

  const handleDeleteVideo = async (videoId: number) => {
    if (!confirm('¿Estás seguro de que deseas eliminar este video?')) {
      return;
    }

    setDeletingIds(prev => new Set(prev).add(videoId));
    
    try {
      await activityMediaService.deleteVideo(activityId, videoId, token);
      setExistingVideos(prev => prev.filter(vid => vid.id !== videoId));
      setSuccessMessage('Video eliminado exitosamente');
      setTimeout(() => setSuccessMessage(null), 2000);
    } catch (err) {
      console.error('Error deleting video:', err);
      setError(err instanceof Error ? err.message : 'Error al eliminar video');
    } finally {
      setDeletingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(videoId);
        return newSet;
      });
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (disabled) return;

    const files = e.dataTransfer.files;
    handleFiles(files);
  };

  const removeUploadingFile = (index: number) => {
    setUploadingFiles((prev) => {
      const newFiles = [...prev];
      URL.revokeObjectURL(newFiles[index].preview);
      newFiles.splice(index, 1);
      return newFiles;
    });
  };

  const totalImages = existingImages.length + uploadingFiles.filter(f => f.type === 'image').length;
  const totalVideos = existingVideos.length + uploadingFiles.filter(f => f.type === 'video').length;
  const isUploading = uploadingFiles.some((uf) => uf.progress > 0 && uf.progress < 100);

  return (
    <div className="space-y-6">
      {/* Loading State */}
      {loadingExisting && (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="text-sm">Cargando imágenes y videos existentes...</span>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" appearance="light" close={true} onClose={() => setError(null)}>
          <AlertIcon>
            <AlertCircle />
          </AlertIcon>
          <AlertTitle>Error</AlertTitle>
          <AlertDescription className="whitespace-pre-line">{error}</AlertDescription>
        </Alert>
      )}

      {/* Success Alert */}
      {successMessage && (
        <Alert variant="success" appearance="light" close={true} onClose={() => setSuccessMessage(null)}>
          <AlertIcon>
            <CheckCircle2 />
          </AlertIcon>
          <AlertTitle>{successMessage}</AlertTitle>
        </Alert>
      )}

      {/* PHOTOS SECTION */}
      {!loadingExisting && (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-medium">
            <ImageIcon className="h-4 w-4 text-primary" />
            Fotos
            <span className="text-xs text-muted-foreground">
              ({totalImages}/{MAX_IMAGES})
            </span>
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => photoInputRef.current?.click()}
            disabled={disabled || totalImages >= MAX_IMAGES || isUploading}
            className="gap-2"
          >
            <Upload className="h-4 w-4 text-primary" />
            Subir fotos
          </Button>
        </div>

        <input
          ref={photoInputRef}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          multiple
          onChange={handleFileInputChange}
          className="hidden"
          disabled={disabled}
        />

        {/* Drag and Drop Zone */}
        {existingImages.length === 0 && uploadingFiles.filter(f => f.type === 'image').length === 0 && (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200 ease-in-out py-12 px-4",
              isDragging
                ? "border-primary bg-primary/5 scale-[1.02]"
                : "border-border bg-muted/50 hover:bg-muted/60 cursor-pointer",
              disabled && "opacity-50 cursor-not-allowed"
            )}
            onClick={() => !disabled && photoInputRef.current?.click()}
          >
            <ImageIcon className={cn(
              "mb-3 h-12 w-12 transition-colors duration-200",
              isDragging ? "text-primary" : "text-muted-foreground"
            )} />
            <p className="mb-2 text-sm font-medium text-foreground">
              {isDragging ? "Suelta las imágenes aquí" : "No hay fotos subidas"}
            </p>
            <p className="text-xs text-muted-foreground text-center">
              {isDragging ? "Suelta para agregar" : "Arrastra imágenes aquí o haz clic para seleccionar"}
            </p>
          </div>
        )}

        {/* Existing Images Grid */}
        {(existingImages.length > 0 || uploadingFiles.filter(f => f.type === 'image').length > 0) && (
          <div 
            className="relative"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDragging && !disabled && totalImages < MAX_IMAGES && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="flex flex-col items-center gap-2 text-center">
                  <ImageIcon className="h-12 w-12 text-primary" />
                  <p className="text-sm font-medium text-primary">
                    Suelta para agregar más imágenes
                  </p>
                </div>
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {/* Existing Images */}
              {existingImages.map((image) => (
                <div
                  key={image.id}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <Image
                    src={activityMediaService.getImageFileUrl(activityId, image.id)}
                    alt={image.filename || `Imagen de actividad ${image.id}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  />
                  
                  {deletingIds.has(image.id) && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                      <Loader2 className="h-8 w-8 animate-spin text-white" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteImage(image.id)}
                    disabled={deletingIds.has(image.id)}
                    className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 flex items-center justify-center shadow hover:bg-destructive/80 transition-opacity group-hover:opacity-100 opacity-0 disabled:opacity-50"
                    aria-label="Eliminar imagen"
                  >
                    <Trash2 className="w-4 h-4 text-white" />
                  </button>
                </div>
              ))}

              {/* Uploading Images */}
              {uploadingFiles.filter(f => f.type === 'image').map((uploadingFile, index) => (
                <div
                  key={index}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <img
                    src={uploadingFile.preview}
                    alt={`Subiendo imagen: ${uploadingFile.file.name}`}
                    className="h-full w-full object-cover"
                  />
                  
                  {uploadingFile.progress > 0 && uploadingFile.progress < 100 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="h-8 w-8 animate-spin text-white" />
                        <p className="text-xs text-white font-medium">Subiendo...</p>
                      </div>
                    </div>
                  )}

                  {uploadingFile.progress === 100 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-green-500/80">
                      <CheckCircle2 className="h-12 w-12 text-white" />
                    </div>
                  )}

                  {uploadingFile.error && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-destructive/90 p-2">
                      <AlertCircle className="h-8 w-8 text-white mb-2" />
                      <p className="text-xs text-white text-center">{uploadingFile.error}</p>
                      <button
                        type="button"
                        onClick={() => removeUploadingFile(uploadingFiles.indexOf(uploadingFile))}
                        className="mt-2 text-xs text-white underline"
                      >
                        Remover
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Formatos soportados: JPG, PNG, WebP, GIF • Máx {(MAX_IMAGE_SIZE / (1024 * 1024)).toFixed(0)}MB por archivo • Máx {MAX_IMAGES} imágenes
        </p>
      </div>
      )}

      {/* VIDEOS SECTION */}
      {!loadingExisting && (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-medium">
            <Video className="h-4 w-4 text-primary" />
            Videos
            <span className="text-xs text-muted-foreground">
              ({totalVideos}/{MAX_VIDEOS})
            </span>
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => videoInputRef.current?.click()}
            disabled={disabled || totalVideos >= MAX_VIDEOS || isUploading}
            className="gap-2"
          >
            <Upload className="h-4 w-4 text-primary" />
            Subir videos
          </Button>
        </div>

        <input
          ref={videoInputRef}
          type="file"
          accept={ALLOWED_VIDEO_TYPES.join(',')}
          multiple
          onChange={handleFileInputChange}
          className="hidden"
          disabled={disabled}
        />

        {existingVideos.length === 0 && uploadingFiles.filter(f => f.type === 'video').length === 0 && (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200 ease-in-out py-12 px-4",
              isDragging
                ? "border-primary bg-primary/5 scale-[1.02]"
                : "border-border bg-muted/50 hover:bg-muted/60 cursor-pointer",
              disabled && "opacity-50 cursor-not-allowed"
            )}
            onClick={() => !disabled && videoInputRef.current?.click()}
          >
            <Video className={cn(
              "mb-3 h-12 w-12 transition-colors duration-200",
              isDragging ? "text-primary" : "text-muted-foreground"
            )} />
            <p className="mb-2 text-sm font-medium text-foreground">
              {isDragging ? "Suelta los videos aquí" : "No hay videos subidos"}
            </p>
            <p className="text-xs text-muted-foreground text-center">
              {isDragging ? "Suelta para agregar" : "Arrastra videos aquí o haz clic para seleccionar"}
            </p>
          </div>
        )}

        {(existingVideos.length > 0 || uploadingFiles.filter(f => f.type === 'video').length > 0) && (
          <div 
            className="relative"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDragging && !disabled && totalVideos < MAX_VIDEOS && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="flex flex-col items-center gap-2 text-center">
                  <Video className="h-12 w-12 text-primary" />
                  <p className="text-sm font-medium text-primary">
                    Suelta para agregar más videos
                  </p>
                </div>
              </div>
            )}
            
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {existingVideos.map((video) => (
                <div
                  key={video.id}
                  className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <video
                    src={activityMediaService.getVideoFileUrl(activityId, video.id)}
                    className="h-full w-full object-cover"
                    controls
                    title={video.filename || `Video de actividad ${video.id}`}
                    aria-label={video.filename || `Video de actividad ${video.id}`}
                  />
                  
                  {deletingIds.has(video.id) && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                      <Loader2 className="h-8 w-8 animate-spin text-white" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteVideo(video.id)}
                    disabled={deletingIds.has(video.id)}
                    className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 flex items-center justify-center shadow hover:bg-destructive/80 transition-opacity group-hover:opacity-100 opacity-0 disabled:opacity-50"
                    aria-label="Eliminar video"
                  >
                    <Trash2 className="w-4 h-4 text-white" />
                  </button>
                </div>
              ))}

              {uploadingFiles.filter(f => f.type === 'video').map((uploadingFile, index) => (
                <div
                  key={index}
                  className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <video
                    src={uploadingFile.preview}
                    className="h-full w-full object-cover"
                    controls
                    title={`Subiendo video: ${uploadingFile.file.name}`}
                    aria-label={`Subiendo video: ${uploadingFile.file.name}`}
                  />
                  
                  {uploadingFile.progress > 0 && uploadingFile.progress < 100 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="h-8 w-8 animate-spin text-white" />
                        <p className="text-xs text-white font-medium">Subiendo...</p>
                      </div>
                    </div>
                  )}

                  {uploadingFile.progress === 100 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-green-500/80">
                      <CheckCircle2 className="h-12 w-12 text-white" />
                    </div>
                  )}

                  {uploadingFile.error && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-destructive/90 p-2">
                      <AlertCircle className="h-8 w-8 text-white mb-2" />
                      <p className="text-xs text-white text-center">{uploadingFile.error}</p>
                      <button
                        type="button"
                        onClick={() => removeUploadingFile(uploadingFiles.indexOf(uploadingFile))}
                        className="mt-2 text-xs text-white underline"
                      >
                        Remover
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Formatos soportados: MP4, MPEG, MOV, AVI, WebM • Máx {(MAX_VIDEO_SIZE / (1024 * 1024)).toFixed(0)}MB por archivo • Máx {MAX_VIDEOS} videos
        </p>
      </div>
      )}
    </div>
  );
}
