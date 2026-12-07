/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/ui.js
   RÔLE    : Modules partagés à toutes les pages :
             - formatage des prix en francs CFA (XOF, sans décimales)
             - panier dynamique persistant (localStorage)
             - mini-panier latéral (drawer), menu mobile, toasts
             - modèle de carte produit réutilisable
   NOTE    : Aucune dépendance. JavaScript vanilla (ES2020).
   ============================================================= */

"use strict";

/* ---------- 1. Constantes de stockage local ---------- */
const CLE_PANIER = "appstore_panier";
const CLE_FAVORIS = "appstore_favoris";
const CLE_COMMANDES = "appstore_commandes";
const CLE_UTILISATEURS = "appstore_utilisateurs";
const CLE_SESSION = "appstore_session";
const CLE_LIVREURS = "appstore_livreurs";
const CLE_CATALOGUE = "appstore_catalogue";
const CLE_MESSAGES = "appstore_messages";

/* ---------- 2. Helpers génériques ---------- */

/**
 * Formate un montant en francs CFA : 32 500 F CFA
 * (XOF n'a pas de décimales : conforme au cahier des charges).
 */
function formatFCFA(montant) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "XOF",
    maximumFractionDigits: 0,
  }).format(Math.round(montant));
}

function $(selecteur, racine = document) {
  return racine.querySelector(selecteur);
}

function $$(selecteur, racine = document) {
  return Array.from(racine.querySelectorAll(selecteur));
}

/** Protège contre les injections HTML (failles XSS côté affichage). */
function echapperHTML(valeur) {
  return String(valeur)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/** Lève un délai (utile pour la recherche à la frappe). */
function debounce(fonction, delaiMs) {
  let minuteur;
  return function (...args) {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => fonction.apply(this, args), delaiMs);
  };
}

/** Affiche une secousse visuelle sur un champ invalide. */
function secouer(element) {
  element.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-5px)" },
      { transform: "translateX(5px)" },
      { transform: "translateX(-3px)" },
      { transform: "translateX(3px)" },
      { transform: "translateX(0)" },
    ],
    { duration: 260, easing: "ease" }
  );
}

/* ---------- 3. Accès aux données du catalogue ---------- */

function trouverProduit(id) {
  return listeProduits().find((p) => p.id === Number(id)) || null;
}

function trouverCategorie(id) {
  return CATEGORIES.find((c) => c.id === id) || null;
}

function libelleCategorie(id) {
  return trouverCategorie(id)?.label ?? id;
}

function couleurCategorie(id) {
  return trouverCategorie(id)?.chip ?? "var(--chip-paper)";
}

function estEnRupture(produit) {
  return produit.stock <= 0;
}

function urlFiche(produit) {
  return `produit.html?id=${encodeURIComponent(produit.id)}`;
}

/**
 * Rendu du visuel produit — PRÊT POUR LES PHOTOS RÉELLES.
 *
 * CONTRAT BACK-END : le champ `image` du produit (colonne IMAGE de la
 * table PRODUIT) doit contenir le chemin ou l'URL de la photo, ex.
 * "assets/img/casque-gamer.jpg". Le front l'affiche immédiatement dans
 * un emplacement dédié stylé en CSS (cartes, panier, fiche, héro…,
 * object-fit géré : la photo s'adapte sans déformation).
 *
 * REPLI AUTOMATIQUE : tant que le chemin est vide ou cassé, l'icône
 * SVG du produit (registre ICONES de data.js) est affichée à la
 * place via l'écouteur global "error" — jamais de vignette brisée.
 */
function imageProduitHTML(produit, classe = "icone-produit--card") {
  return `<img src="${echapperHTML(produit.image)}" alt="${echapperHTML(
    produit.nom
  )}" width="300" height="300" loading="lazy" decoding="async" data-icon-id="${
    produit.id
  }" data-icon-class="${echapperHTML(classe)}">`;
}

/** Construit l'icône SVG de secours d'une image cassée. */
function iconeSecours(imgCassée) {
  const contour =
    ICONES[Number(imgCassée.dataset.iconId)] || ICONE_PREFAUT;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="icone-produit ${
    imgCassée.dataset.iconClass || "icone-produit--card"
  }">${contour}</svg>`;
}

function installerSecoursImages() {
  /* Traitement global : voir la capture d'événement "error" ci-dessous. */
}

/* Repli automatique : toute image cassée devient l'icône du produit. */
document.addEventListener(
  "error",
  (evenement) => {
    const img = evenement.target;
    if (!img || img.tagName !== "IMG") return;
    if (!img.dataset.iconId) {
      img.remove();
      return;
    }
    img.insertAdjacentHTML("beforebegin", iconeSecours(img));
    img.remove();
  },
  true
);

/* ---------- 4. Modèle de carte produit (réutilisable) ---------- */

function carteProduitHTML(produit, options = {}) {
  const rupture = estEnRupture(produit);
  const favori = Favoris.estFavori(produit.id);
  const classe = ["product-card"];
  if (rupture) classe.push("product-card--out");
  if (options.mini) classe.push("product-card--mini");

  return `
  <article class="${classe.join(" ")}">
    <span class="product-card__stock ${
      rupture ? "product-card__stock--out" : ""
    }">${rupture ? "Épuisé" : "Disponible"}</span>
    <button class="fav-btn${favori ? " fav-btn--actif" : ""}" type="button" data-basculer-favori="${
    produit.id
  }" aria-pressed="${favori}" aria-label="${
    favori ? "Retirer" : "Ajouter"
  } ${echapperHTML(produit.nom)} ${
    favori ? "des favoris" : "aux favoris"
  }" title="Favoris">
      ${SVG_COEUR}
    </button>
    <a class="product-card__thumb" href="${urlFiche(
      produit
    )}" style="--thumb-bg:${couleurCategorie(produit.categorie)}"
       aria-label="Voir la fiche produit de ${echapperHTML(produit.nom)}">
      ${imageProduitHTML(produit, options.mini ? "icone-produit--mini" : "icone-produit--card")}
    </a>
    <div class="product-card__body">
      <span class="product-card__cat">${echapperHTML(
        libelleCategorie(produit.categorie)
      )}</span>
      <h3 class="product-card__name"><a href="${urlFiche(
        produit
      )}">${echapperHTML(produit.nom)}</a></h3>
      <p class="product-card__price num">${formatFCFA(produit.prix)}</p>
    </div>
    <button class="product-card__add" type="button" data-ajout-panier="${
      produit.id
    }" aria-label="Ajouter ${echapperHTML(produit.nom)} au panier" ${
    rupture ? "disabled" : ""
  }>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
    </button>
  </article>`;
}

/* ---------- 5. Toasts (notifications éphémères) ---------- */

const Toast = {
  init() {
    if (!$("#zone-toasts")) {
      const zone = document.createElement("div");
      zone.id = "zone-toasts";
      zone.className = "toast-zone";
      zone.setAttribute("role", "status");
      zone.setAttribute("aria-live", "polite");
      document.body.appendChild(zone);
    }
  },

  afficher(message, type = "info", duree = 3200) {
    const zone = $("#zone-toasts");
    if (!zone) return;

    const icone =
      type === "success"
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>`;

    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `${icone}<span>${echapperHTML(message)}</span>`;
    zone.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 220);
    }, duree);
  },
};

/* ---------- 6. Boîte de dialogue de confirmation ---------- */

function confirmerAction(titre, texte, auClic) {
  let dialog = $("#dialog-confirmation");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "dialog-confirmation";
    dialog.className = "confirm-dialog";
    dialog.innerHTML = `
      <h2 id="dialog-confirmation-titre"></h2>
      <p id="dialog-confirmation-texte"></p>
      <div class="confirm-dialog__actions">
        <button class="btn btn--ghost" type="button" data-annuler>Annuler</button>
        <button class="btn btn--danger" type="button" data-confirmer>Confirmer</button>
      </div>`;
    dialog.setAttribute("aria-labelledby", "dialog-confirmation-titre");
    dialog.setAttribute("aria-describedby", "dialog-confirmation-texte");
    document.body.appendChild(dialog);
  }

  $("h2", dialog).textContent = titre;
  $("p", dialog).textContent = texte;

  $("[data-annuler]", dialog).onclick = () => dialog.close();
  $("[data-confirmer]", dialog).onclick = () => {
    dialog.close();
    auClic();
  };
  dialog.showModal();
}

/* ---------- 7. Panier persistant (localStorage) ---------- */

const Panier = {
  /** Lit le panier stocké : [{ id, qte }] (nettoyé contre la donnée corrompue). */
  lire() {
    let lignes = [];
    try {
      const brut = JSON.parse(localStorage.getItem(CLE_PANIER) || "[]");
      if (Array.isArray(brut)) {
        lignes = brut
          .filter((l) => l && Number.isInteger(Number(l.id)) && Number(l.qte) > 0)
          .map((l) => ({ id: Number(l.id), qte: Math.floor(Number(l.qte)) }));
      }
    } catch {
      lignes = [];
    }
    return lignes;
  },

  /** Écrit le panier et prévient toute la page (événement personnalisé). */
  ecrire(lignes) {
    localStorage.setItem(CLE_PANIER, JSON.stringify(lignes));
    document.dispatchEvent(new CustomEvent("panier:maj"));
  },

  lignes() {
    return this.lire()
      .map((l) => {
        const produit = trouverProduit(l.id);
        return produit ? { produit, qte: l.qte } : null;
      })
      .filter(Boolean);
  },

  nombreArticles() {
    return this.lignes().reduce((total, l) => total + l.qte, 0);
  },

  sousTotal() {
    return this.lignes().reduce(
      (total, l) => total + l.produit.prix * l.qte,
      0
    );
  },

  /** Ajoute un produit (plafonné au stock disponible). */
  ajouter(id, qte = 1) {
    const produit = trouverProduit(id);
    if (!produit) return false;
    if (estEnRupture(produit)) {
      Toast.afficher(
        "Ce produit est en rupture de stock. Revenez bientôt !",
        "info"
      );
      return false;
    }

    const lignes = this.lire();
    const ligne = lignes.find((l) => l.id === produit.id);
    const dejaAjoute = ligne ? ligne.qte : 0;
    const nouvelleQte = Math.min(dejaAjoute + qte, produit.stock);

    if (nouvelleQte === dejaAjoute) {
      Toast.afficher(
        `Stock maximum atteint : ${produit.stock} unité(s) disponible(s).`,
        "info"
      );
      return false;
    }

    if (ligne) ligne.qte = nouvelleQte;
    else lignes.push({ id: produit.id, qte: nouvelleQte });

    this.ecrire(lignes);
    if (nouvelleQte > dejaAjoute) {
      Toast.afficher(
        `${produit.nom} ajouté au panier (${formatFCFA(produit.prix)}).`,
        "success"
      );
    }
    return true;
  },

  /** Change la quantité d'une ligne (bornée entre 1 et le stock). */
  definirQte(id, qte) {
    const lignes = this.lire();
    const produit = trouverProduit(id);
    const ligne = lignes.find((l) => l.id === Number(id));
    if (!produit || !ligne) return;

    ligne.qte = Math.min(Math.max(1, Math.floor(qte)), produit.stock);
    this.ecrire(lignes);
  },

  /** Retire une ligne ; renvoie la ligne retirée (pour « Annuler »). */
  retirer(id) {
    const lignes = this.lire();
    const index = lignes.findIndex((l) => l.id === Number(id));
    if (index === -1) return null;
    const [retiree] = lignes.splice(index, 1);
    this.ecrire(lignes);
    return retiree;
  },

  vider() {
    this.ecrire([]);
  },
};

/* ---------- 8. Badge panier de l'en-tête ---------- */

/* ---------- 7 bis. Favoris (stockés en local, remplacés par PHP) ---------- */

/**
 * Favoris produits : simple liste d'identifiants en localStorage.
 * INTEGRATION BACK-END : côté PHP, la table FAVORI (ID_UTILISATEUR,
 * ID_PRODUIT, date d'ajout) remplacera cette clé — le front n'a
 * qu'à appeler POST/DELETE /api/favoris.php et re-pendre la liste.
 */
const Favoris = {
  /** Liste d'ids dédupliquée (toutes entrées corrompues écartées). */
  lire() {
    try {
      const brut = JSON.parse(localStorage.getItem(CLE_FAVORIS) || "[]");
      if (!Array.isArray(brut)) return [];
      return [...new Set(brut.map(Number).filter(Number.isInteger))];
    } catch {
      return [];
    }
  },

  /** Écrit les favoris et prévient toute la page (favoris:maj). */
  ecrire(ids) {
    localStorage.setItem(CLE_FAVORIS, JSON.stringify(ids));
    document.dispatchEvent(new CustomEvent("favoris:maj"));
  },

  estFavori(id) {
    return this.lire().includes(Number(id));
  },

  nombre() {
    return this.lire().length;
  },

  /** Ajoute/retire un produit ; renvoie true si le produit vient d'être ajouté. */
  basculer(id) {
    const produit = trouverProduit(id);
    if (!produit) return false;
    const ids = this.lire();
    const dejaFavori = ids.includes(produit.id);

    if (dejaFavori) {
      this.ecrire(ids.filter((x) => x !== produit.id));
      Toast.afficher(`${produit.nom} retiré des favoris.`, "info");
    } else {
      ids.push(produit.id);
      this.ecrire(ids);
      Toast.afficher(`${produit.nom} ajouté aux favoris.`, "success");
    }
    return !dejaFavori;
  },
};

/* Cœur SVG (rempli ou contour selon l'état — géré par CSS via aria-pressed). */
const SVG_COEUR =
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;

/** Synchronise l'état visuel de tous les boutons cœur d'un produit. */
function majEtatFavori(id, actif) {
  $$(`[data-basculer-favori="${Number(id)}"]`).forEach((bouton) => {
    bouton.setAttribute("aria-pressed", String(actif));
    bouton.classList.toggle("fav-btn--actif", actif);
    const coeur = bouton.querySelector("svg");
    if (coeur) coeur.setAttribute("fill", actif ? "currentColor" : "none");
    const libelle = bouton.querySelector("[data-libelle-favori]");
    if (libelle) {
      libelle.textContent = actif
        ? "Retirer des favoris"
        : "Ajouter aux favoris";
    }
  });
}

function majBadgeFavoris() {
  const nombre = Favoris.nombre();
  $$("[data-badge-favoris]").forEach((badge) => {
    badge.textContent = nombre > 99 ? "99+" : nombre;
    badge.hidden = nombre === 0;
  });
}

/* ---------- 8. Badge panier de l'en-tête ---------- */

function majBadgePanier() {
  const nombre = Panier.nombreArticles();
  $$("[data-badge-panier]").forEach((badge) => {
    badge.textContent = nombre > 99 ? "99+" : nombre;
    badge.hidden = nombre === 0;
    const bouton = badge.closest("button, a");
    if (bouton) {
      bouton.setAttribute(
        "aria-label",
        nombre === 0
          ? "Ouvrir le panier"
          : `Ouvrir le panier, ${nombre} article${nombre > 1 ? "s" : ""}`
      );
    }
  });
}

/* ---------- 8 bis. Accessibilité : arrière-plan inerte + piège de focus ---------- */

function elementsFocusables(racine) {
  return $$(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    racine
  ).filter((el) => el.getClientRects().length > 0);
}

function basculerArrierePlanInert(actif) {
  [".header", "main", ".footer"].forEach((sel) => {
    const el = $(sel);
    if (!el) return;
    if (actif) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  });
}

/** Boucle Tab / Shift+Tab à l'intérieur d'un conteneur modal. */
function piegerFocus(conteneur, evenement) {
  if (evenement.key !== "Tab") return;
  const focusables = elementsFocusables(conteneur);
  if (focusables.length === 0) return;
  const premier = focusables[0];
  const dernier = focusables[focusables.length - 1];
  if (evenement.shiftKey && document.activeElement === premier) {
    evenement.preventDefault();
    dernier.focus();
  } else if (!evenement.shiftKey && document.activeElement === dernier) {
    evenement.preventDefault();
    premier.focus();
  }
}

/* ---------- 9. Mini-panier latéral (drawer) ---------- */

const TiroirPanier = {
  refs: null,
  focusPrecedent: null,

  construire() {
    if ($("#tiroir-panier")) return;

    const tiroir = document.createElement("aside");
    tiroir.id = "tiroir-panier";
    tiroir.className = "drawer-cart";
    tiroir.dataset.open = "false";
    tiroir.setAttribute("role", "dialog");
    tiroir.setAttribute("aria-modal", "true");
    tiroir.setAttribute("aria-label", "Panier");
    tiroir.innerHTML = `
      <button class="drawer-cart__backdrop" type="button" data-fermer-tiroir aria-label="Fermer le panier"></button>
      <div class="drawer-cart__panel">
        <header class="drawer-cart__head">
          <h2 style="font-family:var(--font-display);font-size:1.1rem;">Mon panier</h2>
          <button class="icon-btn" type="button" data-fermer-tiroir aria-label="Fermer le panier">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </header>
        <ul class="drawer-cart__list" id="tiroir-liste"></ul>
        <footer class="drawer-cart__foot" id="tiroir-pied"></footer>
      </div>`;
    document.body.appendChild(tiroir);
    this.refs = tiroir;
  },

  peindre() {
    if (!this.refs) return;
    const liste = $("#tiroir-liste");
    const pied = $("#tiroir-pied");
    const lignes = Panier.lignes();

    if (lignes.length === 0) {
      liste.innerHTML = `
        <li class="empty" style="border:0;background:transparent;">
          <strong>Votre panier est vide</strong>
          <p>Découvrez nos produits et faites-vous plaisir.</p>
        </li>`;
      pied.innerHTML = `
        <a class="btn btn--primary btn--block" href="catalogue.html" data-fermer-tiroir>Découvrir le catalogue</a>`;
      return;
    }

    liste.innerHTML = lignes
      .map(
        ({ produit, qte }) => `
      <li class="cart-line">
        <a class="cart-line__thumb" href="${urlFiche(
          produit
        )}" style="--thumb-bg:${couleurCategorie(produit.categorie)}">
          ${imageProduitHTML(produit, "icone-produit--cart")}
        </a>
        <div>
          <a class="cart-line__name" href="${urlFiche(produit)}">${echapperHTML(
          produit.nom
        )}</a>
          <p class="cart-line__price num">${formatFCFA(produit.prix)} l'unité</p>
          <div class="qty qty--compact" role="group" aria-label="Quantité de ${echapperHTML(
          produit.nom
        )}">
            <button class="qty__btn" type="button" data-tiroir-qte="-1" data-id="${
          produit.id
        }" aria-label="Diminuer la quantité" ${
          qte <= 1 ? "disabled" : ""
        }>−</button>
            <output class="qty__val num" aria-live="polite">${qte}</output>
            <button class="qty__btn" type="button" data-tiroir-qte="1" data-id="${
          produit.id
        }" aria-label="Augmenter la quantité" ${
          qte >= produit.stock ? "disabled" : ""
        }>+</button>
          </div>
        </div>
        <div class="cart-line__right">
          <span class="cart-line__total num">${formatFCFA(
            produit.prix * qte
          )}</span>
          <button class="line-remove" type="button" data-retirer-panier="${
            produit.id
          }" aria-label="Retirer ${echapperHTML(
          produit.nom
        )} du panier">Retirer</button>
        </div>
      </li>`
      )
      .join("");

    pied.innerHTML = `
      <div class="summary-row">
        <span>Articles</span>
        <strong class="num">${Panier.nombreArticles()}</strong>
      </div>
      <div class="summary-row summary-row--total">
        <span>Total</span>
        <span class="num">${formatFCFA(Panier.sousTotal())}</span>
      </div>
      <a class="btn btn--primary btn--block" href="panier.html" data-fermer-tiroir>Voir mon panier</a>
      <a class="btn btn--outline btn--block" href="commande.html" data-fermer-tiroir>Commander</a>`;

    installerSecoursImages(liste);
  },

  ouvrir() {
    this.focusPrecedent = document.activeElement;
    this.refs.dataset.open = "true";
    document.body.style.overflow = "hidden";
    basculerArrierePlanInert(true);
    this.peindre();
    this._piege = (evenement) => piegerFocus(this.refs, evenement);
    document.addEventListener("keydown", this._piege);
    $("[data-fermer-tiroir]", this.refs).focus();
  },

  fermer() {
    this.refs.dataset.open = "false";
    document.body.style.overflow = "";
    basculerArrierePlanInert(false);
    if (this._piege) document.removeEventListener("keydown", this._piege);
    this._piege = null;
    this.focusPrecedent?.focus?.();
  },
};

/* ---------- 10. Menu mobile (drawer gauche) ---------- */

const MenuMobile = {
  refs: null,

  construire() {
    if ($("#menu-mobile")) return;
    const menu = document.createElement("div");
    menu.id = "menu-mobile";
    menu.className = "drawer-nav";
    menu.dataset.open = "false";
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", "true");
    menu.setAttribute("aria-label", "Menu de navigation");
    menu.innerHTML = `
      <button class="drawer-nav__backdrop" type="button" data-fermer-menu aria-label="Fermer le menu"></button>
      <nav class="drawer-nav__panel">
        <a class="logo" href="index.html">APPSTORE<span>.</span></a>
        <ul class="drawer-nav__list" data-menu-mobile-liste></ul>
        <p style="font-size:.8rem;color:var(--clr-muted);margin-top:auto;">Paiement à la livraison<br>Prix en francs CFA (XOF)</p>
      </nav>`;
    document.body.appendChild(menu);
    this.refs = menu;
  },

  ouvrir(bouton) {
    this.refs.dataset.open = "true";
    document.body.style.overflow = "hidden";
    basculerArrierePlanInert(true);
    bouton?.setAttribute("aria-expanded", "true");
    this._piege = (evenement) => piegerFocus(this.refs, evenement);
    document.addEventListener("keydown", this._piege);
    $("[data-fermer-menu]", this.refs).focus();
  },

  fermer(bouton) {
    this.refs.dataset.open = "false";
    document.body.style.overflow = "";
    basculerArrierePlanInert(false);
    if (this._piege) document.removeEventListener("keydown", this._piege);
    this._piege = null;
    bouton?.setAttribute("aria-expanded", "false");
    bouton?.focus?.();
  },
};

/* ---------- 10 bis. Navigation : source de vérité unique par rôle ---------- */

const ICONE_UTILISATEUR = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`;

const MENUS = {
  public: [
    { href: "index.html", label: "Accueil" },
    { href: "catalogue.html", label: "Catalogue" },
    { href: "contact.html", label: "Contact" },
  ],
  admin: [
    { href: "admin.html", label: "Tableau de bord" },
    { href: "admin-produits.html", label: "Produits" },
    { href: "admin-commandes.html", label: "Commandes" },
    { href: "admin-livreurs.html", label: "Livreurs" },
    { action: "deconnexion", label: "Déconnexion" },
  ],
  livreur: [
    { href: "livreur.html", label: "Mes livraisons" },
    { action: "deconnexion", label: "Déconnexion" },
  ],
};

function roleCourant() {
  const session = Session.lire();
  return session ? session.role || "client" : "public";
}

function menuPourRole(role) {
  return role === "admin" ? MENUS.admin : role === "livreur" ? MENUS.livreur : MENUS.public;
}

function pageCourante() {
  return location.pathname.split("/").pop() || "index.html";
}

function lienMenuHTML(item, avecCourant = true) {
  if (item.action === "deconnexion") {
    return `<li><button class="nav__logout" type="button" data-deconnexion>${item.label}</button></li>`;
  }
  const courant =
    avecCourant && item.href === pageCourante() ? ' aria-current="page"' : "";
  return `<li><a href="${item.href}"${courant}>${item.label}</a></li>`;
}

function appliquerNavigation() {
  const role = roleCourant();
  const menu = menuPourRole(role);
  document.body.dataset.role = role;

  const nav = $(".nav__list");
  if (nav) nav.innerHTML = menu.map((item) => lienMenuHTML(item)).join("");

  const drawer = $("[data-menu-mobile-liste]");
  if (drawer) drawer.innerHTML = menu.map((item) => lienMenuHTML(item, false)).join("");

  /* Panier et navigation boutique masqués pour l'administration et le livreur. */
  $$("[data-ouvrir-tiroir]").forEach((bouton) => {
    bouton.hidden = role === "admin" || role === "livreur";
  });

  /* Déconnexion dans le footer du rôle (client, admin, livreur). */
  const footer = $(
    '[data-footer-role="client"], [data-footer-role="admin"], [data-footer-role="livreur"]'
  );
  if (footer && Session.estConnecte()) {
    const liste = footer.querySelector(".footer__grid nav ul");
    if (liste && !liste.querySelector("[data-deconnexion]")) {
      const item = document.createElement("li");
      item.innerHTML = `<a href="#" data-deconnexion>Se déconnecter</a>`;
      liste.appendChild(item);
    }
  }
}

/* ---------- 10 ter. Menu compte (icône utilisateur du header) ---------- */

function installerMenuCompte() {
  const hote = $("[data-lien-compte]");
  if (!hote) return;
  const session = Session.lire();

  if (!session) {
    hote.setAttribute("aria-label", "Espace client");
    hote.setAttribute("title", "Espace client");
    return;
  }

  const role = session.role || "client";
  const libelle =
    role === "admin"
      ? "Administration"
      : role === "livreur"
      ? "Espace livreur"
      : "Mon compte";

  const liens =
    role === "admin"
      ? `<a role="menuitem" href="admin.html">Tableau de bord</a>
         <a role="menuitem" href="index.html">Voir la boutique</a>`
      : role === "livreur"
      ? `<a role="menuitem" href="livreur.html">Mes livraisons</a>
         <a role="menuitem" href="index.html">Voir la boutique</a>`
      : `<a role="menuitem" href="profil.html">Mon profil</a>
         <a role="menuitem" href="commandes.html">Mes commandes</a>`;

  const wrap = document.createElement("div");
  wrap.className = "compte";
  wrap.innerHTML = `
    <button class="icon-btn" type="button" data-menu-compte aria-haspopup="true"
            aria-expanded="false" aria-controls="menu-compte" aria-label="${libelle}" title="${libelle}">
      ${ICONE_UTILISATEUR}
    </button>
    <div class="compte-menu" id="menu-compte" role="menu" hidden>
      <p class="compte-menu__nom">${echapperHTML(session.nomComplet || libelle)}</p>
      ${liens}
      <button role="menuitem" type="button" data-deconnexion>Se déconnecter</button>
    </div>`;
  hote.replaceWith(wrap);

  const bouton = $("[data-menu-compte]", wrap);
  const menu = $(".compte-menu", wrap);

  const fermerMenu = (rendreFocus = false) => {
    menu.hidden = true;
    bouton.setAttribute("aria-expanded", "false");
    if (rendreFocus) bouton.focus();
  };

  bouton.addEventListener("click", () => {
    const ouvrir = menu.hidden;
    menu.hidden = !ouvrir;
    bouton.setAttribute("aria-expanded", String(ouvrir));
    if (ouvrir) $("[role=menuitem]", menu)?.focus();
  });

  document.addEventListener("click", (evenement) => {
    if (!menu.hidden && !wrap.contains(evenement.target)) fermerMenu();
  });

  wrap.addEventListener("keydown", (evenement) => {
    if (evenement.key === "Escape") {
      evenement.stopPropagation();
      fermerMenu(true);
    }
  });

  menu.addEventListener("keydown", (evenement) => {
    if (evenement.key !== "ArrowDown" && evenement.key !== "ArrowUp") return;
    evenement.preventDefault();
    const items = elementsFocusables(menu);
    if (!items.length) return;
    const index = items.indexOf(document.activeElement);
    const suivant =
      evenement.key === "ArrowDown"
        ? (index + 1) % items.length
        : (index - 1 + items.length) % items.length;
    items[suivant].focus();
  });
}

function installerDeconnexionGlobale() {
  // TODO BACK-END PHP : POST vers logout.php + session_destroy().
  document.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-deconnexion]");
    if (!bouton) return;
    evenement.preventDefault();
    confirmerAction(
      "Se déconnecter ?",
      "Vous devrez vous reconnecter pour accéder à votre espace.",
      () => Session.deconnexion("index.html")
    );
  });
}

/* ---------- 10 quater. Tableaux responsives : étiquettes de colonnes ---------- */

function etiqueterTableaux() {
  $$(".table").forEach((table) => {
    const entetes = $$("thead th", table).map((th) => th.textContent.trim());
    $$("tbody tr", table).forEach((ligne) => {
      $$("td", ligne).forEach((cellule, index) => {
        if (entetes[index]) cellule.dataset.label = entetes[index];
      });
    });
  });
}

/** Met à jour aria-pressed sans reconstruire les chips (focus conservé). */
function majChipsActifs(selecteurConteneur, valeur) {
  const conteneur = $(selecteurConteneur);
  if (!conteneur) return;
  $$("[aria-pressed]", conteneur).forEach((chip) => {
    const code = chip.dataset.statut || chip.dataset.cat;
    chip.setAttribute("aria-pressed", String(code === valeur));
  });
}

/* ---------- 11. Initialisation partagée ---------- */

function initUI() {
  Toast.init();
  TiroirPanier.construire();
  MenuMobile.construire();
  majBadgePanier();

  /* Ouvertures */
  $$("[data-ouvrir-tiroir]").forEach((btn) =>
    btn.addEventListener("click", () => TiroirPanier.ouvrir())
  );
  $$("[data-ouvrir-menu]").forEach((btn) =>
    btn.addEventListener("click", () => MenuMobile.ouvrir(btn))
  );

  /* Fermetures (délégation : les tiroirs se reconstruisent).
     Astuce : on ne fait PAS preventDefault, ainsi les liens
     « Voir mon panier » / « Commander » du tiroir naviguent
     normalement tout en refermant le tiroir. */
  document.addEventListener("click", (evenement) => {
    const fermerTiroir = evenement.target.closest("[data-fermer-tiroir]");
    if (fermerTiroir) TiroirPanier.fermer();

    const fermerMenu = evenement.target.closest("[data-fermer-menu]");
    if (fermerMenu) MenuMobile.fermer($("#menu-btn"));
  });

  document.addEventListener("keydown", (evenement) => {
    if (evenement.key !== "Escape") return;
    if (TiroirPanier.refs.dataset.open === "true") TiroirPanier.fermer();
    if (MenuMobile.refs.dataset.open === "true") MenuMobile.fermer($("#menu-btn"));
  });

  /* Ajouts au panier (délégation : cartes rendues dynamiquement) */
  document.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-ajout-panier]");
    if (!bouton || bouton.disabled) return;
    Panier.ajouter(Number(bouton.dataset.ajoutPanier));
  });

  /* Quantité + / − dans le tiroir latéral (délégation) */
  document.addEventListener("click", (evenement) => {
    const boutonQte = evenement.target.closest("[data-tiroir-qte]");
    if (!boutonQte || boutonQte.disabled) return;
    const id = Number(boutonQte.dataset.id);
    const delta = Number(boutonQte.dataset.tiroirQte);
    const ligne = Panier.lire().find((l) => l.id === id);
    if (ligne) Panier.definirQte(id, ligne.qte + delta);
  });

  /* Retrait d'article (avec possibilité d'annuler) */
  document.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-retirer-panier]");
    if (!bouton) return;
    const id = Number(bouton.dataset.retirerPanier);
    const retiree = Panier.retirer(id);
    if (!retiree) return;
    const produit = trouverProduit(id);
    Toast.afficher(`${produit?.nom ?? "Article"} retiré du panier.`, "info");
  });

  /* Bouton recherche de l'en-tête : renvoie vers le catalogue
     (sur l'accueil, le champ est focalisé par js/accueil.js) */
  $$("[data-recherche]").forEach((btn) =>
    btn.addEventListener("click", () => {
      if (!$("#champ-recherche")) {
        window.location.href = "catalogue.html";
      }
    })
  );

  /* ---------- Navigation par rôle, compte et déconnexion ---------- */
  appliquerNavigation();
  installerMenuCompte();
  installerDeconnexionGlobale();
  etiqueterTableaux();

  /* Basculer un produit en favori (délégation : cartes + fiche). */
  document.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-basculer-favori]");
    if (!bouton) return;
    const id = Number(bouton.dataset.basculerFavori);
    const ajoute = Favoris.basculer(id);
    majEtatFavori(id, ajoute);
  });

  /* Mise à jour du badge à chaque modification des favoris */
  document.addEventListener("favoris:maj", majBadgeFavoris);
  majBadgeFavoris();

  /* Images de secours déjà présentes dans le HTML statique */
  installerSecoursImages();
}

/* ---------- 12. Catalogue actif (améliorations administration) ---------- */

/**
 * Renvoie le catalogue courant : celui modifié depuis
 * l'administration (localStorage) si besoin, sinon le catalogue
 * de base de js/data.js.
 * INTEGRATION BACK-END : listeProduits() deviendra un simple
 * fetch("api/produits.php") une fois le PHP branché.
 */
function listeProduits() {
  try {
    const modifie = JSON.parse(localStorage.getItem(CLE_CATALOGUE) || "null");
    if (Array.isArray(modifie) && modifie.length > 0) return modifie;
  } catch {
    /* Catalogue modifié illisible : retour au catalogue de base */
  }
  return typeof PRODUITS !== "undefined" ? PRODUITS : [];
}

/* ---------- 13. Commandes stockées ---------- */

function commandesStockees() {
  try {
    const commandes = JSON.parse(
      localStorage.getItem(CLE_COMMANDES) || "[]"
    );
    return Array.isArray(commandes) ? commandes : [];
  } catch {
    return [];
  }
}

function trouverCommande(reference) {
  return (
    commandesStockees().find((c) => c && c.reference === reference) || null
  );
}

function majCommande(reference, modifications) {
  const commandes = commandesStockees();
  const index = commandes.findIndex((c) => c && c.reference === reference);
  if (index === -1) return null;
  commandes[index] = { ...commandes[index], ...modifications };
  localStorage.setItem(CLE_COMMANDES, JSON.stringify(commandes));
  return commandes[index];
}

/* ---------- 14. Statuts de commande (cycle F-06 → F-09) ---------- */

const LIBELLES_STATUT = {
  en_attente: "En attente",
  en_cours: "En cours",
  livree: "Livrée",
  annulee: "Annulée",
};

/** Normalise le statut (accepte le code ou l'ancien libellé). */
function codeStatut(statut) {
  const valeur = String(statut || "").toLowerCase();
  if (valeur.includes("cours")) return "en_cours";
  if (valeur.includes("annul")) return "annulee";
  if (valeur.includes("livr")) return "livree";
  return "en_attente";
}

function libelleStatut(statut) {
  return LIBELLES_STATUT[codeStatut(statut)];
}

function classeStatut(statut) {
  return {
    en_attente: "statut--attente",
    en_cours: "statut--cours",
    livree: "statut--livree",
    annulee: "statut--annulee",
  }[codeStatut(statut)];
}

function chipStatutHTML(statut) {
  return `<span class="statut-chip ${classeStatut(statut)}">${libelleStatut(
    statut
  )}</span>`;
}

/* ---------- 15. Session client (simulée, remplacée par PHP) ---------- */

const Session = {
  lire() {
    try {
      return JSON.parse(localStorage.getItem(CLE_SESSION) || "null");
    } catch {
      return null;
    }
  },

  role() {
    const session = this.lire();
    if (!session) return null;
    return session.role || "client";
  },

  estConnecte() {
    return Boolean(this.lire());
  },

  connecter(utilisateur) {
    const session = {
      id: utilisateur.id,
      role: utilisateur.role || "client",
      livreurId: utilisateur.livreurId || null,
      nomComplet: utilisateur.nomComplet,
      email: utilisateur.email,
      contact: utilisateur.contact,
      localisation: utilisateur.localisation,
      dateNaissance: utilisateur.dateNaissance,
    };
    localStorage.setItem(CLE_SESSION, JSON.stringify(session));
    return session;
  },

  deconnexion(retourA = "index.html") {
    localStorage.removeItem(CLE_SESSION);
    Toast.afficher("Vous êtes déconnecté(e). À bientôt !", "info");
    window.location.href = retourA;
  },
};

/*
 * Garde d'accès par rôle.
 * TODO BACK-END PHP : remplacer par un contrôle serveur
 * (session_start(); if ($_SESSION['role'] !== 'admin') { header('Location: connexion.php'); }).
 */
function exigerRole(roleAttendu) {
  const session = Session.lire();
  if (!session || (roleAttendu && (session.role || "client") !== roleAttendu)) {
    const page = location.pathname.split("/").pop() || "index.html";
    const retour = encodeURIComponent(page + location.search);
    /* Session existante mais mauvais rôle : on invite à changer de compte. */
    const changer = session ? "&switch=1" : "";
    window.location.replace(
      `connexion.html?role=${encodeURIComponent(
        roleAttendu || ""
      )}&retour=${retour}${changer}`
    );
    return null;
  }
  return session;
}

/** Vérifie qu'une URL de retour reste interne au site (anti open-redirect). */
function urlRetourSure(defaut = "index.html") {
  const brut = new URLSearchParams(location.search).get("retour");
  if (!brut) return defaut;
  try {
    const url = new URL(brut, location.href);
    if (url.origin !== location.origin) return defaut;
    const page = url.pathname.split("/").pop();
    if (!page || !/^[a-z0-9-]+\.html$/i.test(page)) return defaut;
    return page + url.search + url.hash;
  } catch {
    return defaut;
  }
}

/* ---------- 16. Dates localisées ---------- */

function dateLongue(iso) {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

function dateHeureLongue(iso) {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

/* Tiroir : repeindre à chaque changement du panier */
document.addEventListener("panier:maj", () => TiroirPanier.peindre());
