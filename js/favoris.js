/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/favoris.js
   PAGE    : favoris.html   (Produits mis de côté)
   RÔLE    : affiche la grille des produits enregistrés en favoris
             (localStorage), avec ajout au panier et retrait direct;
             la page se repeint toute seule quand la liste change.
   ============================================================= */

"use strict";

/* ---------- Rendu de la liste ---------- */

function peindreFavoris() {
  const produits = Favoris.lire()
    .map((id) => trouverProduit(id))
    .filter(Boolean);

  $("#vue-favoris").hidden = produits.length === 0;
  $("#favoris-vide").hidden = produits.length > 0;
  $("#compte-favoris").textContent =
    produits.length === 0 ? "" : `${produits.length} produit(s)`;

  $("#grille-favoris").innerHTML = produits
    .map((produit) => carteProduitHTML(produit))
    .join("");

  installerSecoursImages($("#grille-favoris"));
}

/* Le retrait d'un favori (depuis cette page ou une carte ailleurs)
   déclenche « favoris:maj » : la grille se met à jour instantanément. */
document.addEventListener("favoris:maj", peindreFavoris);

/* ---------- Initialisation ---------- */

function initFavoris() {
  initUI();
  peindreFavoris();
}

document.addEventListener("DOMContentLoaded", initFavoris);
