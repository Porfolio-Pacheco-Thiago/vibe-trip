'use client';

import { useState } from 'react';
import { MessageSquare, Star } from 'lucide-react';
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
  }) => void;
}

export default function ReviewInput({
  entityId,
  isTour = false,
  onReviewSubmit,
}: ReviewInputProps) {
  const { user, isLoggedIn } = useAuth();
  const [rating, setRating] = useState<number>(1);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errors, setErrors] = useState<{
    rating?: string;
    title?: string;
    description?: string;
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

  const handleSubmit = async () => {
    // Clear previous errors
    setErrors({});
    
    // Validation
    const newErrors: typeof errors = {};
    
    if (rating === 0) {
      newErrors.rating = 'Por favor seleccioná una calificación';
    }

    if (!title.trim()) {
      newErrors.title = 'Por favor ingresá un título para tu reseña';
    } else if (title.length > 200) {
      newErrors.title = 'El título no puede tener más de 200 caracteres';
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
      // Call the callback with the review data
      if (onReviewSubmit) {
        onReviewSubmit({
          rating,
          title: title.trim(),
          description: description.trim(),
        });
      }

      // Show success message
      toast({
        title: '¡Reseña enviada!',
        description: 'Tu reseña se ha publicado correctamente',
      });

      // Reset form
      setRating(1);
      setTitle('');
      setDescription('');
      setErrors({});
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'No se pudo enviar la reseña',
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
                // Clear title error when user types
                if (errors.title) {
                    setErrors((prev) => ({ ...prev, title: undefined }));
                }
                }}
                maxLength={200}
                disabled={isSubmitting}
                className="border-gray-300 dark:border-gray-600 focus:border-cyan-500 dark:focus:border-cyan-500 focus:ring-cyan-500"
            />
            <div className="flex justify-between items-center">
                {errors.title && (
                <p className="text-red-500 dark:text-red-400 text-sm">
                    {errors.title}
                </p>
                )}
                <span className={`text-xs text-gray-500 dark:text-gray-400 ${errors.title ? '' : 'ml-auto'}`}>
                {title.length}/200
                </span>
            </div>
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
                const words = e.target.value.trim().split(/\s+/).filter(w => w.length > 0);
                if (words.length <= 500) {
                    setDescription(e.target.value);
                    // Clear description error when user types
                    if (errors.description) {
                    setErrors((prev) => ({ ...prev, description: undefined }));
                    }
                }
                }}
                disabled={isSubmitting}
                rows={5}
                className="border-gray-300 dark:border-gray-600 focus:border-cyan-500 dark:focus:border-cyan-500 focus:ring-cyan-500 resize-none"
            />
            <div className="flex justify-between items-center">
                {errors.description && (
                <p className="text-red-500 dark:text-red-400 text-sm">
                    {errors.description}
                </p>
                )}
                <span className={`text-xs text-gray-500 dark:text-gray-400 ${errors.description ? '' : 'ml-auto'}`}>
                {description.trim().split(/\s+/).filter(w => w.length > 0).length}/500 palabras
                </span>
            </div>
            </div>

            {/* Submit Button */}
            <div className='w-1/2 mx-auto p-4'>
                <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className={cn(
                    "w-full font-semibold shadow-lg transition-all duration-300",
                    isTour 
                    ? "h-14 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-600 hover:to-teal-600 text-base font-bold text-white shadow-xl hover:shadow-2xl hover:scale-[1.03] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 group relative overflow-hidden"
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