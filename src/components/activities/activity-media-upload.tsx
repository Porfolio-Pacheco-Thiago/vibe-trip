"use client";
import type React from "react";
import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Upload, ImageIcon, Video, AlertCircle, Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  activityMediaService,
  type ActivityImageOut,
  type ActivityImageUploadResponse,
  type ActivityVideoOut,
  type ActivityVideoUploadResponse,
} from "@/services/activityMediaService";
import { Alert, AlertIcon, AlertTitle, AlertDescription } from "@/components/ui/alert-1";

interface ActivityMediaUploadProps {
  activityId?: number;
  token: string;
  onImagesChange?: (images: ActivityImageOut[]) => void;
  onVideosChange?: (videos: ActivityVideoOut[]) => void;
  disabled?: boolean;
}

interface UploadingFile {
  file: File;
  preview: string;
  progress: number;
  error?: string;
  uploaded?: ActivityImageUploadResponse | ActivityVideoUploadResponse;
  type: 'image' | 'video';
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_VIDEO_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_IMAGES = 20;
const MAX_VIDEOS = 10;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm'];

export default function ActivityMediaUpload({
  activityId,
  token,
  onImagesChange,
  onVideosChange,
  disabled = false,
}: ActivityMediaUploadProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [existingImages, setExistingImages] = useState<ActivityImageOut[]>([]);
  const [existingVideos, setExistingVideos] = useState<ActivityVideoOut[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingExisting, setIsLoadingExisting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Cargar imágenes y videos existentes cuando hay un activityId
  useEffect(() => {
    if (activityId) {
      loadExistingMedia();
    }
  }, [activityId]);

  // Auto-upload queued files when activityId becomes available
  useEffect(() => {
    if (activityId && uploadingFiles.length > 0) {
      // Upload any files that are queued (progress === 0 and no error)
      const queuedFiles = uploadingFiles.filter(uf => uf.progress === 0 && !uf.error);
      if (queuedFiles.length > 0) {
        uploadFiles(queuedFiles);
      }
    }
  }, [activityId]);

  const loadExistingMedia = async () => {
    if (!activityId) return;
    
    setIsLoadingExisting(true);
    try {
      const [images, videos] = await Promise.all([
        activityMediaService.getImages(activityId),
        activityMediaService.getVideos(activityId),
      ]);
      setExistingImages(images);
      setExistingVideos(videos);
      onImagesChange?.(images);
      onVideosChange?.(videos);
    } catch (err) {
      console.error('Error loading existing media:', err);
      setError(err instanceof Error ? err.message : 'Error al cargar archivos existentes');
    } finally {
      setIsLoadingExisting(false);
    }
  };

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
      const imageCount = existingImages.length + uploadingFiles.filter(f => f.type === 'image').length + validFilesData.filter(f => f.type === 'image').length;
      const videoCount = existingVideos.length + uploadingFiles.filter(f => f.type === 'video').length + validFilesData.filter(f => f.type === 'video').length;

      if (imageCount > MAX_IMAGES) {
        errors.push(`No podés subir más de ${MAX_IMAGES} imágenes por actividad.`);
      }
      if (videoCount > MAX_VIDEOS) {
        errors.push(`No podés subir más de ${MAX_VIDEOS} videos por actividad.`);
      }

      if (errors.length > 0) {
        setError(errors.join('\n'));
        return;
      }

      if (validFilesData.length === 0) return;

      // Crear previews y agregar a la lista de archivos
      const newUploadingFiles: UploadingFile[] = validFilesData.map(({ file, type }) => ({
        file,
        preview: URL.createObjectURL(file),
        progress: 0, // 0 = queued, will upload when activity is created
        type,
      }));

      setUploadingFiles((prev) => [...prev, ...newUploadingFiles]);

      // Si hay activityId, subir inmediatamente; si no, quedan en espera
      if (activityId) {
        uploadFiles(newUploadingFiles);
      }
    },
    [existingImages, existingVideos, uploadingFiles, activityId]
  );

  const uploadFiles = async (filesToUpload: UploadingFile[]) => {
    if (!activityId) {
      setError('No se puede subir archivos sin un ID de actividad válido.');
      return;
    }

    for (const uploadingFile of filesToUpload) {
      try {
        // Actualizar progreso a "subiendo"
        setUploadingFiles((prev) =>
          prev.map((uf) =>
            uf.file === uploadingFile.file ? { ...uf, progress: 50 } : uf
          )
        );

        // Upload según el tipo
        const response = uploadingFile.type === 'image'
          ? await activityMediaService.uploadImage(activityId, uploadingFile.file, token)
          : await activityMediaService.uploadVideo(activityId, uploadingFile.file, token);

        // Actualizar progreso a "completado"
        setUploadingFiles((prev) =>
          prev.map((uf) =>
            uf.file === uploadingFile.file
              ? { ...uf, progress: 100, uploaded: response }
              : uf
          )
        );

        // Recargar media existente
        await loadExistingMedia();
        
        const mediaType = uploadingFile.type === 'image' ? 'Imagen' : 'Video';
        setSuccessMessage(`${mediaType} subido exitosamente`);
        setTimeout(() => setSuccessMessage(null), 3000);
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

    // Limpiar archivos completados después de 2 segundos
    setTimeout(() => {
      setUploadingFiles((prev) =>
        prev.filter((uf) => uf.progress !== 100 && !uf.error)
      );
    }, 2000);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    // Reset input para permitir subir el mismo archivo nuevamente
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

  const handleDeleteExistingImage = async (imageId: number) => {
    if (!activityId) return;

    try {
      await activityMediaService.deleteImage(activityId, imageId, token);
      setExistingImages((prev) => prev.filter((img) => img.id !== imageId));
      onImagesChange?.(existingImages.filter((img) => img.id !== imageId));
      setSuccessMessage('Imagen eliminada exitosamente');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      console.error('Error deleting image:', err);
      setError(err instanceof Error ? err.message : 'Error al eliminar imagen');
    }
  };

  const handleDeleteExistingVideo = async (videoId: number) => {
    if (!activityId) return;

    try {
      await activityMediaService.deleteVideo(activityId, videoId, token);
      setExistingVideos((prev) => prev.filter((vid) => vid.id !== videoId));
      onVideosChange?.(existingVideos.filter((vid) => vid.id !== videoId));
      setSuccessMessage('Video eliminado exitosamente');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      console.error('Error deleting video:', err);
      setError(err instanceof Error ? err.message : 'Error al eliminar video');
    }
  };

  const removeUploadingFile = (index: number) => {
    setUploadingFiles((prev) => {
      const newFiles = [...prev];
      URL.revokeObjectURL(newFiles[index].preview);
      newFiles.splice(index, 1);
      return newFiles;
    });
  };

  // Reorder existing images
  const moveExistingImage = (from: number, to: number) => {
    if (to < 0 || to >= existingImages.length) return;
    const newImages = [...existingImages];
    [newImages[from], newImages[to]] = [newImages[to], newImages[from]];
    setExistingImages(newImages);
    onImagesChange?.(newImages);
  };

  // Reorder existing videos
  const moveExistingVideo = (from: number, to: number) => {
    if (to < 0 || to >= existingVideos.length) return;
    const newVideos = [...existingVideos];
    [newVideos[from], newVideos[to]] = [newVideos[to], newVideos[from]];
    setExistingVideos(newVideos);
    onVideosChange?.(newVideos);
  };

  // Reorder uploading images
  const moveUploadingImage = (from: number, to: number) => {
    const imageFiles = uploadingFiles.filter(f => f.type === 'image');
    if (to < 0 || to >= imageFiles.length) return;
    
    const newUploadingFiles = [...uploadingFiles];
    const imageIndices = newUploadingFiles
      .map((file, idx) => ({ file, idx }))
      .filter(item => item.file.type === 'image')
      .map(item => item.idx);
    
    const fromIdx = imageIndices[from];
    const toIdx = imageIndices[to];
    
    [newUploadingFiles[fromIdx], newUploadingFiles[toIdx]] = [newUploadingFiles[toIdx], newUploadingFiles[fromIdx]];
    setUploadingFiles(newUploadingFiles);
  };

  // Reorder uploading videos
  const moveUploadingVideo = (from: number, to: number) => {
    const videoFiles = uploadingFiles.filter(f => f.type === 'video');
    if (to < 0 || to >= videoFiles.length) return;
    
    const newUploadingFiles = [...uploadingFiles];
    const videoIndices = newUploadingFiles
      .map((file, idx) => ({ file, idx }))
      .filter(item => item.file.type === 'video')
      .map(item => item.idx);
    
    const fromIdx = videoIndices[from];
    const toIdx = videoIndices[to];
    
    [newUploadingFiles[fromIdx], newUploadingFiles[toIdx]] = [newUploadingFiles[toIdx], newUploadingFiles[fromIdx]];
    setUploadingFiles(newUploadingFiles);
  };

  const totalImages = existingImages.length + uploadingFiles.filter(f => f.type === 'image').length;
  const totalVideos = existingVideos.length + uploadingFiles.filter(f => f.type === 'video').length;
  const isUploading = uploadingFiles.some((uf) => uf.progress > 0 && uf.progress < 100);
  
  // Show drag zones when there are no files yet (works for both new and existing activities)
  const showInitialPhotoZone = !isLoadingExisting && existingImages.length === 0 && uploadingFiles.filter(f => f.type === 'image').length === 0;
  const showInitialVideoZone = !isLoadingExisting && existingVideos.length === 0 && uploadingFiles.filter(f => f.type === 'video').length === 0;

  return (
    <div className="space-y-6">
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
      <div className="space-y-4">
        {/* Header with Upload Button */}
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

        {/* Loading Existing Media */}
        {isLoadingExisting && activityId && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="ml-2 text-sm text-muted-foreground">Cargando archivos...</span>
          </div>
        )}

        {/* Initial Drag & Drop Zone - Shows when no images yet */}
        {showInitialPhotoZone && (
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
              {isDragging 
                ? "Suelta para agregar" 
                : activityId 
                  ? "Subí imágenes para mostrar tu actividad" 
                  : "Subí imágenes para tu actividad"}
            </p>
          </div>
        )}

        {/* Images Grid with Drag & Drop Overlay */}
        {(existingImages.length > 0 || uploadingFiles.filter(f => f.type === 'image').length > 0) && (
          <div 
            className="relative"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Drag Overlay - Shows when dragging over existing photos */}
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
            
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {/* Existing Images */}
              {existingImages.map((image, index) => (
              <div
                key={image.id}
                className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
              >
                <img
                  src={activityMediaService.getImageFileUrl(activityId!, image.id)}
                  alt={image.filename}
                  className="h-full w-full object-cover"
                />
                {/* Reorder Buttons - Subtle styling */}
                <div className="absolute left-2 top-2 flex flex-row gap-1 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <button
                    type="button"
                    className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                    onClick={() => moveExistingImage(index, index - 1)}
                    disabled={index === 0 || disabled}
                    title="Mover a la izquierda"
                  >←</button>
                  <button
                    type="button"
                    className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                    onClick={() => moveExistingImage(index, index + 1)}
                    disabled={index === existingImages.length - 1 || disabled}
                    title="Mover a la derecha"
                  >→</button>
                </div>
                {/* Remove Button - Matches establishment style exactly */}
                <button
                  type="button"
                  onClick={() => handleDeleteExistingImage(image.id)}
                  disabled={disabled}
                  className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 flex items-center justify-center shadow hover:bg-destructive/80 transition-opacity group-hover:opacity-100 opacity-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Eliminar foto"
                >
                  <span className="block w-4 h-4 relative">
                    <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 rotate-45" />
                    <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 -rotate-45" />
                  </span>
                </button>
              </div>
            ))}

              {/* Uploading Image Files */}
              {uploadingFiles.filter(f => f.type === 'image').map((uploadingFile, index) => {
                const totalImageUploads = uploadingFiles.filter(f => f.type === 'image').length;
                return (
                <div
                  key={index}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <img
                    src={uploadingFile.preview}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                  
                  {/* Reorder Buttons - Only for queued files */}
                  {uploadingFile.progress === 0 && !uploadingFile.error && (
                    <div className="absolute left-2 top-2 flex flex-row gap-1 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <button
                        type="button"
                        className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                        onClick={() => moveUploadingImage(index, index - 1)}
                        disabled={index === 0}
                        title="Mover a la izquierda"
                      >←</button>
                      <button
                        type="button"
                        className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                        onClick={() => moveUploadingImage(index, index + 1)}
                        disabled={index === totalImageUploads - 1}
                        title="Mover a la derecha"
                      >→</button>
                    </div>
                  )}
                  
                  {/* Upload Progress Overlay */}
                  {uploadingFile.progress > 0 && uploadingFile.progress < 100 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 animate-in fade-in duration-200">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="h-8 w-8 animate-spin text-white" />
                        <p className="text-xs text-white font-medium">Subiendo...</p>
                      </div>
                    </div>
                  )}

                  {/* Success Overlay */}
                  {uploadingFile.progress === 100 && !uploadingFile.error && (
                    <div className="absolute inset-0 flex items-center justify-center bg-green-500/80 animate-in fade-in duration-300">
                      <CheckCircle2 className="h-12 w-12 text-white" />
                    </div>
                  )}

                  {/* Error Overlay */}
                  {uploadingFile.error && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-destructive/90 p-2 animate-in fade-in duration-200">
                      <AlertCircle className="h-8 w-8 text-white mb-2" />
                      <p className="text-xs text-white text-center">{uploadingFile.error}</p>
                    </div>
                  )}

                  {/* Remove Button - Matches establishment style (only for queued files) */}
                  {uploadingFile.progress === 0 && !uploadingFile.error && (
                    <button
                      type="button"
                      onClick={() => removeUploadingFile(uploadingFiles.indexOf(uploadingFile))}
                      className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 flex items-center justify-center shadow hover:bg-destructive/80 transition-opacity group-hover:opacity-100 opacity-0"
                      aria-label="Remover archivo"
                    >
                      <span className="block w-4 h-4 relative">
                        <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 rotate-45" />
                        <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 -rotate-45" />
                      </span>
                    </button>
                  )}
                </div>
              )}
              )}
            </div>
          </div>
        )}

        {/* Info Text for Photos */}
        <p className="text-xs text-muted-foreground">
          Formatos soportados: JPG, PNG, WebP, GIF • Máx {(MAX_IMAGE_SIZE / (1024 * 1024)).toFixed(0)}MB por archivo • Máx {MAX_IMAGES} imágenes
          {!activityId && " • Las imágenes se subirán al crear la actividad"}
        </p>
      </div>

      {/* VIDEOS SECTION */}
      <div className="space-y-4">
        {/* Header with Upload Button */}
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

        {/* Initial Drag & Drop Zone for Videos */}
        {showInitialVideoZone && (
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
              {isDragging 
                ? "Suelta para agregar" 
                : activityId 
                  ? "Agregá videos para mostrar mejor tu actividad" 
                  : "Agregá videos para tu actividad"}
            </p>
          </div>
        )}

        {/* Videos Grid */}
        {(existingVideos.length > 0 || uploadingFiles.filter(f => f.type === 'video').length > 0) && (
          <div 
            className="relative"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Drag Overlay */}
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
            
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {/* Existing Videos */}
              {existingVideos.map((video, index) => (
                <div
                  key={video.id}
                  className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <video
                    src={activityMediaService.getVideoFileUrl(activityId!, video.id)}
                    className="h-full w-full object-cover"
                    controls
                  />
                  {/* Reorder Buttons - Subtle styling */}
                  <div className="absolute left-2 top-2 flex flex-row gap-1 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <button
                      type="button"
                      className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                      onClick={() => moveExistingVideo(index, index - 1)}
                      disabled={index === 0 || disabled}
                      title="Mover a la izquierda"
                    >←</button>
                    <button
                      type="button"
                      className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                      onClick={() => moveExistingVideo(index, index + 1)}
                      disabled={index === existingVideos.length - 1 || disabled}
                      title="Mover a la derecha"
                    >→</button>
                  </div>
                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => handleDeleteExistingVideo(video.id)}
                    disabled={disabled}
                    className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 flex items-center justify-center shadow hover:bg-destructive/80 transition-opacity group-hover:opacity-100 opacity-0 disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Eliminar video"
                  >
                    <span className="block w-4 h-4 relative">
                      <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 rotate-45" />
                      <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 -rotate-45" />
                    </span>
                  </button>
                </div>
              ))}

              {/* Uploading Video Files */}
              {uploadingFiles.filter(f => f.type === 'video').map((uploadingFile, index) => {
                const totalVideoUploads = uploadingFiles.filter(f => f.type === 'video').length;
                return (
                <div
                  key={index}
                  className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <video
                    src={uploadingFile.preview}
                    className="h-full w-full object-cover"
                    controls
                  />
                  
                  {/* Reorder Buttons - Only for queued files */}
                  {uploadingFile.progress === 0 && !uploadingFile.error && (
                    <div className="absolute left-2 top-2 flex flex-row gap-1 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <button
                        type="button"
                        className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                        onClick={() => moveUploadingVideo(index, index - 1)}
                        disabled={index === 0}
                        title="Mover a la izquierda"
                      >←</button>
                      <button
                        type="button"
                        className="rounded-md bg-black/40 backdrop-blur-sm px-2 py-1 text-xs text-white shadow-sm hover:bg-black/60 hover:scale-105 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 transition-all duration-150"
                        onClick={() => moveUploadingVideo(index, index + 1)}
                        disabled={index === totalVideoUploads - 1}
                        title="Mover a la derecha"
                      >→</button>
                    </div>
                  )}
                  
                  {/* Upload Progress Overlay */}
                  {uploadingFile.progress > 0 && uploadingFile.progress < 100 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 animate-in fade-in duration-200">
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="h-8 w-8 animate-spin text-white" />
                        <p className="text-xs text-white font-medium">Subiendo...</p>
                      </div>
                    </div>
                  )}

                  {/* Success Overlay */}
                  {uploadingFile.progress === 100 && !uploadingFile.error && (
                    <div className="absolute inset-0 flex items-center justify-center bg-green-500/80 animate-in fade-in duration-300">
                      <CheckCircle2 className="h-12 w-12 text-white" />
                    </div>
                  )}

                  {/* Error Overlay */}
                  {uploadingFile.error && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-destructive/90 p-2 animate-in fade-in duration-200">
                      <AlertCircle className="h-8 w-8 text-white mb-2" />
                      <p className="text-xs text-white text-center">{uploadingFile.error}</p>
                    </div>
                  )}

                  {/* Remove Button (only for queued files) */}
                  {uploadingFile.progress === 0 && !uploadingFile.error && (
                    <button
                      type="button"
                      onClick={() => removeUploadingFile(uploadingFiles.indexOf(uploadingFile))}
                      className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 flex items-center justify-center shadow hover:bg-destructive/80 transition-opacity group-hover:opacity-100 opacity-0"
                      aria-label="Remover archivo"
                    >
                      <span className="block w-4 h-4 relative">
                        <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 rotate-45" />
                        <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 -rotate-45" />
                      </span>
                    </button>
                  )}
                </div>
              )}
              )}
            </div>
          </div>
        )}

        {/* Info Text for Videos */}
        <p className="text-xs text-muted-foreground">
          Formatos soportados: MP4, MOV, AVI, WebM • Máx {(MAX_VIDEO_SIZE / (1024 * 1024)).toFixed(0)}MB por archivo • Máx {MAX_VIDEOS} videos
          {!activityId && " • Los videos se subirán al crear la actividad"}
        </p>
      </div>
    </div>
  );
}
