/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/catalogue.js
   PAGE    : catalogue.php  (Catalogue complet — F-03)
   RÔLE    : - recherche par nom + filtre par catégorie
             - rendu dynamique de la grille de produits depuis MySQL
   ============================================================= */

"use strict";

const etatCatalogue = {
  recherche: "",
  categorie: "tous",
};

function obtenirProduitsCatalogue() {
  return Array.isArray(window.PRODUITS_BDD) ? window.PRODUITS_BDD : [];
}

/* ---------- Filtres (F-03) ---------- */

function peindreChips() {
  const conteneur = $("[data-chips]");
  if (!conteneur || typeof CATEGORIES === "undefined") return;

  const boutonTous = `<button class="chip" type="button" data-cat="tous" aria-pressed="${etatCatalogue.categorie === "tous"
    }">Tous</button>`;
  const boutons = CATEGORIES.map(
    (categorie) =>
      `<button class="chip" type="button" data-cat="${echapperHTML(
        categorie.id
      )}" aria-pressed="${etatCatalogue.categorie === categorie.id}">${echapperHTML(
        categorie.label
      )}</button>`
  );
  conteneur.innerHTML = boutonTous + boutons.join("");
}

function appliquerFiltres(options = {}) {
  const recherche = etatCatalogue.recherche.trim().toLowerCase();
  const categorie = etatCatalogue.categorie;

  const resultats = obtenirProduitsCatalogue().filter((produit) => {
    const correspondNom = String(produit.nom || "").toLowerCase().includes(recherche);
    const correspondCat =
      categorie === "tous" ||
      String(produit.categorie || "").toLowerCase() === categorie;
    return correspondNom && correspondCat;
  });

  const grille = $("#grille-produits");
  if (grille) {
    grille.innerHTML = resultats.map((p) => carteProduitHTML(p)).join("");
    installerSecoursImages(grille);
  }

  const vide = $("#catalogue-vide");
  if (vide) vide.hidden = resultats.length > 0;

  majCompte(resultats);

  if (!options.updateUrl) return;

  const params = new URLSearchParams();
  if (categorie !== "tous") params.set("cat", categorie);
  if (recherche) params.set("q", recherche);
  const query = params.toString();
  history.replaceState(null, "", query ? `catalogue.php?${query}` : "catalogue.php");
}

function majCompte(resultats) {
  const compte = $("#compte-produits");
  if (!compte) return;

  const recherche = etatCatalogue.recherche.trim();
  compte.textContent =
    recherche.length > 0
      ? `${resultats.length} produit(s) pour « ${recherche} »`
      : `${resultats.length} produit(s)`;
}

/* ---------- Initialisation de la page ---------- */

function initCatalogue() {
  if (typeof initUI === "function") initUI();

  const params = new URLSearchParams(location.search);
  const categoriesDispo = typeof CATEGORIES !== "undefined" ? CATEGORIES : [];
  etatCatalogue.categorie = categoriesDispo.some(
    (c) => c.id === params.get("cat")
  )
    ? params.get("cat")
    : "tous";
  etatCatalogue.recherche = params.get("q") ?? "";

  const champRecherche = $("#champ-recherche");
  if (champRecherche) champRecherche.value = etatCatalogue.recherche;

  peindreChips();
  appliquerFiltres();

  champRecherche?.addEventListener(
    "input",
    debounce((evenement) => {
      etatCatalogue.recherche = evenement.target.value;
      appliquerFiltres({ updateUrl: true });
    }, 160)
  );

  $("[data-chips]")?.addEventListener("click", (evenement) => {
    const chip = evenement.target.closest("[data-cat]");
    if (!chip) return;
    etatCatalogue.categorie = chip.dataset.cat;
    majChipsActifs("[data-chips]", chip.dataset.cat);
    appliquerFiltres({ updateUrl: true });
  });

  const formulaire = champRecherche?.closest("form");
  if (formulaire) {
    formulaire.addEventListener("submit", (evenement) => evenement.preventDefault());
  }

  if (etatCatalogue.recherche && champRecherche) {
    champRecherche.focus({ preventScroll: true });
  }
}

document.addEventListener("DOMContentLoaded", initCatalogue);