"use client";
import type React from "react";
import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Upload, X, ImageIcon, Video } from "lucide-react";

interface MediaGalleryProps {
  photos: File[];
  videos: File[];
  onPhotosChange: (photos: File[]) => void;
  onVideosChange: (videos: File[]) => void;
}

export default function MediaGallery({ photos, videos, onPhotosChange, onVideosChange }: MediaGalleryProps) {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [videoPreviews, setVideoPreviews] = useState<string[]>([]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    onPhotosChange([...photos, ...files]);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreviews((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    onVideosChange([...videos, ...files]);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setVideoPreviews((prev) => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (index: number) => {
    onPhotosChange(photos.filter((_, i) => i !== index));
    setPhotoPreviews(photoPreviews.filter((_, i) => i !== index));
  };

  const removeVideo = (index: number) => {
    onVideosChange(videos.filter((_, i) => i !== index));
    setVideoPreviews(videoPreviews.filter((_, i) => i !== index));
  };

  // Reordenar fotos
  const movePhoto = (from: number, to: number) => {
    if (to < 0 || to >= photoPreviews.length) return;
    const newPhotos = [...photos];
    const newPreviews = [...photoPreviews];
    [newPhotos[from], newPhotos[to]] = [newPhotos[to], newPhotos[from]];
    [newPreviews[from], newPreviews[to]] = [newPreviews[to], newPreviews[from]];
    onPhotosChange(newPhotos);
    setPhotoPreviews(newPreviews);
  };

  // Reordenar videos
  const moveVideo = (from: number, to: number) => {
    if (to < 0 || to >= videoPreviews.length) return;
    const newVideos = [...videos];
    const newPreviews = [...videoPreviews];
    [newVideos[from], newVideos[to]] = [newVideos[to], newVideos[from]];
    [newPreviews[from], newPreviews[to]] = [newPreviews[to], newPreviews[from]];
    onVideosChange(newVideos);
    setVideoPreviews(newPreviews);
  };

  // Sincronizar previews con photos del prop
  useEffect(() => {
    if (!photos || photos.length === 0) {
      setPhotoPreviews([]);
      return;
    }
    // Generar previews para todos los archivos
    Promise.all(
      photos.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          })
      )
    ).then((previews) => setPhotoPreviews(previews));
  }, [photos]);

  // Sincronizar previews con videos del prop
  useEffect(() => {
    if (!videos || videos.length === 0) {
      setVideoPreviews([]);
      return;
    }
    Promise.all(
      videos.map(
        (file) =>
          new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(file);
          })
      )
    ).then((previews) => setVideoPreviews(previews));
  }, [videos]);

  return (
    <div className="space-y-6">
      {/* Photos Section */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-medium">
            <ImageIcon className="h-4 w-4 text-primary" />
            Fotos
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => photoInputRef.current?.click()}
            className="gap-2"
          >
            <Upload className="h-4 w-4 text-primary" />
            Subir fotos
          </Button>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </div>
        {photoPreviews.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {photoPreviews.map((preview, index) => (
              <div key={index} className="group relative aspect-square overflow-hidden rounded-lg border border-border">
                <img
                  src={preview || "/placeholder.svg"}
                  alt={`Preview ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                <div className="absolute left-2 top-2 flex flex-row gap-1 z-10">
                  <button
                    type="button"
                    className="rounded-full bg-background/80 p-1 text-xs shadow border border-border hover:bg-primary hover:text-primary-foreground"
                    onClick={() => movePhoto(index, index - 1)}
                    disabled={index === 0}
                    title="Mover a la izquierda"
                  >←</button>
                  <button
                    type="button"
                    className="rounded-full bg-background/80 p-1 text-xs shadow border border-border hover:bg-primary hover:text-primary-foreground"
                    onClick={() => movePhoto(index, index + 1)}
                    disabled={index === photoPreviews.length - 1}
                    title="Mover a la derecha"
                  >→</button>
                </div>
                <button
                  onClick={() => removePhoto(index)}
                  className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 flex items-center justify-center shadow hover:bg-destructive/80 transition-opacity group-hover:opacity-100 opacity-0"
                  aria-label="Eliminar foto"
                >
                  <span className="block w-4 h-4 relative">
                    <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 rotate-45"></span>
                    <span className="absolute left-1/2 top-1/2 w-4 h-0.5 bg-white dark:bg-black rounded transform -translate-x-1/2 -translate-y-1/2 -rotate-45"></span>
                  </span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/50 py-12">
            <ImageIcon className="mb-3 h-12 w-12 text-muted-foreground" />
            <p className="mb-2 text-sm font-medium text-foreground">No hay fotos subidas</p>
            <p className="mb-4 text-xs text-muted-foreground">Subí imágenes para mostrar tu negocio</p>
            <Button type="button" variant="outline" size="sm" onClick={() => photoInputRef.current?.click()}>
              Elegir archivos
            </Button>
          </div>
        )}
      </div>
      {/* Videos Section */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-sm font-medium">
            <Video className="h-4 w-4 text-accent" />
            Videos
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => videoInputRef.current?.click()}
            className="gap-2"
          >
            <Upload className="h-4 w-4 text-primary" />
            Subir videos
          </Button>
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            multiple
            onChange={handleVideoUpload}
            className="hidden"
          />
        </div>
        {videoPreviews.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {videoPreviews.map((preview, index) => (
              <div key={index} className="group relative aspect-video overflow-hidden rounded-lg border border-border">
                <video src={preview} className="h-full w-full object-cover" controls />
                <div className="absolute left-2 top-2 flex flex-row gap-1 z-10">
                  <button
                    type="button"
                    className="rounded-full bg-background/80 p-1 text-xs shadow border border-border hover:bg-primary hover:text-primary-foreground"
                    onClick={() => moveVideo(index, index - 1)}
                    disabled={index === 0}
                    title="Mover a la izquierda"
                  >←</button>
                  <button
                    type="button"
                    className="rounded-full bg-background/80 p-1 text-xs shadow border border-border hover:bg-primary hover:text-primary-foreground"
                    onClick={() => moveVideo(index, index + 1)}
                    disabled={index === videoPreviews.length - 1}
                    title="Mover a la derecha"
                  >→</button>
                </div>
                <button
                  onClick={() => removeVideo(index)}
                  className="absolute right-2 top-2 rounded-full bg-destructive p-1.5 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <X className="h-4 w-4 text-destructive" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/50 py-12">
            <Video className="mb-3 h-12 w-12 text-muted-foreground" />
            <p className="mb-2 text-sm font-medium text-foreground">No hay videos subidos</p>
            <p className="mb-4 text-xs text-muted-foreground">Agregá videos para mostrar mejor tu negocio</p>
            <Button type="button" variant="outline" size="sm" onClick={() => videoInputRef.current?.click()}>
              Elegir archivos
            </Button>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Formatos soportados: JPG, PNG, GIF para fotos • MP4, MOV para videos • Máx 10MB por archivo
      </p>
    </div>
  );
}
