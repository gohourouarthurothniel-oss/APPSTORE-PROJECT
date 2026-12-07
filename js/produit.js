/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/produit.js
   PAGE    : produit.html?id=…   (Fiche produit, exigence F-04)
   RÔLE    : affiche le détail du produit, l'état du stock
             (« Disponible » / « Rupture de stock »), le sélecteur
             de quantité, l'ajout au panier et la mise en favori.
   ============================================================= */

"use strict";

let quantiteChoisie = 1;
let produitCourant = null;

/* ---------- Rendu de la fiche ---------- */

function peindreFiche(produit) {
  produitCourant = produit;
  const rupture = estEnRupture(produit);
  const favori = Favoris.estFavori(produit.id);
  quantiteChoisie = 1;

  $("#fil-categorie").textContent = libelleCategorie(produit.categorie);
  $("#titre-produit").textContent = produit.nom;
  document.title = `${produit.nom} — APPSTORE`;

  const fiche = $("#fiche-produit");
  fiche.innerHTML = `
    <div class="pdp__media" style="--thumb-bg:${couleurCategorie(
      produit.categorie
    )}">
      ${imageProduitHTML(produit, "icone-produit--pdp")}
    </div>

    <div class="pdp__info">
      <span class="product-card__cat">${echapperHTML(
        libelleCategorie(produit.categorie)
      )}</span>
      <h2 class="pdp__title">${echapperHTML(produit.nom)}</h2>

      <p class="pdp__badge ${rupture ? "pdp__badge--out" : ""}">
        ${rupture ? "Rupture de stock" : "Disponible"}
      </p>

      <p class="pdp__price num">${formatFCFA(produit.prix)}</p>
      <p style="color:var(--clr-muted);font-size:.85rem;margin-top:-8px;">
        Prix unitaire · Paiement à la livraison
      </p>

      <p class="pdp__desc">${echapperHTML(produit.description)}</p>

      <dl class="pdp__specs">
        <div><dt>Stock disponible</dt><dd class="num">${
          rupture ? "0 unité" : `${produit.stock} unité(s)`
        }</dd></div>
        <div><dt>Paiement</dt><dd>À la livraison</dd></div>
        <div><dt>Livraison</dt><dd>24 – 48 h</dd></div>
      </dl>

      ${
        rupture
          ? `
      <div style="display:grid;gap:var(--sp-2);">
        <button class="btn btn--primary btn--block" type="button" disabled>
          Produit en rupture de stock
        </button>
        <p style="color:var(--clr-muted);font-size:.85rem;">
          Ce produit sera bientôt réapprovisionné. Découvrez la catégorie
          <a href="catalogue.html?cat=${encodeURIComponent(
            produit.categorie
          )}" style="color:var(--clr-primary);font-weight:600;">${echapperHTML(
              libelleCategorie(produit.categorie)
            )}</a> en attendant.
        </p>
      </div>`
          : `
      <div style="display:flex;flex-wrap:wrap;gap:var(--sp-3);align-items:center;">
        <div class="qty" role="group" aria-label="Choisir la quantité">
          <button class="qty__btn" type="button" data-qte="-1" aria-label="Diminuer la quantité">−</button>
          <output class="qty__val num" id="affichage-qte" aria-live="polite">1</output>
          <button class="qty__btn" type="button" data-qte="1" aria-label="Augmenter la quantité">+</button>
        </div>
        <span class="qty-suffix">sur ${produit.stock} disponible(s)</span>
      </div>
      <button class="btn btn--primary btn--block" type="button" data-ajout-fiche>
        Ajouter au panier · <span class="num" id="prix-ligne">${formatFCFA(
          produit.prix
        )}</span>
      </button>`
      }

      <button class="btn btn--outline btn--block fav-fiche" type="button"
        data-basculer-favori="${produit.id}" aria-pressed="${favori}">
        ${SVG_COEUR}
        <span data-libelle-favori>${
          favori ? "Retirer des favoris" : "Ajouter aux favoris"
        }</span>
      </button>
    </div>`;

  installerSecoursImages(fiche);
  majEtatFavori(produit.id, favori);
  installerStepper();
}

/* ---------- Sélecteur de quantité ---------- */

function installerStepper() {
  const stepper = $(".qty", $("#fiche-produit"));
  if (!stepper) return;

  stepper.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-qte]");
    if (!bouton) return;

    const delta = Number(bouton.dataset.qte);
    quantiteChoisie = Math.min(
      Math.max(1, quantiteChoisie + delta),
      produitCourant.stock
    );

    $("#affichage-qte").textContent = quantiteChoisie;
    $("#prix-ligne").textContent = formatFCFA(
      produitCourant.prix * quantiteChoisie
    );
  });
}

/* ---------- Ajout au panier depuis la fiche ---------- */

function installerAjout() {
  $("#fiche-produit").addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-ajout-fiche]");
    if (!bouton || !produitCourant) return;
    Panier.ajouter(produitCourant.id, quantiteChoisie);
  });
}

/* ---------- Produits similaires ---------- */

function peindreSimilaires(produit) {
  const similaires = listeProduits().filter(
    (p) => p.categorie === produit.categorie && p.id !== produit.id
  ).slice(0, 4);

  if (similaires.length === 0) return;

  const section = $("#similaires");
  const grille = $("#grille-similaires");
  grille.innerHTML = similaires.map((p) => carteProduitHTML(p)).join("");
  installerSecoursImages(grille);
  section.hidden = false;
}

/* ---------- Produit introuvable ---------- */

function peindreErreur() {
  document.title = "Produit introuvable — APPSTORE";
  const titre = $("#titre-produit");
  if (titre) titre.textContent = "Produit introuvable";
  $("#fiche-produit").innerHTML = `
    <div class="empty" style="grid-column:1/-1;">
      <strong>Produit introuvable</strong>
      <p>Ce produit n'existe pas ou a été retiré du catalogue.
      Revenez au catalogue pour découvrir nos produits disponibles.</p>
      <a class="btn btn--primary" href="catalogue.html" style="margin-top:var(--sp-3);">Retour au catalogue</a>
    </div>`;
}

/* ---------- Initialisation ---------- */

function initProduit() {
  initUI();

  const params = new URLSearchParams(location.search);
  const produit = trouverProduit(params.get("id"));

  if (produit) {
    peindreFiche(produit);
    peindreSimilaires(produit);
  } else {
    peindreErreur();
  }

  installerAjout();
}

document.addEventListener("DOMContentLoaded", initProduit);
