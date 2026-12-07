import { Product, Review, Order } from '../types';

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'hoodie-niebla-bogotana',
    name: 'Hoodie Oversized Niebla Bogotana',
    slug: 'hoodie-niebla-bogotana',
    category: 'sudaderas',
    categoryLabel: 'Sudaderas',
    brandLine: 'AURA Studio',
    collection: 'Colección Bogotá Tropics',
    badge: 'Edición Limitada',
    badgeType: 'secondary',
    priceMxn: 1150,
    description: 'Silueta slouchy reinterpretada en felpa andina peinada. Caída pesada de confección artesanal con volumen arquitectónico.',
    composition: '100% Felpa de Algodón Pesado 420 GSM',
    details: [
      'Hilo de fibra larga peinado a doble vuelta en Medellín',
      'Interior afelpado térmico con respirabilidad andina',
      'Costuras reforzadas con remaches de pespunte industrial',
      'Capucha ergonómica con caída natural y hombros caídos'
    ],
    careInstructions: [
      'Lavar en frío a mano (máx 30°C)',
      'Secado horizontal a la sombra',
      'Plancha a vapor leve en reverso',
      'No usar cloro ni blanqueador'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBCGuvoTV70SLHJ0U2aTGjmuUQgrgWhSpvRtiD39oxcrBkuJ8JszwlqwfaU9vmf7RYuGNcDXTzEf1R3NB56hm3lPxQ99ccVxKuOqLaaF2PxWbUjgBtcuML6-Hu2JNYeRWNGYaDytr078VlDoPqjsT4KsymeQ-ONQZG5adjgQOtIC5xybOGa5rwadaDVrhLTER1eyzA6xes27D_Nh7SEZsNS0QaIZ1ZTTkYTS4LGHQ',
      'https://lh3.go ogleusercontent.com/aida-public/AB6AXuCaXAkEPtLcF93hXUeEb1AiCyzGrn9AfdK36q1xMBG7naNBwnkPVn4q7uITK5fdiXXmm48GLTBpFpxg3A8-1RLTkGXhOuiB2LYgfe5g3HFs2462JjAai7UiRFgSu-o70_Usdp04oiEmSYpJhM3th0RCXxIpZog7QwFRU4Q47TKr0iX6gf0FoV2zSObPa8ttyeT1-jSuPqW8eZcuNNzILgNnhzrV97Am6ACW2Ash9g',
      'https://lh3.googleusercontent.com/aida-public/AB6AXuC1UaLafKGv8_19zyHir6kWek054r8pa0tu7hfA3qvwInssDFHMLionLn1nwRPJwZKayXjxhS8soqzpmoLeohx1DEhQNvGE7GOVMLhteijIYAHxxDmciNWrBY4Kclf7HlPuR5qtvKh28wIFsZ210ZaV1N8TfhYLHMINCvDKzYXKY29APqiolNy8_p675dO_12FTCcSuB5bavYSaRKeqiLrk2Qa10LxRop_KtOgf9g'
    ],
    colors: [
      { name: 'Niebla Ámbar', hex: '#e8a379', accentHex: '#f4a261', available: true },
      { name: 'Ceniza Andino', hex: '#cbd1db', accentHex: '#bcc4f1', available: true },
      { name: 'Carbón Mate', hex: '#342f30', accentHex: '#342f30', available: true }
    ],
    sizes: [
      { size: 'S', label: 'Cofre 116cm', stock: 12 },
      { size: 'M', label: 'Cofre 122cm', stock: 8 },
      { size: 'L', label: 'Cofre 128cm', stock: 3 },
      { size: 'XL', label: 'Cofre 134cm', stock: 2 }
    ],
    measurements: [
      { size: 'S', chest: '116 cm', length: '69 cm', sleeve: '58 cm' },
      { size: 'M', chest: '122 cm', length: '71 cm', sleeve: '60 cm' },
      { size: 'L', chest: '128 cm', length: '73 cm', sleeve: '61 cm' },
      { size: 'XL', chest: '134 cm', length: '75 cm', sleeve: '62 cm' }
    ],
    rating: 4.9,
    reviewCount: 42,
    featuredInHome: true,
    featuredInCatalog: true,
    active: true
  },
  {
    id: 'playera-boxy-neblina',
    name: "Playera Boxy 'Neblina'",
    slug: 'playera-boxy-neblina',
    category: 'camisetas',
    categoryLabel: 'Camisetas',
    brandLine: 'Aura Atelier',
    collection: 'Drop 01',
    badge: 'Nuevo',
    badgeType: 'primary',
    priceMxn: 850,
    description: 'Playera silueta boxy pesada con serigrafía geométrica andina sobre algodón orgánico en tono arena suave.',
    composition: '100% Algodón Peinado 280 GSM',
    details: [
      'Cuello acanalado grueso de 3cm que no pierde forma',
      'Corte amplio de hombros caídos con caída limpia',
      'Teñido mineral orgánico libre de químicos sintéticos'
    ],
    careInstructions: [
      'Lavar con prendas del mismo color a 30°C',
      'No usar secadora eléctrica'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBprbyRbq46buAM-SwOWOQg2R1viuq0JjhwFtFCEiOXPZmQv-ifnEbZnWrCt2Bp_s32ekYaTbdofmZPKYw3uJjd7O6NFaeaiRdzCvn1vpto253DlEn1vVi0pPcrhB1hWrbRwyYY4_4B5yCGG3b5EA9-fLzcX-BiMiGdAervxkdzGzna4DriLBADPcIrQZWO6cz9gJrDPRr1GF2-JXyFGrNpxiYHWgD93j89jrZqDw'
    ],
    colors: [
      { name: 'Arena Mineral', hex: '#ede6db', available: true },
      { name: 'Negro Grafito', hex: '#262423', available: true }
    ],
    sizes: [
      { size: 'S', label: 'Cofre 112cm', stock: 10 },
      { size: 'M', label: 'Cofre 118cm', stock: 14 },
      { size: 'L', label: 'Cofre 124cm', stock: 6 },
      { size: 'XL', label: 'Cofre 130cm', stock: 4 }
    ],
    measurements: [
      { size: 'S', chest: '112 cm', length: '68 cm', sleeve: '23 cm' },
      { size: 'M', chest: '118 cm', length: '70 cm', sleeve: '24 cm' },
      { size: 'L', chest: '124 cm', length: '72 cm', sleeve: '25 cm' },
      { size: 'XL', chest: '130 cm', length: '74 cm', sleeve: '26 cm' }
    ],
    rating: 4.8,
    reviewCount: 29,
    featuredInHome: true,
    featuredInCatalog: true,
    active: true
  },
  {
    id: 'pantalon-parachute-barro',
    name: 'Pantalón Parachute Barro',
    slug: 'pantalon-parachute-barro',
    category: 'pantalones',
    categoryLabel: 'Pantalones',
    brandLine: 'Línea Desierto',
    collection: "Resort '25",
    badge: "Resort '25",
    badgeType: 'secondary',
    priceMxn: 1450,
    description: 'Pantalón parachute utilitario en lino color barro terracota con cordones ajustables técnicos.',
    composition: '65% Lino Orgánico, 35% Algodón Rústico',
    details: [
      'Ajustadores metálicos de paracord en tobillo y cintura',
      'Bolsillos cargo laterales con fuelle ergonómico',
      'Textura transpirable para clima templado o cálido'
    ],
    careInstructions: [
      'Lavado suave en agua fría',
      'Planchar con tela húmeda'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAC7rJNL4E9XRl4MT_wAYid3KUcmi8qb4ZYWRcBILHlgXedNa1Mh2-7VsQ3PyzD8qUL5BXgQap9cxs2qRvNlBQdecPTu7KB4mmGE7wKoXWw_GVyKSx-bopSO3rQia3GGL-APiIdH9LgMk0Hxw4LrkfpocRS_sJE2Rsmuiukx8oUrfCKMSEUD1vv5Lu_MZStF_NscNB9lIYd1braqSGsxVYyc_71zpYMKmjre0Uigg'
    ],
    colors: [
      { name: 'Barro Terracota', hex: '#b25d39', available: true },
      { name: 'Olivo Seco', hex: '#5f644b', available: true }
    ],
    sizes: [
      { size: 'S', label: 'Cintura 28-30', stock: 4 },
      { size: 'M', label: 'Cintura 31-33', stock: 7 },
      { size: 'L', label: 'Cintura 34-36', stock: 5 },
      { size: 'XL', label: 'Cintura 37-38', stock: 2 }
    ],
    measurements: [
      { size: 'S', chest: '80 cm', length: '102 cm', sleeve: '32 cm' },
      { size: 'M', chest: '86 cm', length: '104 cm', sleeve: '33 cm' },
      { size: 'L', chest: '92 cm', length: '106 cm', sleeve: '34 cm' },
      { size: 'XL', chest: '98 cm', length: '108 cm', sleeve: '35 cm' }
    ],
    rating: 4.9,
    reviewCount: 38,
    featuredInHome: true,
    featuredInCatalog: true,
    active: true
  },
  {
    id: 'sudadera-french-terry-bruma',
    name: "Sudadera French Terry 'Bruma'",
    slug: 'sudadera-french-terry-bruma',
    category: 'sudaderas',
    categoryLabel: 'Sudaderas',
    brandLine: 'AURA Studio',
    collection: 'Drop Limitado',
    badge: 'Drop Limitado',
    badgeType: 'tertiary',
    priceMxn: 1790,
    description: 'Sudadera zip completa en felpa francesa sin cardar en tono azul pizarra lavado con costuras vivas.',
    composition: '100% Algodón Francés No Perchado 460 GSM',
    details: [
      'Cremallera bidireccional YKK con tirador de acero cepillado',
      'Remates en costura overlock expuesta decorativa',
      'Bolsillos frontales invisibles en costura lateral'
    ],
    careInstructions: [
      'Lavar del revés con cremallera cerrada',
      'Secado horizontal'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBg4uIV---zlFK0iJPf6Lp8G24s9vxHgc8JxI-Hx-fNXcMsuKBbkTyvscygA4KyBhIxzG91rIshOq9YcIwx8t2UL7d8p8LTDR-JphqR1_RnjsYhS8miMkCiALIK8fQK_5JPddp-euz4sgZGsauhuSXwnyxcvKiNvJU53Z_YvabTnfg5J1xamoJiaG9FU_eCJg47vdklvIMCSxhiBk8kcX8jFBUyyywOz1DhiCkhMA'
    ],
    colors: [
      { name: 'Lavanda Pizarra', hex: '#878fa3', available: true }
    ],
    sizes: [
      { size: 'S', label: 'Cofre 114cm', stock: 5 },
      { size: 'M', label: 'Cofre 120cm', stock: 8 },
      { size: 'L', label: 'Cofre 126cm', stock: 6 },
      { size: 'XL', label: 'Cofre 132cm', stock: 3 }
    ],
    measurements: [
      { size: 'S', chest: '114 cm', length: '70 cm', sleeve: '62 cm' },
      { size: 'M', chest: '120 cm', length: '72 cm', sleeve: '63 cm' },
      { size: 'L', chest: '126 cm', length: '74 cm', sleeve: '64 cm' },
      { size: 'XL', chest: '132 cm', length: '76 cm', sleeve: '65 cm' }
    ],
    rating: 4.7,
    reviewCount: 19,
    featuredInHome: true,
    featuredInCatalog: true,
    active: true
  },
  {
    id: 'mule-senderismo-solsticio',
    name: "Mule Senderismo 'Solsticio'",
    slug: 'mule-senderismo-solsticio',
    category: 'calzado',
    categoryLabel: 'Calzado',
    brandLine: 'Aura Calzado',
    collection: 'Línea Andes',
    badge: 'Artesanal',
    badgeType: 'accent',
    priceMxn: 2100,
    description: 'Mule trail artesanal en cuero gamuzado y malla transpirable arena con acentos ámbar solar y suela dentada vibram.',
    composition: 'Gamuza de Vacuno, Ripstop de Poliéster y Suela Dentada EVA/Caucho',
    details: [
      'Plantilla anatómica forrada en piel con amortiguación de doble densidad',
      'Correa de velcro técnico para ajuste instantáneo',
      'Suela dentada antideslizante con agarre multidireccional'
    ],
    careInstructions: [
      'Limpiar con cepillo de cerdas suaves para gamuza',
      'Aplicar protector hidrófugo'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDJOxJ0ywiOIK8veHKP-WBQlO265csHkftfr8ISAtgyoKNBEF3DjEwnkzqfduLxRRnMMpPEZ9bTcUDMoWVC2gyDSP8dmRGLuEgh6k17XFhRm66Y1N3XW-BrNiKLcnxtj7YXKrWvUEdoThp0jI7jGhFj16694TXnOWoMZ--eJa-QlR4FBuHar9CrG63Ub5q4QGpG3bX_NGX2bcysQWmitnoJBnvDWNB8rzpBSq4f0A'
    ],
    colors: [
      { name: 'Arena Solar', hex: '#d9c2a7', available: true }
    ],
    sizes: [
      { size: '25 MX', label: 'Talla 25', stock: 3 },
      { size: '26 MX', label: 'Talla 26', stock: 5 },
      { size: '27 MX', label: 'Talla 27', stock: 4 },
      { size: '28 MX', label: 'Talla 28', stock: 2 },
      { size: '29 MX', label: 'Talla 29', stock: 1 }
    ],
    measurements: [
      { size: '25 MX', chest: '25.5 cm', length: '9.8 cm', sleeve: '3.5 cm' },
      { size: '26 MX', chest: '26.5 cm', length: '10.0 cm', sleeve: '3.5 cm' },
      { size: '27 MX', chest: '27.5 cm', length: '10.2 cm', sleeve: '3.5 cm' },
      { size: '28 MX', chest: '28.5 cm', length: '10.4 cm', sleeve: '3.5 cm' },
      { size: '29 MX', chest: '29.5 cm', length: '10.6 cm', sleeve: '3.5 cm' }
    ],
    rating: 5.0,
    reviewCount: 31,
    featuredInHome: true,
    featuredInCatalog: false,
    active: true
  },
  {
    id: 'solaris-valparaiso',
    name: 'Solaris Valparaíso',
    slug: 'solaris-valparaiso',
    category: 'camisetas',
    categoryLabel: 'Camisetas',
    brandLine: 'AURA Atelier',
    collection: 'Drop 04',
    badge: 'Oversized',
    badgeType: 'primary',
    priceMxn: 650,
    description: 'Camiseta oversize en algodón pima peruano teñida en tono durazno cálido con tipografía brutalista de Valparaíso.',
    composition: '100% Algodón Pima Peruano Extra Peinado',
    details: [
      'Textura ultrasuave y fresca con fibra larga resistente',
      'Serigrafía al agua con relieve táctil',
      'Hombros relajados y mangas amplias hasta el codo'
    ],
    careInstructions: [
      'Lavar con agua fría del revés',
      'No usar blanqueadores'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCqfGKZ4msnbIvX_tZZdZe6DBYTkpOW-SZQxVlvNp56QkEpYVV5VORMOQC0pzQcVtM-NmQ9ZC-8a9QNZGSSQFO-Aabva-PxfZIAncfcKeSi9GUaooYAvD-DhflrJIINkyk4TRVW-ZgWKNapiead2zhgJeCZ73EwVQjXXwhwwyJNteR2Qe3b8nBHHecwCm6NXinZYZWX-aYolrHrMTK5FUpFNG1jZxCoNtXyZqnjnw'
    ],
    colors: [
      { name: 'Durazno Valparaíso', hex: '#d9825b', available: true }
    ],
    sizes: [
      { size: 'S', label: 'Cofre 114cm', stock: 6 },
      { size: 'M', label: 'Cofre 120cm', stock: 2 },
      { size: 'L', label: 'Cofre 126cm', stock: 4 },
      { size: 'XL', label: 'Cofre 132cm', stock: 2 }
    ],
    measurements: [
      { size: 'S', chest: '114 cm', length: '71 cm', sleeve: '24 cm' },
      { size: 'M', chest: '120 cm', length: '73 cm', sleeve: '25 cm' },
      { size: 'L', chest: '126 cm', length: '75 cm', sleeve: '26 cm' },
      { size: 'XL', chest: '132 cm', length: '77 cm', sleeve: '27 cm' }
    ],
    rating: 4.9,
    reviewCount: 16,
    featuredInHome: false,
    featuredInCatalog: true,
    active: true
  },
  {
    id: 'cargo-oaxaca-dune',
    name: "Cargo 'Oaxaca Dune'",
    slug: 'cargo-oaxaca-dune',
    category: 'pantalones',
    categoryLabel: 'Pantalones',
    brandLine: 'Línea Desierto',
    collection: 'Drop 04',
    badge: 'Envío Gratis',
    badgeType: 'secondary',
    priceMxn: 1280,
    description: 'Pantalón cargo de pernera holgada con pinzas de articulación y cordones rústicos de algodón crudo.',
    composition: '55% Lino, 45% Algodón Pesado',
    details: [
      'Pliegues en rodilla para máxima libertad de movimiento',
      'Bolsillos utilitarios con cierre de botón a presión',
      'Pretina elástica con cordón de ajuste grueso'
    ],
    careInstructions: [
      'Lavar a mano o ciclo delicado',
      'Secado tendido'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDHb3vVxPb9cl6qm1qDwuMe5o9oNip0HuqUTxnWuU-4lTiGL2iXck5XODLktSFHll7GYgxHVu2NVc1aEdBVuKZ0TNOx3udO6fDUmt8YPjfyKCfdldTCi-AeUlkcJay82iqRvwgfSnqQbGBEEilC6bc-N4u-eyIG7ZFg3Y210I91SWhlQZnnvB1CUFFLB2aqBuxOuZeoqWa32MecUOxBK4GC5fXkXz12oQAE-JEcGw'
    ],
    colors: [
      { name: 'Arena Duna', hex: '#bfab8b', available: true }
    ],
    sizes: [
      { size: '30', label: 'Cintura 30', stock: 4 },
      { size: '32', label: 'Cintura 32', stock: 8 },
      { size: '34', label: 'Cintura 34', stock: 3 }
    ],
    measurements: [
      { size: '30', chest: '78 cm', length: '103 cm', sleeve: '31 cm' },
      { size: '32', chest: '84 cm', length: '105 cm', sleeve: '33 cm' },
      { size: '34', chest: '90 cm', length: '107 cm', sleeve: '34 cm' }
    ],
    rating: 4.8,
    reviewCount: 22,
    featuredInHome: false,
    featuredInCatalog: true,
    active: true
  },
  {
    id: 'boxy-copacabana-wave',
    name: "Boxy 'Copacabana Wave'",
    slug: 'boxy-copacabana-wave',
    category: 'camisetas',
    categoryLabel: 'Camisetas',
    brandLine: 'Resort Drop',
    collection: 'Drop 04',
    badge: 'Últimas piezas',
    badgeType: 'warning',
    priceMxn: 590,
    description: 'Camiseta de corte boxy cropped unisex en lino verde espuma y marfil con ondulaciones geométricas sutiles.',
    composition: '100% Lino Orgánico Lavado a la Piedra',
    details: [
      'Corte cuadrado corto que cae sobre la cintura',
      'Textura con relieve sutil inspirado en los paseos de Copacabana',
      'Tejido prelavado para evitar encogimiento'
    ],
    careInstructions: [
      'Lavar con jabón neutro en agua fría',
      'No retorcer'
    ],
    images: [
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBhbi9ki1ADlCVLGqWBBN2FhPNO5ni_blGDqqwuAR3Ix-VyVv6mS-Q7Hh4x4hEahh_PLByu3pr5CvM-nbJQZWV0qq4wKsQjr3wAKz6sH3-PPNpTOb2LmV8RY3eZHRKd5l5uFVbG0ypE-3VQvOtaNljbCw_mX2oQYP6zqC7xt-fNDWrzHd03H4P8vzkk2Nx_20A0r7n-1SaNt-kEBhFKcIrK0Z61ixd5a2ghuYM6nQ'
    ],
    colors: [
      { name: 'Verde Espuma', hex: '#b5c8ba', available: true }
    ],
    sizes: [
      { size: 'S', label: 'Cofre 110cm', stock: 1 },
      { size: 'M', label: 'Cofre 116cm', stock: 4 },
      { size: 'L', label: 'Cofre 122cm', stock: 2 }
    ],
    measurements: [
      { size: 'S', chest: '110 cm', length: '58 cm', sleeve: '21 cm' },
      { size: 'M', chest: '116 cm', length: '60 cm', sleeve: '22 cm' },
      { size: 'L', chest: '122 cm', length: '62 cm', sleeve: '23 cm' }
    ],
    rating: 4.7,
    reviewCount: 14,
    featuredInHome: false,
    featuredInCatalog: true,
    active: true
  }
];

export const INITIAL_REVIEWS: Review[] = [
  {
    id: 'rev-1',
    productId: 'hoodie-niebla-bogotana',
    author: 'Mateo R.',
    verifiedOrder: true,
    rating: 5,
    date: 'Hace 3 días',
    text: 'La textura del algodón 420 GSM es descomunal. No se deforma tras horas de uso y el tono Niebla Ámbar tiene un matiz terracota suave que resalta muchísimo en persona. Compra obligada si buscas streetwear sobrio.',
    variantInfo: 'Talla M • Niebla Ámbar',
    status: 'approved'
  },
  {
    id: 'rev-2',
    productId: 'hoodie-niebla-bogotana',
    author: 'Valentina G.',
    verifiedOrder: true,
    rating: 5,
    date: 'Hace 1 semana',
    text: 'El peso de la capucha cae perfecto hacia atrás sin ahogar el cuello. Vivo en Bogotá y el aislamiento térmico es ideal para las tardes frías sin necesidad de llevar chaqueta encima.',
    variantInfo: 'Talla S • Ceniza Andino',
    status: 'approved'
  },
  {
    id: 'rev-3',
    productId: 'hoodie-niebla-bogotana',
    author: 'Camilo S.',
    verifiedOrder: true,
    rating: 4,
    date: 'Hace 2 semanas',
    text: 'Excelente confección y acabados limpios. Es verdaderamente holgada, así que si prefieren corte estándar aconsejo ordenar una talla menos de su habitual.',
    variantInfo: 'Talla L • Carbón Mate',
    status: 'approved'
  }
];

export const INITIAL_ORDERS: Order[] = [
  {
    orderNumber: 'AURA-2026-88192',
    idempotencyKey: 'idemp_demo_88192',
    createdAt: '2026-10-24 14:32',
    customerEmail: 'mateo.vallejo@lifestyle.co',
    customerName: 'Mateo Vallejo',
    shippingAddress: {
      country: 'México',
      street: 'Álvaro Obregón 154, Int 3B',
      city: 'Roma Norte, CDMX',
      postalCode: '06700'
    },
    items: [
      {
        id: 'hoodie-niebla-bogotana_M_Niebla-Ambar',
        productId: 'hoodie-niebla-bogotana',
        productName: 'Hoodie Oversized Niebla Bogotana',
        priceMxn: 1150,
        quantity: 1,
        size: 'M',
        color: 'Niebla Ámbar',
        image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBCGuvoTV70SLHJ0U2aTGjmuUQgrgWhSpvRtiD39oxcrBkuJ8JszwlqwfaU9vmf7RYuGNcDXTzEf1R3NB56hm3lPxQ99ccVxKuOqLaaF2PxWbUjgBtcuML6-Hu2JNYeRWNGYaDytr078VlDoPqjsT4KsymeQ-ONQZG5adjgQOtIC5xybOGa5rwadaDVrhLTER1eyzA6xes27D_Nh7SEZsNS0QaIZ1ZTTkYTS4LGHQ',
        collection: 'Colección Bogotá Tropics',
        composition: '100% Felpa de Algodón Pesado 420 GSM',
        maxStock: 8
      }
    ],
    subtotalMxn: 1150,
    shippingMxn: 0,
    dapEstimatedMxn: 0,
    totalMxn: 1150,
    currencyUsed: 'MXN',
    exchangeRateUsed: 1.0,
    status: 'En preparación',
    paymentMethod: 'mercadopago',
    paymentId: 'MP-9348102941',
    courier: 'DHL Express Satelital',
    trackingNumber: 'AURA-MX-88192',
    timeline: [
      { status: 'Pagado', timestamp: '24 Oct 14:35', note: 'Pago acreditado vía Mercado Pago' },
      { status: 'En preparación', timestamp: '25 Oct 09:10', location: 'Taller Central CDMX', note: 'Prenda empacada en funda de tela biodegradable' }
    ]
  }
];
