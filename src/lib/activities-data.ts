export interface Activity {
  id: number
  name: string
  type: string
  rating: number
  reviews: number
  price: number
  location: {
    country: string
    city: string
    neighborhood: string
    address: string
    phone?: string
    email?: string
    reference?: string
    coordinates: { lat: number; lng: number }
  }
  image: string
  trending?: boolean
  description?: string
  schedule?: string
  availableDates?: string[]
  capacity?: number
  media?: {
    photos: string[]
    videos?: string[]
  }
  reviewsList?: Review[]
}

export interface Review {
  userName: string
  rating: number
  title?: string
  text: string
  date: string
}

export const locations = {
  Argentina: {
    "Buenos Aires": ["Palermo", "Puerto Madero", "San Telmo", "Recoleta", "Costanera"],
  },
}

export const activities: Activity[] = [
  {
    id: 1,
    name: "Tour Gastronómico Puerto Madero",
    type: "Tour",
    rating: 4.8,
    reviews: 312,
    price: 4800,
    location: {
      country: "Argentina",
      city: "Buenos Aires",
      neighborhood: "Puerto Madero",
      address: "Av. Alicia Moreau de Justo 1750",
      phone: "+54 11 4555-5555",
      email: "info@toursgastronomicos.com",
      reference: "Frente al Puente de la Mujer",
      coordinates: { lat: -34.6083, lng: -58.3628 },
    },
    image: "/puerto-madero-food-tour.jpg",
    trending: true,
    description:
      "Descubre los sabores únicos de Puerto Madero en este tour gastronómico exclusivo. Visitarás los mejores restaurantes de la zona, probarás platos típicos argentinos y aprenderás sobre la historia culinaria de Buenos Aires. Incluye degustaciones en 5 establecimientos diferentes, desde parrillas tradicionales hasta cocina de autor contemporánea.",
    schedule: "Martes a Domingo: 18:00 - 21:00",
    capacity: 15,
    availableDates: ["2024-10-20", "2024-10-21", "2024-10-25", "2024-10-27", "2024-10-30"],
    media: {
      photos: ["/puerto-madero-restaurant-interior.jpg", "/argentine-steak-dinner.jpg", "/wine-tasting-buenos-aires.jpg"],
    },
    reviewsList: [
      {
        userName: "María González",
        rating: 5,
        title: "¡Experiencia increíble!",
        text: "El tour gastronómico superó todas mis expectativas. La guía fue muy profesional y los lugares visitados excelentes.",
        date: "2024-10-10",
      },
      {
        userName: "Juan Pérez",
        rating: 4,
        title: "Muy bueno",
        text: "Excelente relación precio-calidad. Los platillos fueron deliciosos.",
        date: "2024-10-08",
      },
      {
        userName: "Laura Martínez",
        rating: 5,
        title: "Recomendadísimo",
        text: "Una experiencia única. Conocimos lugares increíbles y la comida fue espectacular.",
        date: "2024-10-05",
      },
    ],
  },
  {
    id: 2,
    name: "Museo de Arte Moderno",
    type: "Museo",
    rating: 4.7,
    reviews: 289,
    price: 2500,
    location: {
      country: "Argentina",
      city: "Buenos Aires",
      neighborhood: "Palermo",
      address: "Av. Santa Fe 2845",
      phone: "+54 11 4822-3456",
      email: "info@museomoderno.com",
      reference: "A dos cuadras del Jardín Botánico",
      coordinates: { lat: -34.5875, lng: -58.3974 },
    },
    image: "/modern-art-museum-exterior.jpg",
    trending: true,
    description:
      "Explora las colecciones más importantes de arte moderno y contemporáneo de Argentina. El museo cuenta con obras de artistas nacionales e internacionales, exposiciones temporales y actividades educativas. Una experiencia cultural imperdible para los amantes del arte.",
    schedule: "Lunes a Viernes: 10:00 - 19:00, Sábados y Domingos: 11:00 - 20:00",
    capacity: 50,
    availableDates: ["2024-10-19", "2024-10-20", "2024-10-22", "2024-10-24", "2024-10-26"],
    media: {
      photos: ["/modern-art-gallery.png", "/contemporary-art-exhibition.png", "/art-museum-sculpture.jpg"],
    },
    reviewsList: [
      {
        userName: "Carlos Rodríguez",
        rating: 5,
        title: "Excelente museo",
        text: "Las exposiciones son de primer nivel. Muy recomendable para los amantes del arte.",
        date: "2024-10-12",
      },
      {
        userName: "Ana Silva",
        rating: 4,
        title: "Muy buena experiencia",
        text: "El museo es hermoso y las obras son impresionantes. Vale la pena la visita.",
        date: "2024-10-09",
      },
    ],
  },
  {
    id: 3,
    name: "Clases de Tango San Telmo",
    type: "Clase",
    rating: 4.9,
    reviews: 256,
    price: 3200,
    location: {
      country: "Argentina",
      city: "Buenos Aires",
      neighborhood: "San Telmo",
      address: "Defensa 1344",
      phone: "+54 11 4300-1234",
      email: "clases@tangosantelmo.com",
      reference: "Cerca de Plaza Dorrego",
      coordinates: { lat: -34.6217, lng: -58.3724 },
    },
    image: "/tango-dance-class-buenos-aires.jpg",
    trending: true,
    description:
      "Aprende a bailar tango con profesionales en el corazón de San Telmo. Las clases incluyen técnica básica, práctica guiada y una introducción a la historia del tango argentino. Perfectas para principiantes y nivel intermedio. Incluye bebida de bienvenida.",
    schedule: "Lunes, Miércoles y Viernes: 19:00 - 21:00",
    capacity: 20,
    availableDates: ["2024-10-21", "2024-10-23", "2024-10-25", "2024-10-28", "2024-10-30"],
    media: {
      photos: ["/tango-dancers-san-telmo.jpg", "/tango-class-studio.jpg", "/tango-shoes-dance-floor.jpg"],
      videos: ["/tango-dance-performance.jpg"],
    },
    reviewsList: [
      {
        userName: "Roberto Fernández",
        rating: 5,
        title: "¡Increíble!",
        text: "Los profesores son excelentes y el ambiente es muy acogedor. Aprendí mucho en pocas clases.",
        date: "2024-10-11",
      },
      {
        userName: "Sofía López",
        rating: 5,
        title: "Perfecta para principiantes",
        text: "Nunca había bailado tango y me sentí muy cómoda. Altamente recomendado.",
        date: "2024-10-07",
      },
    ],
  },
  {
    id: 4,
    name: "Paseo en Bicicleta Costanera",
    type: "Paseo",
    rating: 4.3,
    reviews: 45,
    price: 1800,
    location: {
      country: "Argentina",
      city: "Buenos Aires",
      neighborhood: "Costanera",
      address: "Av. Costanera Rafael Obligado 5790",
      phone: "+54 11 4788-9012",
      email: "info@bicicostanera.com",
      reference: "Frente a la Reserva Ecológica",
      coordinates: { lat: -34.5642, lng: -58.4156 },
    },
    image: "/bike-ride-waterfront-buenos-aires.jpg",
    description:
      "Recorre la hermosa costanera de Buenos Aires en bicicleta. Un paseo relajante de 2 horas con paradas en puntos panorámicos. Incluye bicicleta, casco y guía. Ideal para familias y grupos de amigos.",
    schedule: "Todos los días: 9:00 - 11:00, 16:00 - 18:00",
    capacity: 12,
    availableDates: ["2024-10-19", "2024-10-20", "2024-10-21", "2024-10-23", "2024-10-25"],
    media: {
      photos: ["/bike-path-river-view.jpg", "/cyclists-waterfront-park.jpg"],
    },
    reviewsList: [
      {
        userName: "Diego Morales",
        rating: 4,
        title: "Muy lindo paseo",
        text: "El recorrido es hermoso y el guía muy amable. Perfecto para un día soleado.",
        date: "2024-10-13",
      },
    ],
  },
  {
    id: 5,
    name: "Jardín Botánico",
    type: "Visita",
    rating: 4.2,
    reviews: 38,
    price: 800,
    location: {
      country: "Argentina",
      city: "Buenos Aires",
      neighborhood: "Palermo",
      address: "Av. Santa Fe 3951",
      phone: "+54 11 4831-4527",
      email: "visitas@jardinbotanico.gov.ar",
      reference: "Esquina con Av. Las Heras",
      coordinates: { lat: -34.5814, lng: -58.4154 },
    },
    image: "/botanical-garden-greenhouse.jpg",
    description:
      "Visita guiada por el Jardín Botánico Carlos Thays. Descubre más de 5,000 especies de plantas de todo el mundo en un oasis verde en medio de la ciudad. Perfecto para amantes de la naturaleza y la fotografía.",
    schedule: "Martes a Domingo: 10:00 - 18:00",
    capacity: 30,
    availableDates: ["2024-10-20", "2024-10-22", "2024-10-24", "2024-10-27", "2024-10-29"],
    media: {
      photos: [
        "/botanical-garden-paths.jpg",
        "/placeholder.svg?height=600&width=800",
        "/placeholder.svg?height=600&width=800",
      ],
    },
    reviewsList: [
      {
        userName: "Patricia Gómez",
        rating: 4,
        title: "Hermoso lugar",
        text: "Un lugar tranquilo y hermoso para pasar la tarde. La guía fue muy informativa.",
        date: "2024-10-14",
      },
    ],
  },
  {
    id: 6,
    name: "Restaurante La Parrilla",
    type: "Restaurante",
    rating: 4.6,
    reviews: 178,
    price: 5500,
    location: {
      country: "Argentina",
      city: "Buenos Aires",
      neighborhood: "Recoleta",
      address: "Av. Quintana 456",
      phone: "+54 11 4804-7890",
      email: "reservas@laparrilla.com",
      reference: "A una cuadra del Cementerio de Recoleta",
      coordinates: { lat: -34.5889, lng: -58.3932 },
    },
    image: "/placeholder.svg?height=400&width=600",
    description:
      "Disfruta de los mejores cortes de carne argentina en un ambiente elegante. Nuestra parrilla ofrece carnes premium, vinos selectos y un servicio de primera clase.",
    schedule: "Todos los días: 12:00 - 15:00, 20:00 - 23:30",
    capacity: 40,
    availableDates: ["2024-10-19", "2024-10-21", "2024-10-23", "2024-10-26", "2024-10-28"],
    media: {
      photos: ["/placeholder.svg?height=600&width=800", "/placeholder.svg?height=600&width=800"],
    },
    reviewsList: [
      {
        userName: "Miguel Ángel Torres",
        rating: 5,
        title: "La mejor carne de Buenos Aires",
        text: "Simplemente espectacular. La carne estaba en su punto perfecto y el servicio impecable.",
        date: "2024-10-15",
      },
      {
        userName: "Gabriela Ruiz",
        rating: 4,
        title: "Excelente experiencia",
        text: "Muy buena comida y ambiente. Un poco caro pero vale la pena.",
        date: "2024-10-10",
      },
    ],
  },
  {
    id: 7,
    name: "Hotel Boutique Palermo",
    type: "Hotel",
    rating: 4.5,
    reviews: 92,
    price: 12000,
    location: {
      country: "Argentina",
      city: "Buenos Aires",
      neighborhood: "Palermo",
      address: "Honduras 4872",
      phone: "+54 11 4832-1111",
      email: "info@hotelboutiquepalermo.com",
      reference: "En el corazón de Palermo Soho",
      coordinates: { lat: -34.5892, lng: -58.4258 },
    },
    image: "/placeholder.svg?height=400&width=600",
    description:
      "Hotel boutique de diseño en Palermo Soho. Habitaciones elegantes, desayuno gourmet incluido, terraza con vista panorámica y servicio personalizado.",
    schedule: "Check-in: 15:00, Check-out: 11:00",
    capacity: 8,
    availableDates: ["2024-10-22", "2024-10-24", "2024-10-26", "2024-10-29", "2024-10-31"],
    media: {
      photos: ["/placeholder.svg?height=600&width=800", "/placeholder.svg?height=600&width=800"],
    },
    reviewsList: [
      {
        userName: "Lucía Fernández",
        rating: 5,
        title: "Hermoso hotel",
        text: "Las habitaciones son preciosas y el personal muy atento. Excelente ubicación.",
        date: "2024-10-12",
      },
    ],
  },
]

export function getTrendingActivities(): Activity[] {
  return activities.filter((activity) => activity.trending && activity.rating >= 4.5 && activity.reviews >= 200)
}

export function getAllActivities(): Activity[] {
  return activities
}

export function getActivityById(id: number): Activity | undefined {
  return activities.find((activity) => activity.id === id)
}

export function getAvailableDates(activityId: number): string[] {
  const activity = getActivityById(activityId)
  return activity?.availableDates || []
}
