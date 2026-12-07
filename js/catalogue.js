/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/catalogue.js
   PAGE    : catalogue.html  (Catalogue complet — F-03)
   RÔLE    : - recherche par nom + filtre par catégorie
             - rendu dynamique de la grille de produits
   INTEGRATION BACK-END : remplacer listeProduits() par un appel
             api/produits.php (pagination côté serveur à prévoir).
   ============================================================= */

"use strict";

const etatCatalogue = {
  recherche: "",
  categorie: "tous",
};

/* ---------- Filtres (F-03) ---------- */

function peindreChips() {
  const conteneur = $("[data-chips]");
  const boutonTous = `<button class="chip" type="button" data-cat="tous" aria-pressed="${
    etatCatalogue.categorie === "tous"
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

  const resultats = listeProduits().filter((produit) => {
    const correspondNom = produit.nom.toLowerCase().includes(recherche);
    const correspondCat =
      categorie === "tous" || produit.categorie === categorie;
    return correspondNom && correspondCat;
  });

  const grille = $("#grille-produits");
  grille.innerHTML = resultats.map((p) => carteProduitHTML(p)).join("");
  installerSecoursImages(grille);

  $("#catalogue-vide").hidden = resultats.length > 0;
  majCompte(resultats);

  /* L'état des filtres est reflété dans l'URL (partageable) */
  if (!options.updateUrl) return;

  const params = new URLSearchParams();
  if (categorie !== "tous") params.set("cat", categorie);
  if (recherche) params.set("q", recherche);
  const query = params.toString();
  history.replaceState(null, "", query ? `catalogue.html?${query}` : "catalogue.html");
}

function majCompte(resultats) {
  const compte = $("#compte-produits");
  const recherche = etatCatalogue.recherche.trim();
  compte.textContent =
    recherche.length > 0
      ? `${resultats.length} produit(s) pour « ${recherche} »`
      : `${resultats.length} produit(s)`;
}

/* ---------- Initialisation de la page ---------- */

function initCatalogue() {
  initUI();

  /* Restaure les filtres depuis l'URL (?cat=…&q=…) */
  const params = new URLSearchParams(location.search);
  etatCatalogue.categorie = CATEGORIES.some(
    (c) => c.id === params.get("cat")
  )
    ? params.get("cat")
    : "tous";
  etatCatalogue.recherche = params.get("q") ?? "";
  $("#champ-recherche").value = etatCatalogue.recherche;

  peindreChips();
  appliquerFiltres();

  /* Recherche par nom (avec petit délai anti-rendements intempestifs) */
  $("#champ-recherche").addEventListener(
    "input",
    debounce((evenement) => {
      etatCatalogue.recherche = evenement.target.value;
      appliquerFiltres({ updateUrl: true });
    }, 160)
  );

  /* Filtre par catégorie */
  $("[data-chips]").addEventListener("click", (evenement) => {
    const chip = evenement.target.closest("[data-cat]");
    if (!chip) return;
    etatCatalogue.categorie = chip.dataset.cat;
    majChipsActifs("[data-chips]", chip.dataset.cat);
    appliquerFiltres({ updateUrl: true });
  });

  /* Entrée dans le champ de recherche : pas de rechargement de page. */
  const formulaire = $("#champ-recherche").closest("form");
  if (formulaire) {
    formulaire.addEventListener("submit", (evenement) => evenement.preventDefault());
  }

  /* Focus la recherche si l'utilisateur arrive avec une recherche
     dans l'URL (expérience fluide) */
  if (etatCatalogue.recherche) {
    $("#champ-recherche").focus({ preventScroll: true });
  }
}

document.addEventListener("DOMContentLoaded", initCatalogue);
