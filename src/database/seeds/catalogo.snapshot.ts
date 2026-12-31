/* eslint-disable */
// ARCHIVO GENERADO por scripts/generate-catalogo-snapshot.ts — no editar a mano.
// Fuente: website/catalogo.json
import type { Catalog } from './catalogo.types';

export const CATALOGO_SNAPSHOT: Catalog = {
  "meta": {
    "name": "Luxury Horizon — Catálogo",
    "currency": "COP",
    "destinations": [
      "cartagena",
      "medellin"
    ],
    "source": "website/cartagena.html, website/medellin.html",
    "notes": "Catálogo consolidado de experiencias. Precios en pesos colombianos (COP) por persona salvo indicación. Textos bilingües (es/en) donde el sitio los provee."
  },
  "destinations": [
    {
      "id": "cartagena",
      "name": "Cartagena",
      "catalog_page": "website/cartagena.html",
      "images_dir": "images/catalogo",
      "products": [
        {
          "id": "pao-pao",
          "name": "Pao Pao",
          "price_cop": 390000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Experiencia Premium",
            "en": "Premium Experience"
          },
          "highlights": {
            "es": [
              "Snorkel Guiado — Explora los arrecifes de coral en las Islas del Rosario",
              "Piscina de Agua Dulce — Área exclusiva para refrescarte con vista al mar",
              "Cóctel de Bienvenida — Bienvenida tropical desde el momento en que llegas",
              "Tour de Fragatas — Recorrido panorámico por las Islas del Rosario",
              "Wellness Diario — Yoga, cornhole y actividades de bienestar incluidas",
              "Islas del Rosario — Paraíso natural a 45 minutos de Cartagena"
            ],
            "en": [
              "Guided Snorkeling — Explore the coral reefs in the Rosario Islands",
              "Freshwater Pool — Exclusive area to cool off with ocean views",
              "Welcome Cocktail — A tropical welcome from the moment you arrive",
              "Frigate Bird Tour — Panoramic tour around the Rosario Islands",
              "Daily Wellness — Yoga, cornhole, and wellness activities included",
              "Rosario Islands — A natural paradise 45 minutes from Cartagena"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha rápida — ida y vuelta",
              "Cóctel de bienvenida",
              "5 opciones de almuerzo a la carta",
              "Asoleadora en playa privada",
              "Tour de fragatas panorámico",
              "Snorkel guiado incluido",
              "Piscina de agua dulce",
              "Wellness diario y clases de yoga",
              "Campeonato de cornhole",
              "Traslado al Oceanario (opcional)"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Welcome cocktail",
              "5 à la carte lunch options",
              "Lounger on private beach",
              "Panoramic frigate bird tour",
              "Guided snorkeling included",
              "Freshwater pool",
              "Daily wellness and yoga classes",
              "Cornhole championship",
              "Transfer to the Oceanarium (optional)"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)",
              "entrada al Oceanario"
            ],
            "en": [
              "pier tax $40,000 COP (cash)",
              "Oceanarium entrance"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 7:30 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 7:30 a.m."
          },
          "images": [
            "images/catalogo/pao-pao-1.webp",
            "images/catalogo/pao-pao-2.webp",
            "images/catalogo/pao-pao-3.webp",
            "images/catalogo/pao-pao-4.webp",
            "images/catalogo/pao-pao-5.webp"
          ]
        },
        {
          "id": "mangata",
          "name": "Mangata",
          "price_cop": 399000,
          "price_unit": "COP / persona",
          "description": {
            "es": null,
            "en": null
          },
          "highlights": {
            "es": [
              "6 x 5 en cerveza — ¡pagan 5 y la 6ta es gratis!",
              "2x1 todo el día en cócteles seleccionados",
              "Snorkel junto a la avioneta de Pablo Escobar"
            ],
            "en": [
              "6 x 5 on beer — pay for 5 and the 6th is free!",
              "2x1 all day on selected cocktails",
              "Snorkel next to Pablo Escobar's plane"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lanchas deportivas — ida y vuelta",
              "Copa de champaña o jugo natural de bienvenida",
              "Cama, sala o silla asoleadora",
              "Tour panorámico por las islas",
              "Snorkel — ver la avioneta hundida de Pablo Escobar",
              "2x1 todo el día en cócteles: Cuba Libre, Margarita, Mojito, Caipiroska",
              "Cubetazo de cerveza todo el día — pagan 5, la 6ta es gratis",
              "Almuerzo a la carta — 8 opciones (pescado, pollo, mariscos, pasta, pizza…)",
              "Ducha de agua dulce · Toallas · DJ diario",
              "Kayaks y Paddleboards · Bicicleta por la isla"
            ],
            "en": [
              "Transport by speedboat — round trip",
              "Welcome glass of champagne or fresh juice",
              "Bed, lounge, or sun chair",
              "Panoramic tour of the islands",
              "Snorkeling — see Pablo Escobar's sunken plane",
              "2x1 all day on cocktails: Cuba Libre, Margarita, Mojito, Caipiroska",
              "Beer bucket all day — pay for 5, the 6th is free",
              "À la carte lunch — 8 options (fish, chicken, seafood, pasta, pizza…)",
              "Freshwater shower · Towels · Daily DJ",
              "Kayaks and paddleboards · Bike ride around the island"
            ]
          },
          "not_includes": {
            "es": [
              "Impuesto Parques Nacionales $13.500 COP (efectivo)",
              "Actividades adicionales"
            ],
            "en": [
              "National Parks tax $13,500 COP (cash)",
              "Additional activities"
            ]
          },
          "embarkation": {
            "es": "Marina Todomar Bocagrande · 7:30 a.m.",
            "en": "Todomar Marina, Bocagrande · 7:30 a.m."
          },
          "images": [
            "images/catalogo/mangata-1.webp",
            "images/catalogo/mangata-2.webp",
            "images/catalogo/mangata-3.webp",
            "images/catalogo/mangata-4.webp"
          ]
        },
        {
          "id": "sabai",
          "name": "Sabai Marítimo",
          "price_cop": 470000,
          "price_unit": "COP / persona",
          "description": {
            "es": null,
            "en": null
          },
          "highlights": {
            "es": [
              "Impuesto Incluido — Sin cobros adicionales sorpresa al llegar",
              "14 Opciones de Almuerzo — El menú más variado de todos los clubes",
              "Café Ilimitado + WiFi — Comodidades únicas todo el día",
              "Recorrido Panorámico — Fuerte de Bocachica + Bahía de Barú",
              "DJ en Vivo — Ambiente musical sábados y domingos",
              "Piscina + Kayaks — Paddle board, vóley y raquetas incluidos"
            ],
            "en": [
              "Tax Included — No surprise extra charges on arrival",
              "14 Lunch Options — The most varied menu of all the clubs",
              "Unlimited Coffee + WiFi — Unique comforts all day long",
              "Panoramic Tour — Bocachica Fort + Barú Bay",
              "Live DJ — Musical atmosphere on Saturdays and Sundays",
              "Pool + Kayaks — Paddleboard, volleyball, and rackets included"
            ]
          },
          "includes": {
            "es": [
              "Impuesto de salida incluido",
              "Transporte en lancha compartida — ida y vuelta",
              "Botella de agua a bordo",
              "Panorámico al Fuerte de Bocachica",
              "Panorámico por la Península de Barú y Cholón",
              "Paleta de frutas de bienvenida",
              "Cama de playa privada",
              "Baño opcional en Isla del Rosario (30 min)",
              "Almuerzo a la carta — 14 opciones",
              "Kayaks y Paddleboards · Vóley · Raquetas",
              "Café ilimitado · WiFi · DJ en vivo (sáb y dom)",
              "Piscina · Ducha agua dulce · Toalla"
            ],
            "en": [
              "Departure tax included",
              "Shared boat transport — round trip",
              "Bottled water on board",
              "Panoramic views of Bocachica Fort",
              "Panoramic tour of the Barú Peninsula and Cholón",
              "Welcome fruit skewer",
              "Private beach bed",
              "Optional swim stop at Isla del Rosario (30 min)",
              "À la carte lunch — 14 options",
              "Kayaks and paddleboards · Volleyball · Rackets",
              "Unlimited coffee · WiFi · Live DJ (Sat & Sun)",
              "Pool · Freshwater shower · Towel"
            ]
          },
          "not_includes": {
            "es": [],
            "en": []
          },
          "embarkation": {
            "es": "Marina Todomar · 7:20 a.m. — Regreso: 3:00 p.m.",
            "en": "Todomar Marina · 7:20 a.m. — Return: 3:00 p.m."
          },
          "images": [
            "images/catalogo/sabai-1.webp",
            "images/catalogo/sabai-2.webp",
            "images/catalogo/sabai-3.webp",
            "images/catalogo/sabai-4.webp",
            "images/catalogo/sabai-5.webp",
            "images/catalogo/sabai-6.webp"
          ]
        },
        {
          "id": "capri-beach",
          "name": "Capri Beach Club",
          "price_cop": 460000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Open Bar · Bilingüe",
            "en": "Open Bar · Bilingual"
          },
          "highlights": {
            "es": [
              "Host Bilingüe — Guía en español e inglés durante todo el recorrido",
              "Open Bar 11am – 1pm — Margaritas, cervezas y cóctel de la casa incluidos",
              "Tour Panorámico 45 min — Recorrido completo por el archipiélago del Rosario",
              "Snorkel + Paddle Board — Actividades acuáticas incluidas sin costo adicional",
              "DJ en Vivo — Ambiente musical los fines de semana",
              "Islas del Rosario — Paraíso natural a 45 minutos de Cartagena"
            ],
            "en": [
              "Bilingual Host — Guide in Spanish and English throughout the tour",
              "Open Bar 11am – 1pm — Margaritas, beers, and house cocktail included",
              "45-Min Panoramic Tour — Full tour of the Rosario archipelago",
              "Snorkel + Paddleboard — Water activities included at no extra cost",
              "Live DJ — Musical atmosphere on weekends",
              "Rosario Islands — A natural paradise 45 minutes from Cartagena"
            ]
          },
          "includes": {
            "es": [
              "Bote deportivo — ida y vuelta",
              "Host bilingüe a bordo (español e inglés)",
              "Tour panorámico 45 min por el archipiélago",
              "Open Bar 11am–1pm: margarita, cerveza, cóctel de la casa",
              "Almuerzo a la carta — 5 opciones + bebida incluida",
              "Paddle board y snorkel",
              "DJ en vivo los fines de semana",
              "Camas y sillas asoleadoras",
              "Toallas y ducha de agua dulce"
            ],
            "en": [
              "Speedboat — round trip",
              "Bilingual host on board (Spanish and English)",
              "45-min panoramic tour of the archipelago",
              "Open Bar 11am–1pm: margarita, beer, house cocktail",
              "À la carte lunch — 5 options + drink included",
              "Paddleboard and snorkeling",
              "Live DJ on weekends",
              "Beach beds and sun chairs",
              "Towels and freshwater shower"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $40,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 7:30 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 7:30 a.m."
          },
          "images": [
            "images/catalogo/capri-beach-1.webp",
            "images/catalogo/capri-beach-2.webp",
            "images/catalogo/capri-beach-3.webp",
            "images/catalogo/capri-beach-4.webp"
          ]
        },
        {
          "id": "ibbiza",
          "name": "IBBIZA Beach",
          "price_cop": 380000,
          "price_unit": "COP / persona",
          "description": {
            "es": null,
            "en": null
          },
          "highlights": {
            "es": [
              "Playa Privada — Acceso exclusivo a la playa con toda la comodidad",
              "Cóctel de Bienvenida — Bienvenida tropical desde el primer momento",
              "4 Opciones de Almuerzo — Sancocho IBBIZA, pescado, pechuga y opción veggie",
              "Piscinas Incluidas — Zona de piscinas con vista al mar Caribe",
              "DJ en Vivo — Música y ambiente toda la jornada",
              "Islas del Rosario — Aguas cristalinas del Caribe colombiano"
            ],
            "en": [
              "Private Beach — Exclusive beach access with every comfort",
              "Welcome Cocktail — A tropical welcome from the very first moment",
              "4 Lunch Options — Sancocho IBBIZA, fish, chicken breast, and a veggie option",
              "Pools Included — Pool area with Caribbean sea views",
              "Live DJ — Music and atmosphere all day long",
              "Rosario Islands — Crystal-clear waters of the Colombian Caribbean"
            ]
          },
          "includes": {
            "es": [
              "Transporte en bote deportivo — ida y vuelta",
              "Cóctel de bienvenida",
              "Almuerzo a la carta con bebida — 4 opciones",
              "Acceso a playa privada",
              "Acceso a piscinas",
              "Camas de playa",
              "DJ en vivo"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Welcome cocktail",
              "À la carte lunch with drink — 4 options",
              "Private beach access",
              "Access to pools",
              "Beach beds",
              "Live DJ"
            ]
          },
          "not_includes": {
            "es": [
              "Impuesto Parques Nacionales $26.000 COP",
              "actividades adicionales"
            ],
            "en": [
              "National Parks tax $26,000 COP",
              "additional activities"
            ]
          },
          "embarkation": {
            "es": "Marina Todomar · Bocagrande",
            "en": "Todomar Marina · Bocagrande"
          },
          "images": [
            "images/catalogo/ibbiza-1.webp",
            "images/catalogo/ibbiza-2.webp",
            "images/catalogo/ibbiza-3.webp"
          ]
        },
        {
          "id": "palmarito",
          "name": "Palmarito Beach",
          "price_cop": 230000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Todo Incluido",
            "en": "All Inclusive"
          },
          "highlights": {
            "es": [
              "Almuerzo Tipo Buffet — La experiencia más completa en Tierra Bomba",
              "Kioscos de Palma — Ambiente caribeño auténtico bajo las palmas",
              "Piscina + Parque Infantil — Ideal para toda la familia con niños",
              "Hamacas y Asoleadoras — Relax total frente al mar Caribe",
              "Mejor Precio — $230.000 — La opción más accesible de toda la oferta",
              "Isla de Tierra Bomba — A minutos del centro histórico de Cartagena"
            ],
            "en": [
              "Buffet-Style Lunch — The most complete experience on Tierra Bomba",
              "Palm-Thatched Kiosks — Authentic Caribbean atmosphere under the palms",
              "Pool + Playground — Ideal for the whole family with kids",
              "Hammocks and Sun Loungers — Total relaxation facing the Caribbean Sea",
              "Best Price — $230,000 — The most affordable option of the whole catalog",
              "Tierra Bomba Island — Minutes from Cartagena's historic center"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha — ida y regreso",
              "Cóctel de bienvenida",
              "Almuerzo tipo buffet",
              "Uso de todas las instalaciones",
              "Camas y sillas asoleadoras",
              "Kioscos de palma (según disponibilidad)",
              "Piscina",
              "Parque infantil",
              "Zona de hamacas"
            ],
            "en": [
              "Boat transport — round trip",
              "Welcome cocktail",
              "Buffet-style lunch",
              "Use of all facilities",
              "Beach beds and sun chairs",
              "Palm-thatched kiosks (subject to availability)",
              "Pool",
              "Children's playground",
              "Hammock area"
            ]
          },
          "not_includes": {
            "es": [
              "Decoración en cama asoleadora (valor adicional)"
            ],
            "en": [
              "Sun bed decoration (extra charge)"
            ]
          },
          "embarkation": {
            "es": "Detrás del Hospital de Bocagrande · 8:00–11:00 a.m.",
            "en": "Behind Bocagrande Hospital · 8:00–11:00 a.m."
          },
          "images": [
            "images/catalogo/palmarito-1.webp",
            "images/catalogo/palmarito-2.webp",
            "images/catalogo/palmarito-3.webp",
            "images/catalogo/palmarito-4.webp",
            "images/catalogo/palmarito-5.webp",
            "images/catalogo/palmarito-6.webp",
            "images/catalogo/palmarito-7.webp",
            "images/catalogo/palmarito-8.webp"
          ]
        },
        {
          "id": "borabora-area",
          "name": "Bora Bora Club",
          "price_cop": 450000,
          "price_unit": "COP / persona",
          "description": {
            "es": "🌴 BORA BORA BEACH CLUB – ÁREA CLUB 🌴  \n\nDisfruta un día inolvidable en el paraíso con una experiencia completa frente al mar.\n\n✨ INCLUYE:  \n• 🚤 Transporte en lancha rápida (ida y vuelta)  \n• 🍹 Cóctel de bienvenida  \n• 🍽️ 5 opciones de almuerzo a elegir  \n• 🏖️ Cama de playa o asoleadora para descansar  \n\n📍 Punto de encuentro:  \nMuelle La Bodeguita – Puerta #3  \n\n⏰ Hora de salida: 7:30 a.m.  \n(Reserva garantizada hasta las 8:20 a.m.)\n\n⚠️ Importante:  \n• Experiencia solo para mayores de 18 años  \n• No incluye tasa portuaria.",
            "en": "🌴 BORA BORA BEACH CLUB – CLUB AREA 🌴\n\nEnjoy an unforgettable day in paradise with a complete seafront experience.\n\n✨ INCLUDES:\n• 🚤 Speedboat transport (round trip)\n• 🍹 Welcome cocktail\n• 🍽️ 5 lunch options to choose from\n• 🏖️ Beach bed or lounger to relax\n\n📍 Meeting point:\nLa Bodeguita Pier – Gate #3\n\n⏰ Departure time: 7:30 a.m.\n(Reservation guaranteed until 8:20 a.m.)\n\n⚠️ Important:\n• Experience for adults 18+ only\n• Pier tax not included."
          },
          "highlights": {
            "es": [
              "Solo mayores de 18 — ambiente adulto premium",
              "Islas del Rosario — paraíso a 45 min de Cartagena"
            ],
            "en": [
              "Adults only (18+) — premium adult atmosphere",
              "Rosario Islands — a paradise 45 minutes from Cartagena"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha rápida — ida y vuelta",
              "Cóctel de bienvenida",
              "5 opciones de almuerzo a elegir",
              "Cama de playa o asoleadora",
              "Acceso completo al Área Club"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Welcome cocktail",
              "5 lunch options to choose from",
              "Beach bed or lounger",
              "Full access to the Club Area"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $40,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 7:30 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 7:30 a.m."
          },
          "upsell": {
            "es": "Haz upgrade al Área VIP por $490.000 (10 opciones de almuerzo, cóctel especial y zona VIP).",
            "en": "Upgrade to the VIP Area for $490,000 (10 lunch options, special cocktail and VIP zone)."
          },
          "images": [
            "images/catalogo/borabora-area-1.webp",
            "images/catalogo/borabora-area-2.webp",
            "images/catalogo/borabora-area-3.webp",
            "images/catalogo/borabora-area-4.webp"
          ]
        },
        {
          "id": "borabora-vip",
          "name": "Bora Bora VIP",
          "price_cop": 550000,
          "price_unit": "COP / persona",
          "description": {
            "es": "🌟 BORA BORA  ÁREA VIP 🌟  \n\nVive una experiencia exclusiva en uno de los beach clubs más top de Cartagena.  \nMás comodidad, más opciones y acceso total para que disfrutes el paraíso al máximo.\n\n✨ INCLUYE:  \n• 🚤 Transporte en lancha rápida (ida y vuelta)  \n• 🍹 Cóctel de bienvenida especial  \n• 🍽️ 10 opciones de almuerzo a elegir  \n• 🏖️ Cama de playa o asoleadora  \n• 👑 Acceso completo a Área VIP + Área Club  \n\n📍 Punto de encuentro:  \nMuelle La Bodeguita – Puerta #3  \n\n⏰ Hora de salida: 7:30 a.m.  \n(Reserva garantizada hasta las 8:20 a.m.)\n\n⚠️ Importante:  \n• Solo para mayores de 18 años  \n• No incluye tasa portuaria ni seguro",
            "en": "🌟 BORA BORA VIP AREA 🌟\n\nLive an exclusive experience at one of the top beach clubs in Cartagena.\nMore comfort, more options and full access so you enjoy paradise to the fullest.\n\n✨ INCLUDES:\n• 🚤 Speedboat transport (round trip)\n• 🍹 Special welcome cocktail\n• 🍽️ 10 lunch options to choose from\n• 🏖️ Beach bed or lounger\n• 👑 Full access to VIP Area + Club Area\n\n📍 Meeting point:\nLa Bodeguita Pier – Gate #3\n\n⏰ Departure time: 7:30 a.m.\n(Reservation guaranteed until 8:20 a.m.)\n\n⚠️ Important:\n• Adults 18+ only\n• Pier tax and insurance not included"
          },
          "highlights": {
            "es": [
              "Zona exclusiva VIP — servicio y atención diferenciada",
              "10 opciones de almuerzo — la carta más amplia del club",
              "Solo mayores de 18 — ambiente adulto premium"
            ],
            "en": [
              "Exclusive VIP Zone — dedicated service and attention",
              "10 lunch options — the widest menu in the club",
              "Adults only (18+) — premium adult atmosphere"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha rápida — ida y vuelta",
              "Cóctel de bienvenida especial",
              "10 opciones de almuerzo a elegir",
              "Acceso completo Área VIP + Área Club",
              "Cama de playa o asoleadora",
              "Zona VIP exclusiva con servicio diferenciado"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Special welcome cocktail",
              "10 lunch options to choose from",
              "Full access to VIP Area + Club Area",
              "Beach bed or lounger",
              "Exclusive VIP zone with dedicated service"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $40,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 7:30 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 7:30 a.m."
          },
          "images": [
            "images/catalogo/borabora-vip-1.webp",
            "images/catalogo/borabora-vip-2.webp",
            "images/catalogo/borabora-vip-3.webp",
            "images/catalogo/borabora-vip-4.webp"
          ]
        },
        {
          "id": "mantas",
          "name": "Mantas Beach",
          "price_cop": 390000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Playa · DJ · Open Bar",
            "en": "Beach · DJ · Open Bar"
          },
          "highlights": {
            "es": [
              "2x1 en Cócteles — Todo el día en cócteles seleccionados",
              "6x5 Cervezas — Pagas 5 y tomas 6 — todo el día",
              "Isla Grande — Arena blanca y aguas cristalinas del Caribe"
            ],
            "en": [
              "2x1 on Cocktails — All day on selected cocktails",
              "6x5 Beers — Pay for 5, get 6 — all day",
              "Isla Grande — White sand and crystal-clear Caribbean waters"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha rápida — ida y regreso",
              "Bebida de bienvenida (champagne o limonada)",
              "Almuerzo a la carta — 8 opciones + bebida",
              "Asoleadora",
              "Paddleboard y kayaks",
              "Duchas de agua dulce",
              "Traslado al oceanario",
              "Acceso a zonas comunes, beach bar y muelle privado"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Welcome drink (champagne or lemonade)",
              "À la carte lunch — 8 options + drink",
              "Sun lounger",
              "Paddleboard and kayaks",
              "Freshwater showers",
              "Transfer to the oceanarium",
              "Access to common areas, beach bar, and private pier"
            ]
          },
          "not_includes": {
            "es": [
              "tarifa administrativa",
              "entrada al oceanario",
              "toallas"
            ],
            "en": [
              "administrative fee",
              "oceanarium entrance",
              "towels"
            ]
          },
          "embarkation": {
            "es": "Muelle Todomar — Bocagrande · 7:30 a.m.",
            "en": "Todomar Pier — Bocagrande · 7:30 a.m."
          },
          "images": [
            "images/catalogo/mantas-1.webp",
            "images/catalogo/mantas-2.webp",
            "images/catalogo/mantas-3.webp"
          ]
        },
        {
          "id": "paue",
          "name": "Paue",
          "price_cop": 460000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Lujo en el Mar",
            "en": "Luxury at Sea"
          },
          "highlights": {
            "es": [
              "Bote Deportivo de Lujo — Traslado exclusivo con música y champaña a bordo",
              "Copa de Champaña — Bienvenida premium desde el primer momento",
              "Arroz con Camarones — Entre las mejores opciones de almuerzo del catálogo",
              "Paddle Board Incluido — Actividades acuáticas sin costo adicional",
              "Hamacas y Camas de Playa — Máximo confort frente al Caribe",
              "Islas del Rosario — Experiencia de lujo en el paraíso caribeño"
            ],
            "en": [
              "Luxury Speedboat — Exclusive transfer with music and champagne on board",
              "Glass of Champagne — A premium welcome from the very first moment",
              "Shrimp Rice — One of the best lunch options in the whole catalog",
              "Paddleboard Included — Water activities at no extra cost",
              "Hammocks and Beach Beds — Maximum comfort facing the Caribbean",
              "Rosario Islands — A luxury experience in Caribbean paradise"
            ]
          },
          "includes": {
            "es": [
              "Transporte en bote deportivo de lujo — ida y vuelta",
              "Botella de agua al abordar + música a bordo",
              "Copa de champaña de bienvenida",
              "Tour panorámico Islas del Rosario (opcional)",
              "Almuerzo a la carta + bebida — 4 opciones",
              "Sillas asoleadoras, hamacas y camas de playa",
              "Paddle board incluido"
            ],
            "en": [
              "Luxury speedboat transport — round trip",
              "Bottled water on boarding + music on board",
              "Welcome glass of champagne",
              "Panoramic Rosario Islands tour (optional)",
              "À la carte lunch + drink — 4 options",
              "Sun chairs, hammocks, and beach beds",
              "Paddleboard included"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $40,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #4 · 7:15 a.m.",
            "en": "La Bodeguita Pier — Gate #4 · 7:15 a.m."
          },
          "images": [
            "images/catalogo/paue-1.webp",
            "images/catalogo/paue-2.webp",
            "images/catalogo/paue-3.webp",
            "images/catalogo/paue-4.webp"
          ]
        },
        {
          "id": "tour-bahia",
          "name": "Tour Bahía",
          "price_cop": 130000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Atardecer · Open Bar",
            "en": "Sunset · Open Bar"
          },
          "highlights": {
            "es": [
              "Puesta de Sol — El atardecer más espectacular de Cartagena desde el mar",
              "Open Bar + 2 Cervezas — Cuba Libre, Aguardiente y cervezas de bienvenida",
              "DJ en Vivo — Música crossover y ambiente de rumba en alta mar",
              "Vistas Panorámicas — Armada Nacional, Bahía de Manga, Castillogrande",
              "Discoteca Incluida — Entrada gratis a discoteca en el Centro Histórico",
              "$130.000 — Mejor Precio Nocturno — La noche más completa al precio más accesible"
            ],
            "en": [
              "Sunset — Cartagena's most spectacular sunset, seen from the sea",
              "Open Bar + 2 Beers — Cuba Libre, Aguardiente, and welcome beers",
              "Live DJ — Crossover music and party atmosphere out at sea",
              "Panoramic Views — Naval Base, Manga Bay, Castillogrande",
              "Nightclub Included — Free nightclub entry in the Historic Center",
              "$130,000 — Best Night Price — The most complete night out at the most affordable price"
            ]
          },
          "includes": {
            "es": [
              "3 horas de recorrido por la Bahía de Cartagena",
              "Vistas: Armada Nacional, Bahía de Manga, Castillogrande, Bocagrande y puesta de sol",
              "2 cervezas de bienvenida",
              "Barra libre en Cuba Libre y Aguardiente",
              "Snack incluido",
              "Música Crossover + DJ en vivo",
              "Barco deportivo — capacidad 41 personas",
              "Amplio espacio para bailar",
              "Entrada gratis a discoteca en el Centro Histórico"
            ],
            "en": [
              "3-hour tour of Cartagena Bay",
              "Views: Naval Base, Manga Bay, Castillogrande, Bocagrande, and sunset",
              "2 welcome beers",
              "Open bar on Cuba Libre and Aguardiente",
              "Snack included",
              "Crossover music + live DJ",
              "Speedboat — capacity for 41 people",
              "Plenty of room to dance",
              "Free nightclub entry in the Historic Center"
            ]
          },
          "not_includes": {
            "es": [
              "No fumar a bordo",
              "Quitarse calzado al embarcar",
              "Ropa cómoda"
            ],
            "en": [
              "No smoking on board",
              "Remove shoes when boarding",
              "Comfortable clothing"
            ]
          },
          "embarkation": {
            "es": "Muelle de madera · Puerta #6 · Torre del Reloj · 4:40 p.m.",
            "en": "Wooden pier · Gate #6 · Clock Tower · 4:40 p.m."
          },
          "images": [
            "images/catalogo/tour-bahia-1.webp",
            "images/catalogo/tour-bahia-2.webp"
          ]
        },
        {
          "id": "islabela",
          "name": "Isla Bela",
          "price_cop": 390000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Yoga · Kayak · Oceanario",
            "en": "Yoga · Kayak · Oceanarium"
          },
          "highlights": {
            "es": [
              "Clases de Yoga — Sábados, domingos y festivos frente al mar",
              "Kayak Disponible — Actividad acuática en las cristalinas aguas del Rosario",
              "Acceso al Oceanario — Traslado incluido, entrada opcional",
              "Cóctel de Bienvenida — Recepción tropical desde el primer momento",
              "Acceso Libre — Explora todas las instalaciones libremente",
              "Islas del Rosario — 50 minutos del centro histórico de Cartagena"
            ],
            "en": [
              "Yoga Classes — Saturdays, Sundays, and holidays facing the sea",
              "Kayak Available — A water activity in the crystal-clear waters of Rosario",
              "Oceanarium Access — Transfer included, entrance optional",
              "Welcome Cocktail — A tropical welcome from the very first moment",
              "Free Access — Explore all the facilities freely",
              "Rosario Islands — 50 minutes from Cartagena's historic center"
            ]
          },
          "includes": {
            "es": [
              "Lancha deportiva — ida y regreso (50 min)",
              "Cóctel de bienvenida",
              "Almuerzo típico caribeño — 3 opciones",
              "Uso libre de todas las instalaciones",
              "Restaurante incluido",
              "Traslado al Oceanario (opcional, entrada aparte)",
              "Uso de kayak (sujeto a disponibilidad)",
              "Clases de yoga — sábados, domingos y festivos"
            ],
            "en": [
              "Speedboat — round trip (50 min)",
              "Welcome cocktail",
              "Typical Caribbean lunch — 3 options",
              "Free use of all facilities",
              "Restaurant included",
              "Transfer to the Oceanarium (optional, entrance not included)",
              "Kayak use (subject to availability)",
              "Yoga classes — Saturdays, Sundays, and holidays"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP",
              "entrada al Oceanario",
              "duchas"
            ],
            "en": [
              "pier tax $40,000 COP",
              "Oceanarium entrance",
              "showers"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3",
            "en": "La Bodeguita Pier — Gate #3"
          },
          "images": [
            "images/catalogo/islabela-1.webp",
            "images/catalogo/islabela-2.webp",
            "images/catalogo/islabela-3.webp",
            "images/catalogo/islabela-4.webp"
          ]
        },
        {
          "id": "catamaran",
          "name": "Atardecer en Catamarán",
          "price_cop": 170000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Open Bar · 2 Horas",
            "en": "Open Bar · 2 Hours"
          },
          "highlights": {
            "es": [
              "Atardecer Único — El mejor atardecer de Cartagena desde el mar",
              "Open Bar Incluido — Cócteles seleccionados durante todo el recorrido",
              "Catamarán Premium — Embarcación espaciosa y cómoda para disfrutar",
              "Música y Animación — Ambiente festivo con animador en vivo",
              "Vistas Panorámicas — Murallas, Ciudad Amurallada y Bahía al caer el sol"
            ],
            "en": [
              "Unique Sunset — Cartagena's best sunset, seen from the sea",
              "Open Bar Included — Selected cocktails throughout the tour",
              "Premium Catamaran — A spacious, comfortable boat to enjoy",
              "Music and Entertainment — A festive atmosphere with a live entertainer",
              "Panoramic Views — The Walls, Walled City, and Bay at sunset"
            ]
          },
          "includes": {
            "es": [
              "Barra libre en cócteles seleccionados — todo el recorrido",
              "Snacks incluidos a bordo",
              "Animador a bordo",
              "Música durante todo el recorrido",
              "Recorrido panorámico por la Bahía de Cartagena"
            ],
            "en": [
              "Open bar on selected cocktails — the whole tour",
              "Snacks included on board",
              "Onboard entertainer",
              "Music throughout the tour",
              "Panoramic tour of Cartagena Bay"
            ]
          },
          "not_includes": {
            "es": [
              "Impuesto portuario $20.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $20,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3",
            "en": "La Bodeguita Pier — Gate #3"
          },
          "images": [
            "images/catalogo/catamaran-1.webp",
            "images/catalogo/catamaran-2.webp"
          ]
        },
        {
          "id": "bonavida",
          "name": "Catamarán Bonavida",
          "price_cop": 390000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Pasadía · Islas del Rosario",
            "en": "Day Trip · Rosario Islands"
          },
          "highlights": {
            "es": [
              "Catamarán Premium — Navega en catamarán con zarpe incluido",
              "Dos Paradas — Frente a Isla Grande y Punta Gigante",
              "Snorkel Incluido — Máscaras y tubos para explorar el Caribe",
              "Barra Libre Sin Alcohol — Agua, gaseosa, limonada y jugo de temporada"
            ],
            "en": [
              "Premium Catamaran — Sail by catamaran with departure tax included",
              "Two Stops — Off Isla Grande and Punta Gigante",
              "Snorkel Included — Masks and snorkels to explore the Caribbean",
              "Non-Alcoholic Open Bar — Water, soda, lemonade, and seasonal juice"
            ]
          },
          "includes": {
            "es": [
              "Transporte en catamarán (ida y vuelta) — impuesto de zarpe incluido",
              "Snacks de bienvenida — mini fritos típicos",
              "Barra libre de bebidas sin alcohol (agua, gaseosa, limonada, jugo)",
              "Almuerzo a elegir — arroz con mariscos, arroz con pollo o arroz vegetariano",
              "Máscaras y tubos para snorkeling (no guiado)",
              "Servicio de bar a bordo — bebidas con alcohol (venta separada)"
            ],
            "en": [
              "Catamaran transport (round trip) — departure tax included",
              "Welcome snacks — mini traditional fritters",
              "Open bar of non-alcoholic drinks (water, soda, lemonade, juice)",
              "Choice of lunch — seafood rice, chicken rice, or vegetarian rice",
              "Masks and snorkels for snorkeling (not guided)",
              "Onboard bar service — alcoholic drinks (sold separately)"
            ]
          },
          "not_includes": {
            "es": [],
            "en": []
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 8:00 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 8:00 a.m."
          },
          "images": [
            "images/catalogo/bonavida-1.webp",
            "images/catalogo/bonavida-2.webp",
            "images/catalogo/bonavida-3.webp",
            "images/catalogo/bonavida-4.webp"
          ]
        },
        {
          "id": "citytour",
          "name": "City Tour",
          "price_cop": 85000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Histórico & Cultural",
            "en": "Historic & Cultural"
          },
          "highlights": {
            "es": [
              "Castillo de San Felipe — Patrimonio de la Humanidad UNESCO",
              "Ciudad Amurallada — Calles coloniales del centro histórico",
              "Getsemaní — El barrio más colorido y auténtico de Cartagena",
              "Zapatos Viejos — El monumento más fotografiado de la ciudad"
            ],
            "en": [
              "San Felipe Castle — UNESCO World Heritage Site",
              "Walled City — Colonial streets of the historic center",
              "Getsemaní — Cartagena's most colorful and authentic neighborhood",
              "Old Shoes — The city's most photographed monument"
            ]
          },
          "includes": {
            "es": [
              "Recorrido por el Centro Histórico y Ciudad Amurallada",
              "Castillo de San Felipe de Barajas",
              "Monumento de los Zapatos Viejos",
              "Letrero gigante de Cartagena",
              "Barrio Getsemaní y sus murales",
              "Guía local acompañante",
              "Transporte incluido"
            ],
            "en": [
              "Tour of the Historic Center and Walled City",
              "San Felipe de Barajas Castle",
              "Old Shoes Monument",
              "Giant Cartagena sign",
              "Getsemaní neighborhood and its murals",
              "Accompanying local guide",
              "Transport included"
            ]
          },
          "not_includes": {
            "es": [],
            "en": []
          },
          "embarkation": {
            "es": "Recogida en hotel — Bocagrande, Laguito, Marbella",
            "en": "Hotel pickup — Bocagrande, Laguito, Marbella"
          },
          "images": [
            "images/catalogo/citytour-1.webp",
            "images/catalogo/citytour-2.webp",
            "images/catalogo/citytour-3.webp",
            "images/catalogo/citytour-4.webp"
          ]
        },
        {
          "id": "brsantamarta",
          "name": "Barranquilla & Santa Marta",
          "price_cop": 240000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Día Completo",
            "en": "Full Day"
          },
          "highlights": {
            "es": [
              "Monumento de Shakira — Ícono cultural en el corazón de Barranquilla",
              "Bahía de Santa Marta — Una de las bahías más bellas del Caribe",
              "Museo del Oro Tayrona — Historia y cultura de la civilización Tayrona",
              "Rodadero — 3 Horas — Playa, compras y piscina incluidos"
            ],
            "en": [
              "Shakira Monument — A cultural icon in the heart of Barranquilla",
              "Santa Marta Bay — One of the most beautiful bays in the Caribbean",
              "Tayrona Gold Museum — History and culture of the Tayrona civilization",
              "Rodadero — 3 Hours — Beach, shopping, and pool included"
            ]
          },
          "includes": {
            "es": [
              "Desayuno ligero — sándwich y jugo",
              "Almuerzo incluido en el recorrido",
              "Transporte en bus climatizado",
              "Guía acompañante todo el día",
              "Barranquilla: Letras, Malecón del Caimán, Ventana del Mundo, Monumento de Shakira, Aleta del Tiburón",
              "Santa Marta: Pibe Valderrama, Bahía, Museo del Oro Tayrona, Catedral, Letras",
              "Rodadero — 3 horas de playa y piscina"
            ],
            "en": [
              "Light breakfast — sandwich and juice",
              "Lunch included during the tour",
              "Air-conditioned bus transport",
              "Accompanying guide all day",
              "Barranquilla: Letters sign, Malecón del Caimán, Window of the World, Shakira Monument, Shark Fin",
              "Santa Marta: Pibe Valderrama, Bay, Tayrona Gold Museum, Cathedral, Letters sign",
              "Rodadero — 3 hours of beach and pool"
            ]
          },
          "not_includes": {
            "es": [],
            "en": []
          },
          "embarkation": {
            "es": "Recogida en hotel — Bocagrande, Laguito, Marbella · 4:00 a.m.",
            "en": "Hotel pickup — Bocagrande, Laguito, Marbella · 4:00 a.m."
          },
          "images": [
            "images/catalogo/brsantamarta-1.webp",
            "images/catalogo/brsantamarta-2.webp",
            "images/catalogo/brsantamarta-3.webp",
            "images/catalogo/brsantamarta-4.webp"
          ]
        },
        {
          "id": "chiva",
          "name": "Chiva Rumbera",
          "price_cop": 40000,
          "price_unit": "COP / persona",
          "description": {
            "es": "City Tour Nocturno",
            "en": "Night City Tour"
          },
          "highlights": {
            "es": [
              "Chiva Tradicional — El transporte más icónico y colorido de Colombia",
              "Castillo de San Felipe — El monumento histórico más imponente de Cartagena",
              "Animación en Vivo — Animador y música crossover durante todo el recorrido",
              "Entrada Discoteca Taboo — La noche continúa — entrada incluida en el precio"
            ],
            "en": [
              "Traditional Chiva — Colombia's most iconic and colorful mode of transport",
              "San Felipe Castle — Cartagena's most imposing historic monument",
              "Live Entertainment — Entertainer and crossover music throughout the tour",
              "Taboo Nightclub Entry — The night continues — entry included in the price"
            ]
          },
          "includes": {
            "es": [
              "Recogida y retorno en puntos autorizados",
              "Visita al Monumento de los Zapatos Viejos",
              "Visita panorámica al Castillo de San Felipe",
              "Visita al letrero gigante de Cartagena",
              "Música Crossover durante todo el recorrido",
              "Animación a bordo",
              "Entrada a la Discoteca Taboo incluida"
            ],
            "en": [
              "Pickup and drop-off at authorized points",
              "Visit to the Old Shoes Monument",
              "Panoramic visit to San Felipe Castle",
              "Visit to the giant Cartagena sign",
              "Crossover music throughout the tour",
              "Onboard entertainment",
              "Taboo Nightclub entry included"
            ]
          },
          "not_includes": {
            "es": [],
            "en": []
          },
          "embarkation": {
            "es": "Recogida en hotel — Zona Norte de Cartagena",
            "en": "Hotel pickup — Zona Norte, Cartagena"
          },
          "images": [
            "images/catalogo/chiva-1.webp",
            "images/catalogo/chiva-2.webp",
            "images/catalogo/chiva-3.webp"
          ]
        },
        {
          "id": "isla-palma",
          "name": "Isla Palma",
          "price_cop": 490000,
          "price_unit": "COP / persona",
          "description": {
            "es": "🌞🪸 PASADÍA HOTEL ISLA PALMA 🐠🦩\n\nReserva Natural – Exclusividad – Playa de Ensueño\n\n📍 Salida desde Cartagena – Muelle La Bodeguita\n\n\n📅 Disponible: Todos los días\n\n⸻\n\n🚐 Recogida\n\n⏰ Desde las 5:30 a.m. en:\nBocagrande, Laguito, Castillo Grande y Marbella.\n\n📍 Si no te encuentras en estas zonas:\nPunto de encuentro en Muelle La Bodeguita – Puerta #2 a las 5:45 a.m.\n\n⸻\n\n✨ ¿Qué incluye tu experiencia?\n\n🧑🏽‍💼 Guía acompañante a bordo\n🚐 Traslado hotel – muelle\n🍉 Snack de fruta antes del embarque\n🚤 Recorrido panorámico por Islas del Rosario y Archipiélago de San Bernardo (1h30 – 2h aprox.)\n🏝️ Parada exclusiva en Hotel Isla Palma – Reserva Natural\n🍹 Cóctel de bienvenida\n🍽️ Almuerzo gourmet:\n        •        Proteína a elección (carne, pollo o pescado)\n        •        Acompañantes\n        •        Barra de ensaladas\n        •        Jugo\n        •        Postre típico\n\n🌊 Playa de arena blanca y aguas turquesas\n🤿 Ideal para snorkeling (recomendamos llevar tu propio kit)",
            "en": "🌞🪸 ISLA PALMA HOTEL DAY TRIP 🐠🦩\n\nNature Reserve – Exclusivity – Dream Beach\n\n📍 Departure from Cartagena – La Bodeguita Pier\n\n📅 Available: Every day\n\n⸻\n\n🚐 Pickup\n\n⏰ From 5:30 a.m. in:\nBocagrande, Laguito, Castillo Grande and Marbella.\n\n📍 If you are not in these areas:\nMeeting point at La Bodeguita Pier – Gate #2 at 5:45 a.m.\n\n⸻\n\n✨ What does your experience include?\n\n🧑🏽‍💼 Onboard escort guide\n🚐 Hotel – pier transfer\n🍉 Fruit snack before boarding\n🚤 Panoramic tour of the Rosario Islands and San Bernardo Archipelago (1h30 – 2h approx.)\n🏝️ Exclusive stop at Hotel Isla Palma – Nature Reserve\n🍹 Welcome cocktail\n🍽️ Gourmet lunch:\n        •        Protein of choice (beef, chicken or fish)\n        •        Side dishes\n        •        Salad bar\n        •        Juice\n        •        Traditional dessert\n\n🌊 White-sand beach and turquoise waters\n🤿 Ideal for snorkeling (we recommend bringing your own kit)"
          },
          "highlights": {
            "es": [
              "Reserva Natural — Hotel Isla Palma, un paraíso exclusivo de arena blanca y aguas turquesas",
              "Ideal para Snorkeling — Aguas turquesas perfectas para snorkeling (lleva tu propio equipo)",
              "Cóctel de Bienvenida — Recepción tropical desde el primer momento",
              "Almuerzo Gourmet — Proteína a elección, barra de ensaladas, jugo y postre típico",
              "Recogida en Hotel — Traslado incluido desde Bocagrande, Laguito, Castillo Grande y Marbella (5:30 a.m.)",
              "Rosario y San Bernardo — Recorrido panorámico por dos archipiélagos del Caribe (1h30–2h)"
            ],
            "en": [
              "Nature Reserve — Hotel Isla Palma, an exclusive paradise of white sand and turquoise waters",
              "Great for Snorkeling — Turquoise waters perfect for snorkeling (bring your own gear)",
              "Welcome Cocktail — A tropical welcome from the very first moment",
              "Gourmet Lunch — Protein of choice, salad bar, juice and traditional dessert",
              "Hotel Pickup — Transfer included from Bocagrande, Laguito, Castillo Grande and Marbella (5:30 a.m.)",
              "Rosario & San Bernardo — Panoramic tour across two Caribbean archipelagos (1h30–2h)"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha rápida — ida y vuelta",
              "Cóctel de bienvenida",
              "Almuerzo a la carta",
              "Cama de playa o asoleadora",
              "Acceso a playa privada",
              "Snorkel incluido",
              "Kayaks y Paddleboards",
              "Duchas de agua dulce"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Welcome cocktail",
              "À la carte lunch",
              "Beach bed or lounger",
              "Private beach access",
              "Snorkeling included",
              "Kayaks and paddleboards",
              "Freshwater showers"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $40,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 7:30 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 7:30 a.m."
          },
          "images": [
            "images/catalogo/isla-palma-1.webp",
            "images/catalogo/isla-palma-2.webp",
            "images/catalogo/isla-palma-3.webp",
            "images/catalogo/isla-palma-4.webp"
          ]
        },
        {
          "id": "plan-family",
          "name": "Plan Family",
          "price_cop": 250000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Todo Incluido · Familiar",
            "en": "All Inclusive · Family"
          },
          "highlights": {
            "es": [
              "Diseñado para Familias — Actividades y comodidades pensadas para todas las edades",
              "Snorkel Familiar — Con registro fotográfico incluido",
              "Almuerzo Incluido — 4 opciones para toda la familia",
              "Visita al Oceanario — Entrada incluida — delfines y tiburones",
              "Mejor Precio Familiar — La experiencia completa al precio más accesible",
              "Manglares de Barú — Alimenta mapaches con registro fotográfico incluido"
            ],
            "en": [
              "Designed for Families — Activities and amenities designed for all ages",
              "Family Snorkeling — Photo record included",
              "Lunch Included — 4 options for the whole family",
              "Aquarium Visit — Entry included — dolphins and sharks",
              "Best Family Price — The full experience at the most affordable price",
              "Barú Mangroves — Feed raccoons with photo record included"
            ]
          },
          "includes": {
            "es": [
              "Salida en lancha rápida — ida y vuelta",
              "Panorámico al Fuerte de Bocachica",
              "Panorámico a las 27 Islas del Rosario",
              "Visita al Oceanario — entrada incluida",
              "Snorkel — incluye registro fotográfico",
              "Actividad en los Manglares de Barú para alimentar mapaches — registro fotográfico incluido",
              "Visita a Isla Barú, Sector Señor Privado — tiempo de playa",
              "Uso de instalaciones — sillas y sombrillas",
              "Servicio de baños",
              "Almuerzo — 4 opciones (pescado, pechuga de pollo, chuleta de cerdo, plato vegetariano)"
            ],
            "en": [
              "Fast boat transport — round trip",
              "Panoramic view of Fuerte de Bocachica",
              "Panoramic view of the 27 Rosario Islands",
              "Aquarium visit — entry included",
              "Snorkeling — photo record included",
              "Barú Mangroves activity feeding raccoons — photo record included",
              "Visit to Isla Barú, Private Owner Sector — beach time",
              "Use of facilities — chairs and umbrellas",
              "Restroom service",
              "Lunch — 4 options (fish, chicken breast, pork chop, vegetarian plate)"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $41.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $41,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #1 · 8:00 a.m. — Regreso: 3:00 p.m.",
            "en": "La Bodeguita Pier — Gate #1 · 8:00 a.m. — Return: 3:00 p.m."
          },
          "images": [
            "images/catalogo/plan-family-1.webp",
            "images/catalogo/plan-family-2.webp",
            "images/catalogo/plan-family-3.webp"
          ]
        },
        {
          "id": "eteka",
          "name": "Eteka",
          "price_cop": 290000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Club de Playa",
            "en": "Beach Club"
          },
          "highlights": {
            "es": [
              "Playa Privada — Arena blanca y aguas cristalinas exclusivas",
              "Snorkel Incluido — Arrecifes de coral en las Islas del Rosario",
              "Cóctel de Bienvenida — Recepción tropical desde el primer momento",
              "Kayaks y Paddle Board — Actividades acuáticas incluidas",
              "Lancha Rápida — Traslado cómodo desde Muelle La Bodeguita",
              "Islas del Rosario — Paraíso natural a 45 minutos de Cartagena"
            ],
            "en": [
              "Private Beach — Exclusive white sand and crystal-clear waters",
              "Snorkeling Included — Coral reefs in the Rosario Islands",
              "Welcome Cocktail — A tropical welcome from the very first moment",
              "Kayaks and Paddleboard — Water activities included",
              "Speedboat — Comfortable transfer from La Bodeguita Pier",
              "Rosario Islands — A natural paradise 45 minutes from Cartagena"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha rápida — ida y vuelta",
              "Cóctel de bienvenida",
              "Almuerzo a la carta",
              "Cama de playa o asoleadora",
              "Acceso a playa privada",
              "Snorkel incluido",
              "Kayaks y Paddleboards",
              "Duchas de agua dulce"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Welcome cocktail",
              "À la carte lunch",
              "Beach bed or lounger",
              "Private beach access",
              "Snorkeling included",
              "Kayaks and paddleboards",
              "Freshwater showers"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $40,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 7:30 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 7:30 a.m."
          },
          "images": [
            "images/catalogo/eteka-1.webp",
            "images/catalogo/eteka-2.webp",
            "images/catalogo/eteka-3.webp",
            "images/catalogo/eteka-4.webp"
          ]
        },
        {
          "id": "eteka-vip",
          "name": "Eteka VIP",
          "price_cop": 380000,
          "price_unit": "COP / persona",
          "description": {
            "es": null,
            "en": null
          },
          "highlights": {
            "es": [
              "Zona VIP Exclusiva — Área privada con servicio personalizado todo el día",
              "Copa de Champaña — Bienvenida premium desde el primer momento",
              "Carta Ampliada — Más opciones de almuerzo que el plan estándar",
              "Cama VIP + Toalla — Confort premium en zona exclusiva frente al mar",
              "Snorkel + Actividades — Kayaks y paddle board incluidos sin costo adicional",
              "Islas del Rosario — Experiencia de lujo en el paraíso caribeño"
            ],
            "en": [
              "Exclusive VIP Zone — Private area with personalized service all day",
              "Glass of Champagne — A premium welcome from the very first moment",
              "Expanded Menu — More lunch options than the standard plan",
              "VIP Bed + Towel — Premium comfort in an exclusive area facing the sea",
              "Snorkeling + Activities — Kayaks and paddleboard included at no extra cost",
              "Rosario Islands — A luxury experience in Caribbean paradise"
            ]
          },
          "includes": {
            "es": [
              "Transporte en lancha rápida — ida y vuelta",
              "Copa de champaña de bienvenida",
              "Almuerzo a la carta — carta ampliada",
              "Cama de playa VIP en zona exclusiva",
              "Acceso a playa privada + zona VIP",
              "Snorkel incluido",
              "Kayaks y Paddleboards",
              "Servicio diferenciado en zona VIP",
              "Duchas de agua dulce · Toalla incluida"
            ],
            "en": [
              "Speedboat transport — round trip",
              "Welcome glass of champagne",
              "À la carte lunch — expanded menu",
              "VIP beach bed in an exclusive area",
              "Private beach access + VIP zone",
              "Snorkeling included",
              "Kayaks and paddleboards",
              "Dedicated service in the VIP zone",
              "Freshwater showers · Towel included"
            ]
          },
          "not_includes": {
            "es": [
              "tasa portuaria $40.000 COP (efectivo)"
            ],
            "en": [
              "pier tax $40,000 COP (cash)"
            ]
          },
          "embarkation": {
            "es": "Muelle La Bodeguita — Puerta #3 · 7:30 a.m.",
            "en": "La Bodeguita Pier — Gate #3 · 7:30 a.m."
          },
          "images": [
            "images/catalogo/eteka-1.webp",
            "images/catalogo/eteka-2.webp",
            "images/catalogo/eteka-4.webp"
          ]
        }
      ]
    },
    {
      "id": "medellin",
      "name": "Medellín",
      "catalog_page": "website/medellin.html",
      "images_dir": "images/catalogo-medellin",
      "products": [
        {
          "id": "comuna13",
          "name": "Comuna 13 + City Tour",
          "price_cop": 150000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Tour Insignia · Medellín",
            "en": "Flagship Tour · Medellín"
          },
          "highlights": {
            "es": [
              "El Tour Más Vendido — Lo más completo de Medellín en un solo recorrido",
              "Arte Urbano en la Comuna 13 — Graffitis, escaleras eléctricas y shows de baile",
              "Almuerzo Típico Incluido — Sabores paisas durante el recorrido",
              "Metro y Metrocable — Vistas únicas de la ciudad desde las alturas",
              "Guía Local Todo el Día — Historia y contexto real de la transformación de la comuna",
              "9 Horas de Recorrido — El tour más completo para conocer Medellín"
            ],
            "en": [
              "The Best-Selling Tour — The most complete way to see Medellín in a single tour",
              "Urban Art in Comuna 13 — Graffiti, electric escalators and dance shows",
              "Traditional Lunch Included — Paisa flavors throughout the tour",
              "Metro and Metrocable — Unique views of the city from above",
              "Local Guide All Day — Real history and context of the neighborhood's transformation",
              "9 Hours of Touring — The most complete tour to get to know Medellín"
            ]
          },
          "includes": {
            "es": [
              "Transporte en chiva (sin recogida)",
              "Almuerzo típico",
              "Guía local en la Comuna 13",
              "Guía acompañante durante todo el recorrido",
              "Tarjeta de asistencia médica",
              "Tour bilingüe — solicitar con anticipación",
              "Escaleras Eléctricas de la Comuna 13",
              "Graffitis, shows de trova y Parques del Río",
              "Pueblito Paisa · Plaza Botero",
              "Paseo en Metro y Metrocable",
              "Parque de los Pies Descalzos"
            ],
            "en": [
              "Transportation by chiva (no pickup)",
              "Traditional lunch",
              "Local guide in Comuna 13",
              "Escort guide throughout the tour",
              "Medical assistance card",
              "Bilingual tour — request in advance",
              "Comuna 13 Electric Escalators",
              "Graffiti, trova music shows and Parques del Río",
              "Pueblito Paisa · Botero Plaza",
              "Metro and Metrocable ride",
              "Parque de los Pies Descalzos"
            ]
          },
          "not_includes": {
            "es": null,
            "en": null
          },
          "images": [
            "images/catalogo-medellin/comuna13-1.jpg",
            "images/catalogo-medellin/comuna13-2.jpg",
            "images/catalogo-medellin/comuna13-3.jpg",
            "images/catalogo-medellin/comuna13-4.jpg"
          ]
        },
        {
          "id": "guatape",
          "name": "Guatapé & El Peñol",
          "price_cop": 150000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Excursión de un Día · Guatapé",
            "en": "Day Trip · Guatapé"
          },
          "highlights": {
            "es": [
              "Alto del Chocho — Alimenta llamas y peces, disfruta el show de caballos",
              "Pueblo de los Zócalos — Uno de los pueblos más coloridos de Colombia",
              "Crucero por la Represa — Navega las aguas turquesa del embalse",
              "Desayuno y Almuerzo — Incluidos durante todo el recorrido",
              "Piedra del Peñol — La vista panorámica más icónica de Antioquia"
            ],
            "en": [
              "Alto del Chocho — Feed llamas and fish, enjoy the horse show",
              "The Town of the Zócalos — One of the most colorful towns in Colombia",
              "Reservoir Cruise — Sail the turquoise waters of the reservoir",
              "Breakfast and Lunch — Included throughout the tour",
              "La Piedra del Peñol — Antioquia's most iconic panoramic view"
            ]
          },
          "includes": {
            "es": [
              "Transporte ida y vuelta",
              "Punto de encuentro cercano",
              "Desayuno y almuerzo",
              "Tour en barco por la represa",
              "Guía y asistencia médica",
              "Alto del Chocho — alimenta llamas, peces y show de caballos",
              "Pueblo y réplica del Peñol",
              "Calle de los Recuerdos, Plaza de los Zócalos y Calle de las Sombrillas",
              "Malecón, Parque e Iglesia de Guatapé"
            ],
            "en": [
              "Round-trip transportation",
              "Nearby meeting point",
              "Breakfast and lunch",
              "Boat tour on the reservoir",
              "Guide and medical assistance",
              "Alto del Chocho — feed llamas, fish and enjoy the horse show",
              "Town and replica of El Peñol",
              "Calle de los Recuerdos, Plaza de los Zócalos and Calle de las Sombrillas",
              "Waterfront, park and church of Guatapé"
            ]
          },
          "not_includes": {
            "es": [
              "entrada a la Piedra del Peñol (1h30 de recorrido en la zona)"
            ],
            "en": [
              "entrance to La Piedra del Peñol (1h30 visit to the site)"
            ]
          },
          "images": [
            "images/catalogo-medellin/guatape-1.jpg",
            "images/catalogo-medellin/guatape-2.jpg",
            "images/catalogo-medellin/guatape-3.jpg",
            "images/catalogo-medellin/guatape-4.jpg"
          ]
        },
        {
          "id": "cafe",
          "name": "Tour del Café",
          "price_cop": 250000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Experiencia Cafetera · Región Cafetera",
            "en": "Coffee Experience · Coffee Region"
          },
          "highlights": {
            "es": [
              "Del Grano a la Taza — Todo el proceso del café, desde la siembra hasta la cata",
              "Vive como un Cafetero — Ropa típica incluida para tus fotos",
              "Cata Profesional — Aprende a distinguir aromas y notas como un experto",
              "Fiambre Típico — Almuerzo tradicional incluido en medio de las montañas",
              "Paisaje Cafetero — Entre montañas, aromas y tradición colombiana"
            ],
            "en": [
              "From Bean to Cup — The whole coffee process, from planting to tasting",
              "Live Like a Coffee Grower — Traditional outfit included for your photos",
              "Professional Tasting — Learn to tell aromas and notes apart like an expert",
              "Traditional Fiambre — Traditional lunch included amid the mountains",
              "Coffee Landscape — Among mountains, aromas and Colombian tradition"
            ]
          },
          "includes": {
            "es": [
              "Transporte ida y vuelta",
              "Guía especializado",
              "Almuerzo típico (fiambre)",
              "Postre, refrigerio e hidratación",
              "Cata profesional de café",
              "Ropa típica prestada para las fotos",
              "Souvenir de recuerdo",
              "Asistencia médica",
              "Recorrido completo: siembra, cosecha y proceso hasta la taza"
            ],
            "en": [
              "Round-trip transportation",
              "Specialized guide",
              "Traditional lunch (fiambre)",
              "Dessert, snack and hydration",
              "Professional coffee tasting",
              "Traditional outfit provided for photos",
              "Souvenir keepsake",
              "Medical assistance",
              "Full tour: planting, harvesting and the process to the cup"
            ]
          },
          "not_includes": {
            "es": null,
            "en": null
          },
          "images": [
            "images/catalogo-medellin/cafe-1.jpg",
            "images/catalogo-medellin/cafe-2.jpg",
            "images/catalogo-medellin/cafe-3.jpg",
            "images/catalogo-medellin/cafe-4.jpg"
          ]
        },
        {
          "id": "miradores",
          "name": "Miradores San Félix & El Cielo",
          "price_cop": 160000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Tour Panorámico · Atardecer",
            "en": "Scenic Tour · Sunset"
          },
          "highlights": {
            "es": [
              "Mirador San Félix — Vista privilegiada del Valle de Aburrá al atardecer",
              "Mirador El Cielo — Medellín iluminada, ideal para fotos nocturnas",
              "Bebida Incluida — Refrescante bebida para acompañar la experiencia",
              "Paradas Fotográficas — Los mejores puntos panorámicos de la ciudad",
              "4 Horas de Tour — Salida al atardecer, ideal para parejas y grupos"
            ],
            "en": [
              "San Félix Viewpoint — A privileged view of the Aburrá Valley at sunset",
              "El Cielo Viewpoint — Medellín lit up at night, perfect for photos",
              "Drink Included — A refreshing drink to enjoy the experience",
              "Photo Stops — The city's best panoramic spots",
              "4 Hours of Touring — Sunset departure, ideal for couples and groups"
            ]
          },
          "includes": {
            "es": [
              "Transporte ida y vuelta",
              "Guía durante todo el recorrido",
              "Una bebida refrescante incluida",
              "Ingreso de bebidas y alimentos permitidos",
              "Paradas fotográficas en cada mirador",
              "Vistas panorámicas de Medellín y sus montañas"
            ],
            "en": [
              "Round-trip transportation",
              "Guide throughout the tour",
              "One refreshing drink included",
              "Outside drinks and food allowed",
              "Photo stops at every viewpoint",
              "Panoramic views of Medellín and its mountains"
            ]
          },
          "not_includes": {
            "es": null,
            "en": null
          },
          "images": [
            "images/catalogo-medellin/miradores-1.jpg",
            "images/catalogo-medellin/miradores-2.jpg",
            "images/catalogo-medellin/miradores-3.jpg",
            "images/catalogo-medellin/miradores-4.jpg"
          ]
        },
        {
          "id": "diurno",
          "name": "City Tour Diurno",
          "price_cop": 110000,
          "price_unit": "COP / persona",
          "description": {
            "es": "City Tour · Comuna 13",
            "en": "City Tour · Comuna 13"
          },
          "highlights": {
            "es": [
              "Arte Urbano — Graffitis coloridos que cuentan la historia de la comuna",
              "Show de Baile — Energía y ritmo paisa en vivo",
              "Museo del Café — Una probadita de la cultura cafetera colombiana",
              "Metro y Metrocable — Transporte icónico con vistas de la ciudad",
              "Ideal Relación Precio-Experiencia — Lo esencial de la Comuna 13 en media tarde"
            ],
            "en": [
              "Urban Art — Colorful graffiti that tells the neighborhood's story",
              "Dance Show — Live paisa energy and rhythm",
              "Coffee Museum — A taste of Colombian coffee culture",
              "Metro and Metrocable — Iconic transportation with views of the city",
              "Ideal Value for Experience — The essentials of Comuna 13 in an afternoon"
            ]
          },
          "includes": {
            "es": [
              "Transporte ida y vuelta",
              "Guía permanente durante todo el recorrido",
              "Recorrido por la Comuna 13: graffitis, escaleras eléctricas y miradores",
              "Show de baile",
              "Museo del Café",
              "Paseo en metro y metrocable"
            ],
            "en": [
              "Round-trip transportation",
              "Guide throughout the entire tour",
              "Tour of Comuna 13: graffiti, electric escalators and viewpoints",
              "Dance show",
              "Coffee Museum",
              "Metro and Metrocable ride"
            ]
          },
          "not_includes": {
            "es": null,
            "en": null
          },
          "images": [
            "images/catalogo-medellin/diurno-1.jpg",
            "images/catalogo-medellin/diurno-2.jpg",
            "images/catalogo-medellin/diurno-3.jpg",
            "images/catalogo-medellin/diurno-4.jpg"
          ]
        },
        {
          "id": "nocturno",
          "name": "City Tour Nocturno",
          "price_cop": 100000,
          "price_unit": "COP / persona",
          "price_options": [
            {
              "price_cop": 100000,
              "label_es": "una bebida",
              "label_en": "one drink"
            },
            {
              "price_cop": 120000,
              "label_es": "barra libre",
              "label_en": "open bar"
            }
          ],
          "description": {
            "es": "Chiva Rumbera · Vida Nocturna",
            "en": "Chiva Rumbera · Nightlife"
          },
          "highlights": {
            "es": [
              "Rumba a Bordo — Música y alegría en la tradicional chiva",
              "Los Mejores Paisajes Nocturnos — Medellín iluminada desde el mirador",
              "Opción Barra Libre — Sube tu experiencia con la opción todo incluido",
              "Ruta por El Poblado — Parque Lleras, Provenza y la Milla de Oro",
              "Plan Ideal para Grupos — La mejor forma de vivir la noche paisa",
              "$100.000 · una bebida",
              "$120.000 · barra libre"
            ],
            "en": [
              "Party on Board — Music and joy aboard the traditional chiva",
              "The Best Night Views — Medellín lit up, seen from the viewpoint",
              "Open Bar Option — Upgrade your experience with the all-inclusive option",
              "Route Through El Poblado — Parque Lleras, Provenza and the Milla de Oro",
              "Ideal Plan for Groups — The best way to experience paisa nightlife",
              "$100,000 · one drink",
              "$120,000 · open bar"
            ]
          },
          "includes": {
            "es": [
              "Transporte a bordo de chiva rumbera",
              "Guía durante todo el recorrido",
              "Ingreso de bebidas y alimentos permitidos",
              "Paradas en los mejores paisajes nocturnos",
              "Recorrido: El Poblado, San Juan, Parque del Río, Provenza",
              "Parque 33, Puente de la 4 Sur, Milla de Oro y mirador"
            ],
            "en": [
              "Transportation aboard the party chiva",
              "Guide throughout the tour",
              "Outside drinks and food allowed",
              "Stops at the best nighttime views",
              "Route: El Poblado, San Juan, Parque del Río, Provenza",
              "Parque 33, Puente de la 4 Sur, Milla de Oro and viewpoint"
            ]
          },
          "not_includes": {
            "es": null,
            "en": null
          },
          "images": [
            "images/catalogo-medellin/nocturno-1.jpg",
            "images/catalogo-medellin/nocturno-2.jpg",
            "images/catalogo-medellin/nocturno-3.jpg",
            "images/catalogo-medellin/nocturno-4.jpg"
          ]
        },
        {
          "id": "napoles",
          "name": "Hacienda Nápoles",
          "price_cop": 390000,
          "price_unit": "COP / persona",
          "description": {
            "es": "Parque Temático · Safari",
            "en": "Theme Park · Safari"
          },
          "highlights": {
            "es": [
              "Safari de Animales — Un recorrido único entre hábitats y especies exóticas",
              "Zonas Acuáticas — Piscinas y atracciones para refrescarte todo el día",
              "Aldea Plaza Santorini — Una zona temática única en medio del parque",
              "Cataratas y Río Salvaje — Aventura y adrenalina en las atracciones acuáticas",
              "Pasaporte Aventura y Safari — Acceso completo a las principales atracciones",
              "Plan de Día Completo — 13 horas de aventura ideal para familias y grupos"
            ],
            "en": [
              "Animal Safari — A unique journey through habitats and exotic species",
              "Water Areas — Pools and attractions to cool off all day",
              "Aldea Plaza Santorini — A unique themed area in the middle of the park",
              "Waterfalls and Río Salvaje — Adventure and adrenaline on the water attractions",
              "Adventure and Safari Pass — Full access to the main attractions",
              "Full-Day Plan — 13 hours of adventure, ideal for families and groups"
            ]
          },
          "includes": {
            "es": [
              "Transporte en bus ida y vuelta",
              "Desayuno",
              "Ingreso a Hacienda Nápoles — Pasaporte de Aventura y Safari",
              "Atracciones terrestres",
              "Zonas acuáticas y piscinas",
              "Visita a Aldea Plaza Santorini",
              "Safari con hábitats de animales",
              "Cataratas y Río Salvaje",
              "Guía acompañante",
              "Tarjeta de asistencia médica"
            ],
            "en": [
              "Round-trip bus transportation",
              "Breakfast",
              "Entrance to Hacienda Nápoles — Adventure and Safari Pass",
              "Land attractions",
              "Water areas and pools",
              "Visit to Aldea Plaza Santorini",
              "Safari with animal habitats",
              "Waterfalls and Río Salvaje",
              "Escort guide",
              "Medical assistance card"
            ]
          },
          "not_includes": {
            "es": null,
            "en": null
          },
          "images": [
            "images/catalogo-medellin/napoles-1.jpg",
            "images/catalogo-medellin/napoles-2.jpg",
            "images/catalogo-medellin/napoles-3.jpg",
            "images/catalogo-medellin/napoles-4.jpg"
          ]
        }
      ]
    }
  ]
};
