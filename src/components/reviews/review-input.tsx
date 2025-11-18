'use client';

import { useState, useRef } from 'react';
import { MessageSquare, Star, Upload, ImageIcon, X, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/auth-context';
import { toast } from '@/hooks/use-toast';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';

interface ReviewInputProps {
  entityId: number;
  isTour?: boolean;
  onReviewSubmit?: (review: {
    rating: number;
    title: string;
    description: string;
    images: File[];
  }) => Promise<void>;
}

interface UploadingImage {
  file: File;
  preview: string;
}

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default function ReviewInput({
  entityId,
  isTour = false,
  onReviewSubmit,
}: ReviewInputProps) {
  const { user, isLoggedIn } = useAuth();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [rating, setRating] = useState<number>(1);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [images, setImages] = useState<UploadingImage[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<{
    rating?: string;
    title?: string;
    description?: string;
    images?: string;
    submit?: string;
  }>({});

  // Check if user is a tourist
  const isTourist = isLoggedIn && user?.role === 'tourist';

  // Don't render if user is not logged in or not a tourist
  if (!isLoggedIn || !isTourist) {
    return null;
  }

  const handleStarClick = (star: number) => {
    setRating(star);
    // Clear rating error when user selects a rating
    if (errors.rating) {
      setErrors((prev) => ({ ...prev, rating: undefined }));
    }
  };

  const validateImage = (file: File): { valid: boolean; error?: string } => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return {
        valid: false,
        error: `${file.name}: Formato no permitido. Usá JPG, PNG o WebP.`,
      };
    }
    
    if (file.size > MAX_IMAGE_SIZE) {
      return {
        valid: false,
        error: `${file.name}: La imagen excede el tamaño máximo de ${(MAX_IMAGE_SIZE / (1024 * 1024)).toFixed(0)}MB.`,
      };
    }
    
    return { valid: true };
  };

  const handleImageFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setErrors((prev) => ({ ...prev, images: undefined }));
    const fileArray = Array.from(files);
    
    // Check total limit
    if (images.length + fileArray.length > MAX_IMAGES) {
      setErrors((prev) => ({ 
        ...prev, 
        images: `No podés subir más de ${MAX_IMAGES} imágenes por reseña.` 
      }));
      return;
    }

    const validImages: UploadingImage[] = [];
    const errors: string[] = [];

    fileArray.forEach((file) => {
      const validation = validateImage(file);
      if (!validation.valid) {
        errors.push(validation.error!);
      } else {
        validImages.push({
          file,
          preview: URL.createObjectURL(file),
        });
      }
    });

    if (errors.length > 0) {
      setErrors((prev) => ({ ...prev, images: errors.join('\n') }));
      return;
    }

    setImages((prev) => [...prev, ...validImages]);
  };

  const handleImageInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleImageFiles(e.target.files);
    e.target.value = ''; // Reset input
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isSubmitting) {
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

    if (isSubmitting) return;

    const files = e.dataTransfer.files;
    handleImageFiles(files);
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      const newImages = [...prev];
      URL.revokeObjectURL(newImages[index].preview);
      newImages.splice(index, 1);
      return newImages;
    });
  };

  const handleSubmit = async () => {
    // Clear previous errors
    setErrors({});
    
    // Basic validation (only required fields)
    const newErrors: typeof errors = {};
    
    if (rating === 0) {
      newErrors.rating = 'Por favor seleccioná una calificación';
    }

    if (!title.trim()) {
      newErrors.title = 'Por favor ingresá un título para tu reseña';
    }

    if (!description.trim()) {
      newErrors.description = 'Por favor ingresá tu opinión';
    }

    // If there are errors, set them and return
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      // Call the callback with the review data and wait for it to complete
      if (onReviewSubmit) {
        await onReviewSubmit({
          rating,
          title: title.trim(),
          description: description.trim(),
          images: images.map(img => img.file),
        });
      }

      // Show success message only if there were no images
      // (if there are images, review-list.tsx handles the success/error messages)
      if (images.length === 0) {
        toast({
          title: '¡Reseña enviada!',
          description: 'Tu reseña se ha publicado correctamente',
        });
      }

      // Clean up image previews
      images.forEach(img => URL.revokeObjectURL(img.preview));

      // Reset form
      setRating(1);
      setTitle('');
      setDescription('');
      setImages([]);
      setErrors({});
    } catch (error) {
      // Handle backend validation errors
      const errorMessage = error instanceof Error ? error.message : 'No se pudo enviar la reseña';
      
      setErrors({ submit: errorMessage });
      
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-transparent shadow-none border-none">
        <h2 className="text-2xl font-bold mb-4 text-gray-900 dark:text-white">Dejá tu reseña</h2>

        <div className="space-y-4">
            {/* Star Rating */}
            <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Calificación <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    onClick={() => handleStarClick(star)}
                    onMouseEnter={() => setHoveredRating(star)}
                    onMouseLeave={() => setHoveredRating(0)}
                    className="transition-all duration-200 hover:scale-110 active:scale-95 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 rounded-full p-1"
                    disabled={isSubmitting}
                >
                    <Star
                    className={`w-8 h-8 transition-all duration-200 ${
                        star <= (hoveredRating || rating)
                        ? 'fill-yellow-400 text-yellow-400 drop-shadow-lg'
                        : 'fill-gray-200 text-gray-300 dark:fill-gray-600 dark:text-gray-600'
                    }`}
                    />
                </button>
                ))}
                {rating > 0 && (
                <span className="ml-2 text-sm font-medium text-gray-600 dark:text-gray-400">
                    {rating} {rating === 1 ? 'estrella' : 'estrellas'}
                </span>
                )}
            </div>
            {errors.rating && (
                <p className="text-red-500 dark:text-red-400 text-sm">
                {errors.rating}
                </p>
            )}
            </div>

            {/* Title Input */}
            <div className="space-y-2">
            <label htmlFor="review-title" className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Título <span className="text-red-500">*</span>
            </label>
            <Input
                id="review-title"
                type="text"
                placeholder="Resumí tu experiencia en pocas palabras"
                value={title}
                onChange={(e) => {
                setTitle(e.target.value);
                // Clear errors when user types
                if (errors.title || errors.submit) {
                    setErrors((prev) => ({ ...prev, title: undefined, submit: undefined }));
                }
                }}
                disabled={isSubmitting}
                className="border-gray-300 dark:border-gray-600 focus:border-cyan-500 dark:focus:border-cyan-500 focus:ring-cyan-500"
            />
            {errors.title && (
                <p className="text-red-500 dark:text-red-400 text-sm">
                {errors.title}
                </p>
            )}
            </div>

            {/* Description Textarea */}
            <div className="space-y-2">
            <label htmlFor="review-description" className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Tu opinión <span className="text-red-500">*</span>
            </label>
            <Textarea
                id="review-description"
                placeholder="Contanos sobre tu experiencia..."
                value={description}
                onChange={(e) => {
                setDescription(e.target.value);
                // Clear errors when user types
                if (errors.description || errors.submit) {
                    setErrors((prev) => ({ ...prev, description: undefined, submit: undefined }));
                }
                }}
                disabled={isSubmitting}
                rows={5}
                className="border-gray-300 dark:border-gray-600 focus:border-cyan-500 dark:focus:border-cyan-500 focus:ring-cyan-500 resize-none"
            />
            {errors.description && (
                <p className="text-red-500 dark:text-red-400 text-sm">
                {errors.description}
                </p>
            )}
            </div>

            {/* Image Upload Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300">
                  <ImageIcon className="h-4 w-4 text-primary" />
                  Fotos (opcional)
                  <span className="text-xs text-muted-foreground font-normal">
                    ({images.length}/{MAX_IMAGES})
                  </span>
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={isSubmitting || images.length >= MAX_IMAGES}
                  className="gap-2 border-gray-300 dark:border-gray-600 hover:border-cyan-500 dark:hover:border-cyan-500"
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
                onChange={handleImageInputChange}
                className="hidden"
                disabled={isSubmitting}
              />

              {/* Drag & Drop Zone - Shows when no images */}
              {images.length === 0 && (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200 ease-in-out py-8 px-4 cursor-pointer",
                    isDragging
                      ? "border-cyan-500 dark:border-cyan-500 bg-cyan-500/10 scale-[1.02]"
                      : "border-gray-300 dark:border-gray-600 hover:border-cyan-500 dark:hover:border-cyan-500",
                    isSubmitting && "opacity-50 cursor-not-allowed"
                  )}
                  onClick={() => !isSubmitting && photoInputRef.current?.click()}
                >
                  <ImageIcon className={cn(
                    "mb-2 h-10 w-10 transition-colors duration-200",
                    isDragging ? "text-cyan-500" : "text-muted-foreground"
                  )} />
                  <p className="mb-1 text-sm font-medium text-foreground">
                    {isDragging ? "Suelta las imágenes aquí" : "Agregá fotos a tu reseña"}
                  </p>
                  <p className="text-xs text-muted-foreground text-center">
                    Arrastrá imágenes o hace clic para seleccionarlas
                  </p>
                </div>
              )}

              {/* Images Grid with Drag & Drop Overlay */}
              {images.length > 0 && (
                <div 
                  className="relative"
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  {/* Drag Overlay */}
                  {isDragging && !isSubmitting && images.length < MAX_IMAGES && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/10 backdrop-blur-sm animate-in fade-in duration-200">
                      <div className="flex flex-col items-center gap-2 text-center">
                        <ImageIcon className="h-10 w-10 text-primary" />
                        <p className="text-sm font-medium text-primary">
                          Suelta para agregar más imágenes
                        </p>
                      </div>
                    </div>
                  )}
                  
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {images.map((image, index) => (
                      <div
                        key={index}
                        className="group relative aspect-square overflow-hidden rounded-lg border border-gray-300 dark:border-gray-600 bg-muted"
                      >
                        <img
                          src={image.preview}
                          alt={`Preview ${index + 1}`}
                          className="h-full w-full object-cover"
                        />
                        
                        {/* Remove Button */}
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          disabled={isSubmitting}
                          className="absolute right-1 top-1 rounded-full bg-black/60 backdrop-blur-sm p-1.5 text-white opacity-0 group-hover:opacity-100 hover:bg-black/80 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50"
                          title="Eliminar imagen"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {errors.images && (
                <p className="text-red-500 dark:text-red-400 text-sm whitespace-pre-line">
                  {errors.images}
                </p>
              )}
            </div>

            {/* Submit Error Message */}
            {errors.submit && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                <p className="text-red-600 dark:text-red-400 text-sm">
                {errors.submit}
                </p>
            </div>
            )}

            {/* Submit Button */}
            <div className='w-1/2 mx-auto p-4'>
                <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className={cn(
                    "w-full font-semibold shadow-lg transition-all duration-300",
                    isTour 
                    ? "bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 py-6"
                    : "bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white py-6"
                )}
                >
                {isSubmitting ? (
                    <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Enviando...</span>
                    </>
                ) : (
                    <>
                    <MessageSquare className="w-4 h-4" />
                    <span>Publicar reseña</span>
                    </>
                )}
                </Button>
            </div>
        </div>
    </section>
  );
}