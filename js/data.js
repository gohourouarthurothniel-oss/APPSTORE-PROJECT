/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/data.js
   RÔLE    : Faux catalogue au format JSON (à remplacer plus tard
             par un fetch() vers l'API PHP de vos coéquipiers).
   NOTE    : Prix en francs CFA (XOF), entiers, sans décimales.
             Les produits hors stock ont stock = 0.
   ============================================================= */

"use strict";

/**
 * Catégories du catalogue (3 à 6 selon le cahier des charges).
 * Chaque catégorie porte une couleur de pastille («Chip») pour les
 * cartes produits, conformément à la maquette FurniMart.
 */
const CATEGORIES = [
  { id: "audio", label: "Audio", chip: "var(--chip-paper)" },
  { id: "informatique", label: "Informatique", chip: "var(--chip-lilac)" },
  { id: "gaming", label: "Gaming", chip: "var(--chip-mint)" },
  { id: "accessoires", label: "Accessoires", chip: "var(--chip-paper)" },
];

/**
 * Catalogue de démonstration (30 produits).
 * Structure alignée sur l'entité PRODUIT du cahier des charges :
 *   ID_PRODUIT, NOM_PRODUIT, CATEGORIE, DESCRIPTION, IMAGE, STOCK, PRIX_UNITAIRE
 * → il suffira de renommer/remplacer ces champs par les colonnes PHP/MySQL.
 */
const PRODUITS = [
  {
    id: 1,
    nom: "Casque gamer HyperX Cloud II",
    categorie: "gaming",
    description:
      "Casque circum-aural avec audio 7.1 virtuel, coussinets mémoire de forme et micro antibruit détachable. Confort optimal pour les longues sessions.",
    image: "assets/img/produits/casque-gamer.jpg",
    stock: 12,
    prix: 32500,
  },
  {
    id: 2,
    nom: "Clavier mécanique RGB RK61",
    categorie: "gaming",
    description:
      "Clavier compact 60 %, switches bleus cliquants, rétroéclairage RGB personnalisable et repose-poignets inclus.",
    image: "assets/img/produits/clavier.jpg",
    stock: 8,
    prix: 24500,
  },
  {
    id: 3,
    nom: "Souris gamer Logitech G502",
    categorie: "gaming",
    description:
      "Souris filaire 25 600 dpi, 11 boutons programmables, poids ajustables etRGB synchronisable.",
    image: "assets/img/produits/souris.jpg",
    stock: 15,
    prix: 18000,
  },
  {
    id: 4,
    nom: "Casque Bluetooth JBL Tune 510",
    categorie: "audio",
    description:
      "Casque sans fil avec JBL Pure Bass, autonomie 40 h, charge rapide et micro intégré pour les appels.",
    image: "assets/img/produits/casque-bluetooth.jpg",
    stock: 20,
    prix: 14500,
  },
  {
    id: 5,
    nom: "Écouteurs sans fil AirBuds Pro",
    categorie: "audio",
    description:
      "Écouteurs true wireless avec réduction de bruit active, étui de charge et commandes tactiles.",
    image: "assets/img/produits/earbuds.jpg",
    stock: 25,
    prix: 19500,
  },
  {
    id: 6,
    nom: "Enceinte Bluetooth Nomad Speaker",
    categorie: "audio",
    description:
      "Enceinte portable étanche IPX7, autonomie 12 h et basses profondes pour vos soirées.",
    image: "assets/img/produits/enceinte.jpg",
    stock: 10,
    prix: 22000,
  },
  {
    id: 7,
    nom: "Ordinateur portable ProBook 14″",
    categorie: "informatique",
    description:
      "Portable 14 pouces Full HD, Core i5 12e génération, 8 Go de RAM, SSD 512 Go, clavier rétroéclairé.",
    image: "assets/img/produits/laptop.jpg",
    stock: 4,
    prix: 385000,
  },
  {
    id: 8,
    nom: 'Écran 24″ IPS Full HD',
    categorie: "informatique",
    description:
      "Moniteur 24 pouces dalle IPS, 75 Hz, bordure fine, pied inclinable et entrées HDMI + VGA.",
    image: "assets/img/produits/ecran.jpg",
    stock: 6,
    prix: 92000,
  },
  {
    id: 9,
    nom: "Disque SSD externe 1 To",
    categorie: "informatique",
    description:
      "SSD portable USB-C 1050 Mo/s, coque antichoc, compatible PC, Mac, Android et consoles.",
    image: "assets/img/produits/ssd.jpg",
    stock: 14,
    prix: 68000,
  },
  {
    id: 10,
    nom: "Clé USB 128 Go Duo",
    categorie: "informatique",
    description:
      "Double connectique USB-A et USB-C, transfert rapide, boîtier métal coulissant.",
    image: "assets/img/produits/cle-usb.jpg",
    stock: 30,
    prix: 8500,
  },
  {
    id: 11,
    nom: "Webcam Full HD StreamCam",
    categorie: "informatique",
    description:
      "Webcam 1080p 60 i/s avec autofocus, micro stéréo et trépied inclus.",
    image: "assets/img/produits/webcam.jpg",
    stock: 9,
    prix: 35000,
  },
  {
    id: 12,
    nom: "Imprimante jet d'encre Maison",
    categorie: "informatique",
    description:
      "Imprimante 3-en-1 (impression, scan, copie), Wi-Fi, impression recto-verso automatique.",
    image: "assets/img/produits/imprimante.jpg",
    stock: 0,
    prix: 65000,
  },
  {
    id: 13,
    nom: "Manette sans fil ProPad",
    categorie: "gaming",
    description:
      "Manette ergonomique sans fil, gâchettes analogiques, vibration et batterie 20 h.",
    image: "assets/img/produits/manette.jpg",
    stock: 11,
    prix: 27500,
  },
  {
    id: 14,
    nom: "Tapis de souris XXL RGB",
    categorie: "gaming",
    description:
      "Tapis 900 × 400 mm, base antidérapante, bords cousus et LED RGB périphérique.",
    image: "assets/img/produits/tapis.jpg",
    stock: 18,
    prix: 9000,
  },
  {
    id: 15,
    nom: "Chaise gamer ErgoChair",
    categorie: "gaming",
    description:
      "Chaise de gaming ergonomique, appui-tête et support lombaire ajustables, repose-pieds rétractable.",
    image: "assets/img/produits/chaise.jpg",
    stock: 3,
    prix: 145000,
  },
  {
    id: 16,
    nom: "Casque filaire Studio Bass",
    categorie: "audio",
    description:
      "Casque filaire 3,5 mm avec transducteurs 50 mm, arceau renforcé et basses puissantes.",
    image: "assets/img/produits/casque-filaire.jpg",
    stock: 16,
    prix: 11000,
  },
  {
    id: 17,
    nom: "Micro podcast USB StudioMic",
    categorie: "audio",
    description:
      "Micro à condensateur USB avec bras articulé, filtre anti-pop et monitoring casque.",
    image: "assets/img/produits/micro.jpg",
    stock: 7,
    prix: 42000,
  },
  {
    id: 18,
    nom: "Barre de son CinémaBar",
    categorie: "audio",
    description:
      "Barre de son 2.1 avec caisson sans fil, Bluetooth, HDMI ARC et mode nuit.",
    image: "assets/img/produits/soundbar.jpg",
    stock: 5,
    prix: 89000,
  },
  {
    id: 19,
    nom: "Powerbank 20 000 mAh VoltMax",
    categorie: "accessoires",
    description:
      "Batterie externe 22,5 W, double sortie USB + USB-C, écran LED et charge rapide.",
    image: "assets/img/produits/powerbank.jpg",
    stock: 22,
    prix: 15500,
  },
  {
    id: 20,
    nom: "Chargeur secteur GaN 65 W",
    categorie: "accessoires",
    description:
      "Chargeur compact GaN 2 ports (USB-C PD 65 W + USB-A), idéal PC portable et smartphone.",
    image: "assets/img/produits/chargeur.jpg",
    stock: 26,
    prix: 12500,
  },
  {
    id: 21,
    nom: "Support laptop alu DeskStand",
    categorie: "accessoires",
    description:
      "Support d'ordinateur portable en aluminium, hauteur réglable, compatible 11–17 pouces.",
    image: "assets/img/produits/support.jpg",
    stock: 13,
    prix: 17000,
  },
  {
    id: 22,
    nom: "Hub USB-C 8-en-1 DexStation",
    categorie: "accessoires",
    description:
      "Hub USB-C : HDMI 4K, 3 USB 3.0, lecteur SD/microSD, Ethernet, PD 100 W.",
    image: "assets/img/produits/hub.jpg",
    stock: 10,
    prix: 30500,
  },
  {
    id: 23,
    nom: "Montre connectée Pulse Fit",
    categorie: "accessoires",
    description:
      "Montre sport avec cardio, SpO2, GPS, étanche 5 ATM et batterie 10 jours.",
    image: "assets/img/produits/montre.jpg",
    stock: 9,
    prix: 38000,
  },
  {
    id: 24,
    nom: "Routeur Wi-Fi 6 MeshNet",
    categorie: "informatique",
    description:
      "Routeur Wi-Fi 6 bi-bande, couverture 120 m², 4 antennes, portail invités et contrôle parental.",
    image: "assets/img/produits/routeur.jpg",
    stock: 8,
    prix: 49500,
  },
  {
    id: 25,
    nom: "Switch Ethernet 8 ports Gigabit",
    categorie: "informatique",
    description:
      "Switch non administrable 8 × 1000 Mbps, boîtier métal, plug & play.",
    image: "assets/img/produits/switch.jpg",
    stock: 12,
    prix: 17500,
  },
  {
    id: 26,
    nom: "Carte graphique GTX Vue 8 Go",
    categorie: "informatique",
    description:
      "Carte graphique 8 Go GDDR6, double ventilateur, idéale gaming 1080p et création.",
    image: "assets/img/produits/carte-graphique.jpg",
    stock: 2,
    prix: 265000,
  },
  {
    id: 27,
    nom: "Casque VR Immersa One",
    categorie: "gaming",
    description:
      "Casque de réalité virtuelle autonome, 4K par œil, 120 Hz et tracking inside-out.",
    image: "assets/img/produits/casque-vr.jpg",
    stock: 0,
    prix: 320000,
  },
  {
    id: 28,
    nom: "Trackpad sans fil GlidePad",
    categorie: "accessoires",
    description:
      "Trackpad multitouch en verre, prise en charge des gestes, recharge USB-C.",
    image: "assets/img/produits/trackpad.jpg",
    stock: 6,
    prix: 28000,
  },
  {
    id: 29,
    nom: "Lampe bureau éclairage ArcLight",
    categorie: "accessoires",
    description:
      "Lampe LED d'appoint, température de couleur réglable, bras articulé et port USB.",
    image: "assets/img/produits/lampe.jpg",
    stock: 14,
    prix: 13500,
  },
  {
    id: 30,
    nom: "Sacoche ordinateur 15,6″ CityBag",
    categorie: "accessoires",
    description:
      "Sacoche imperméable avec compartiment rembourré, poche tablette et sangle épaule.",
    image: "assets/img/produits/sacoche.jpg",
    stock: 17,
    prix: 11500,
  },
];

/* Gel du tableau pour éviter les modifications accidentelles */
Object.freeze(CATEGORIES);
PRODUITS.forEach((p) => Object.freeze(p));
Object.freeze(PRODUITS);

/**
 * Icônes produits (SVG monochromes, grille 24×24, trait 1.7).
 * Une icône « line icon » par produit, affichée dans la pastille
 * colorée des cartes tant que le Back-end ne fournit pas de photo.
 * Clé = produit.id. Valeur = contenu <svg> (paths).
 *
 * NOTE BACK-END : le champ `image` de chaque produit (colonne IMAGE,
 * ex. "assets/img/casque-gamer.jpg") est prioritaire sur l'icône —
 * dès qu'un chemin valide est présent, la photo s'affiche dans un
 * emplacement CSS dédié (voir style.css, classes __thumb / pdp__media)
 * et l'icône devient inutile. Aucun changement de code nécessaire.
 */
const ICONES = {
  /* 1 & 4 & 16 — casques */
  1: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  4: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  16: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  /* 2 — clavier mécanique */
  2: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 9.75h.01M10 9.75h.01M13.5 9.75h.01M17 9.75h.01"/><path d="M8 14h8"/>',
  /* 3 — souris gamer */
  3: '<rect x="7" y="2.5" width="10" height="19" rx="5"/><path d="M12 6.5v3.5"/>',
  /* 5 — écouteurs sans fil */
  5: '<path d="M6.5 3.5v9.5"/><circle cx="6.5" cy="16" r="2.5"/><path d="M17.5 3.5v9.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  /* 6 — enceinte nomade */
  6: '<rect x="5" y="2.5" width="14" height="19" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M12 6.25h.01"/>',
  /* 7 — ordinateur portable */
  7: '<rect x="4.5" y="4" width="15" height="10.5" rx="1.5"/><path d="M2.5 18.5h19"/>',
  /* 8 — écran */
  8: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M9 21h6"/><path d="M12 17v4"/>',
  /* 9 — disque SSD externe */
  9: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 12.5h18"/><path d="M7 16.5h.01M10.5 16.5h.01"/>',
  /* 10 — clé USB */
  10: '<rect x="9" y="2.5" width="6" height="4.5" rx="1"/><rect x="5.5" y="6.5" width="13" height="15" rx="2.5"/>',
  /* 11 — webcam */
  11: '<circle cx="12" cy="9.5" r="5.5"/><circle cx="12" cy="9.5" r="1.8"/><path d="M12 15v4"/><path d="M7.5 21h9"/>',
  /* 12 — imprimante */
  12: '<path d="M7 8.5V2.5h10v6"/><path d="M7 16.5H4.5a2.5 2.5 0 0 1-2.5-2.5v-3a2.5 2.5 0 0 1 2.5-2.5h15a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5H17"/><rect x="7" y="13" width="10" height="8"/>',
  /* 13 — manette */
  13: '<path d="M7 8h10a5 5 0 0 1 4.9 4.1l.7 4a2.6 2.6 0 0 1-4.8 1.9L16 16H8l-1.8 2a2.6 2.6 0 0 1-4.8-1.9l.7-4A5 5 0 0 1 7 8z"/><path d="M7.5 12.5h3"/><path d="M9 11v3"/><path d="M15.5 12.5h.01"/><path d="M17.5 10.5h.01"/>',
  /* 14 — tapis de souris */
  14: '<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><path d="M6 9.75h4"/><path d="M6 14.25h2.5"/><circle cx="16.5" cy="12" r="2"/>',
  /* 15 — chaise gamer */
  15: '<path d="M6 9V6.5A2.5 2.5 0 0 1 8.5 4h7A2.5 2.5 0 0 1 18 6.5V9"/><path d="M19 9a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2"/><path d="M6.5 17v2.5"/><path d="M17.5 17v2.5"/>',
  /* 17 — micro studio */
  17: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5.5 11.5v.5a6.5 6.5 0 0 0 13 0v-.5"/><path d="M12 18.5V21"/><path d="M9 21h6"/>',
  /* 18 — barre de son */
  18: '<rect x="2.5" y="9" width="19" height="6.5" rx="3.25"/><path d="M6 12.25h.01"/><path d="M8.5 12.25h.01"/><path d="M11 12.25h.01"/><path d="M17 12.25h.01"/><path d="M19 12.25h.01"/>',
  /* 19 — powerbank */
  19: '<rect x="2.5" y="7.5" width="17" height="9" rx="2"/><path d="M21.5 10.5v3"/><path d="M6 10.5v3"/><path d="M9.5 10.5v3"/><path d="M13 10.5v3"/><path d="M16.5 10.5v3"/>',
  /* 20 — chargeur secteur */
  20: '<path d="M9 2.5v5"/><path d="M15 2.5v5"/><path d="M6.5 7.5h11v2.5a5.5 5.5 0 0 1-11 0z"/><path d="M12 15.5V21"/>',
  /* 21 — support laptop */
  21: '<rect x="4" y="15.5" width="16" height="2.5" rx="1.25"/><rect x="7" y="5" width="10" height="8" rx="1.5"/><path d="M12 13v2.5"/>',
  /* 22 — hub USB-C */
  22: '<rect x="2.5" y="8" width="19" height="8.5" rx="2"/><path d="M6 11h.01"/><path d="M9 11h.01"/><path d="M12 11h.01"/><path d="M15 11h.01"/><path d="M18 11h.01"/><path d="M12 16.5v4"/><path d="M9.5 20.5h5"/>',
  /* 23 — montre connectée */
  23: '<circle cx="12" cy="12" r="5.5"/><path d="M12 9.5V12l1.5 1.5"/><path d="M9.5 6.5 10 2.5h4l.5 4M9.5 17.5l.5 4h4l.5-4"/>',
  /* 24 — routeur Wi-Fi */
  24: '<rect x="2.5" y="12.5" width="19" height="7" rx="2"/><path d="M6 16h.01"/><path d="M9 16h.01"/><path d="M12 12.5V7"/><path d="M18 12.5V7"/>',
  /* 25 — switch Ethernet */
  25: '<rect x="2.5" y="8.5" width="19" height="7.5" rx="2"/><path d="M5 12v2.8"/><path d="M8 12v2.8"/><path d="M11 12v2.8"/><path d="M14 12v2.8"/><path d="M17 12v2.8"/>',
  /* 26 — carte graphique */
  26: '<rect x="2.5" y="6" width="19" height="10" rx="2"/><circle cx="8" cy="11" r="2.2"/><circle cx="14.5" cy="11" r="1.4"/><path d="M18.5 9h.75"/><path d="M18.5 12.5h.75"/><path d="M6.5 16v3.5"/>',
  /* 27 — casque VR */
  27: '<path d="M2.5 9.5A3.5 3.5 0 0 1 6 6h12a3.5 3.5 0 0 1 3.5 3.5v3.5a3.5 3.5 0 0 1-3.5 3.5h-2L14.5 15h-5L8 16.5H6a3.5 3.5 0 0 1-3.5-3.5z"/><path d="M8.5 10.5h.01"/><path d="M15.5 10.5h.01"/>',
  /* 28 — trackpad */
  28: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M4 7.5h16"/><path d="M10 5.5h.01"/><path d="M14 5.5h.01"/>',
  /* 29 — lampe de bureau */
  29: '<path d="M9.5 3.5h5l2.5 5h-10z"/><path d="M12 8.5v7"/><path d="M7 21a5 5 0 0 1 10 0"/>',
  /* 30 — sacoche PC */
  30: '<rect x="3" y="7" width="18" height="12.5" rx="2.5"/><path d="M8.5 7V5.5a3.5 3.5 0 0 1 7 0V7"/><path d="M3 12h18"/>',
};

/* Icône générique (produit inconnu / ajouté après coup) */
const ICONE_PREFAUT =
  '<path d="M20.5 7.5 12 3 3.5 7.5v9L12 21l8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5"/><path d="M12 12v9"/>';

Object.freeze(ICONES);
