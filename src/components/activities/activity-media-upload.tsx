"use client";
import type React from "react";
import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Upload, ImageIcon, AlertCircle, Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  activityMediaService,
  type ActivityImageOut,
  type ActivityImageUploadResponse,
} from "@/services/activityMediaService";
import { Alert, AlertIcon, AlertTitle, AlertDescription } from "@/components/ui/alert-1";

interface ActivityMediaUploadProps {
  activityId?: number;
  token: string;
  onImagesChange?: (images: ActivityImageOut[]) => void;
  disabled?: boolean;
}

interface UploadingFile {
  file: File;
  preview: string;
  progress: number;
  error?: string;
  uploaded?: ActivityImageUploadResponse;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_IMAGES = 20;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default function ActivityMediaUpload({
  activityId,
  token,
  onImagesChange,
  disabled = false,
}: ActivityMediaUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [existingImages, setExistingImages] = useState<ActivityImageOut[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoadingExisting, setIsLoadingExisting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Cargar imágenes existentes cuando hay un activityId
  useEffect(() => {
    if (activityId) {
      loadExistingImages();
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

  const loadExistingImages = async () => {
    if (!activityId) return;
    
    setIsLoadingExisting(true);
    try {
      const images = await activityMediaService.getImages(activityId);
      setExistingImages(images);
      onImagesChange?.(images);
    } catch (err) {
      console.error('Error loading existing images:', err);
      setError(err instanceof Error ? err.message : 'Error al cargar imágenes existentes');
    } finally {
      setIsLoadingExisting(false);
    }
  };

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `${file.name}: Formato no permitido. Solo se aceptan JPEG, PNG, WebP y GIF.`;
    }
    if (file.size > MAX_FILE_SIZE) {
      return `${file.name}: El archivo excede el tamaño máximo de 5MB.`;
    }
    return null;
  };

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;

      setError(null);
      const fileArray = Array.from(files);
      const totalImages = existingImages.length + uploadingFiles.length + fileArray.length;

      if (totalImages > MAX_IMAGES) {
        setError(`No podés subir más de ${MAX_IMAGES} imágenes por actividad.`);
        return;
      }

      const validFiles: File[] = [];
      const errors: string[] = [];

      fileArray.forEach((file) => {
        const validationError = validateFile(file);
        if (validationError) {
          errors.push(validationError);
        } else {
          validFiles.push(file);
        }
      });

      if (errors.length > 0) {
        setError(errors.join('\n'));
      }

      if (validFiles.length === 0) return;

      // Crear previews y agregar a la lista de archivos
      const newUploadingFiles: UploadingFile[] = validFiles.map((file) => ({
        file,
        preview: URL.createObjectURL(file),
        progress: 0, // 0 = queued, will upload when activity is created
      }));

      setUploadingFiles((prev) => [...prev, ...newUploadingFiles]);

      // Si hay activityId, subir inmediatamente; si no, quedan en espera
      if (activityId) {
        uploadFiles(newUploadingFiles);
      }
    },
    [existingImages, uploadingFiles, activityId]
  );

  const uploadFiles = async (filesToUpload: UploadingFile[]) => {
    if (!activityId) {
      setError('No se puede subir imágenes sin un ID de actividad válido.');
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

        const response = await activityMediaService.uploadImage(
          activityId,
          uploadingFile.file,
          token
        );

        // Actualizar progreso a "completado"
        setUploadingFiles((prev) =>
          prev.map((uf) =>
            uf.file === uploadingFile.file
              ? { ...uf, progress: 100, uploaded: response }
              : uf
          )
        );

        // Recargar imágenes existentes
        await loadExistingImages();
        
        setSuccessMessage('Imagen subida exitosamente');
        setTimeout(() => setSuccessMessage(null), 3000);
      } catch (err) {
        console.error('Error uploading file:', err);
        const errorMsg = err instanceof Error ? err.message : 'Error al subir imagen';
        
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

  const removeUploadingFile = (index: number) => {
    setUploadingFiles((prev) => {
      const newFiles = [...prev];
      URL.revokeObjectURL(newFiles[index].preview);
      newFiles.splice(index, 1);
      return newFiles;
    });
  };

  const totalImages = existingImages.length + uploadingFiles.length;
  const isUploading = uploadingFiles.some((uf) => uf.progress > 0 && uf.progress < 100);
  
  // Show drag zone when there are no images yet (works for both new and existing activities)
  const showInitialDragZone = !isLoadingExisting && existingImages.length === 0 && uploadingFiles.length === 0;

  return (
    <div className="space-y-4">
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
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || totalImages >= MAX_IMAGES || isUploading}
          className="gap-2"
        >
          <Upload className="h-4 w-4 text-primary" />
          Subir fotos
        </Button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_TYPES.join(',')}
        multiple
        onChange={handleFileInputChange}
        className="hidden"
        disabled={disabled}
      />

      {/* Loading Existing Images */}
      {isLoadingExisting && activityId && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span className="ml-2 text-sm text-muted-foreground">Cargando imágenes...</span>
        </div>
      )}

      {/* Initial Drag & Drop Zone - Shows when no images yet (creation or existing activity) */}
      {showInitialDragZone && (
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
          onClick={() => !disabled && fileInputRef.current?.click()}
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
      {(existingImages.length > 0 || uploadingFiles.length > 0) && (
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
            {existingImages.map((image) => (
              <div
                key={image.id}
                className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
              >
                <img
                  src={activityMediaService.getImageFileUrl(activityId!, image.id)}
                  alt={image.filename}
                  className="h-full w-full object-cover"
                />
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

            {/* Uploading Files */}
            {uploadingFiles.map((uploadingFile, index) => (
              <div
                key={index}
                className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
              >
                <img
                  src={uploadingFile.preview}
                  alt="Preview"
                  className="h-full w-full object-cover"
                />
                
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
                    onClick={() => removeUploadingFile(index)}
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
            ))}
          </div>
        </div>
      )}

      {/* Info Text */}
      <p className="text-xs text-muted-foreground">
        Formatos soportados: JPG, PNG, WebP, GIF • Máx {(MAX_FILE_SIZE / (1024 * 1024)).toFixed(0)}MB por archivo • Máx {MAX_IMAGES} imágenes
        {!activityId && " • Las imágenes se subirán al crear la actividad"}
      </p>
    </div>
  );
}
