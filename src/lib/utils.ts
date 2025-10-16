import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

// Utilidades para responsive design
export const responsive = {
  // Contenedores responsive
  container: 'w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
  containerTight: 'w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8',
  containerWide: 'w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8',

  // Texto responsive
  textXs: 'text-xs sm:text-sm',
  textSm: 'text-sm sm:text-base',
  textBase: 'text-base sm:text-lg',
  textLg: 'text-lg sm:text-xl',
  textXl: 'text-xl sm:text-2xl',
  text2xl: 'text-2xl sm:text-3xl',
  text3xl: 'text-3xl sm:text-4xl lg:text-5xl',
  text4xl: 'text-4xl sm:text-5xl lg:text-6xl',

  // Espaciado responsive
  py: 'py-8 sm:py-12 lg:py-16',
  px: 'px-4 sm:px-6 lg:px-8',
  gap: 'gap-4 sm:gap-6 lg:gap-8',
  spaceY: 'space-y-4 sm:space-y-6 lg:space-y-8',
  mb: 'mb-4 sm:mb-6 lg:mb-8',
  mt: 'mt-4 sm:mt-6 lg:mt-8',

  // Grids responsive
  gridCols1: 'grid grid-cols-1',
  gridCols2: 'grid grid-cols-1 sm:grid-cols-2',
  gridCols3: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  gridCols4: 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  gridCols6: 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6',

  // Flex responsive
  flexCol: 'flex flex-col',
  flexRow: 'flex flex-col sm:flex-row',
  flexColReverse: 'flex flex-col-reverse sm:flex-row',

  // Botones responsive
  btnSm: 'px-4 py-2 text-sm sm:px-6 sm:py-3 sm:text-base',
  btnMd: 'px-6 py-3 text-base sm:px-8 sm:py-4 sm:text-lg',
  btnLg: 'px-8 py-4 text-lg sm:px-10 sm:py-5 sm:text-xl',

  // Cards responsive
  card: 'p-4 sm:p-6 lg:p-8',
  cardSm: 'p-3 sm:p-4 lg:p-6',

  // Imágenes responsive
  imgSquare: 'aspect-square object-cover',
  imgLandscape: 'aspect-video sm:aspect-[4/3] lg:aspect-video object-cover',
  imgPortrait: 'aspect-[3/4] sm:aspect-[4/5] lg:aspect-[3/4] object-cover',

  // Separaciones
  sectionGap: 'py-12 sm:py-16 lg:py-20 xl:py-24',
  componentGap: 'py-8 sm:py-12 lg:py-16',
};

// Breakpoints para uso en componentes
export const breakpoints = {
  xs: '(min-width: 475px)',
  sm: '(min-width: 640px)',
  md: '(min-width: 768px)',
  lg: '(min-width: 1024px)',
  xl: '(min-width: 1280px)',
  '2xl': '(min-width: 1536px)',
  '3xl': '(min-width: 1920px)',
} as const;

// Hook personalizado para detectar breakpoints
export const useBreakpoint = () => {
  if (typeof window === 'undefined') return 'md';
  
  const width = window.innerWidth;
  
  if (width >= 1920) return '3xl';
  if (width >= 1536) return '2xl';
  if (width >= 1280) return 'xl';
  if (width >= 1024) return 'lg';
  if (width >= 768) return 'md';
  if (width >= 640) return 'sm';
  if (width >= 475) return 'xs';
  
  return 'base';
};
