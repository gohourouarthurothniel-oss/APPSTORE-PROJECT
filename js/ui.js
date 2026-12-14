/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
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

const CATEGORIES_DEFAUT = [
  { id: "audio", label: "Audio", couleur: "#2563eb", chip: "var(--chip-paper)" },
  { id: "informatique", label: "Informatique", couleur: "#0f766e", chip: "var(--chip-paper)" },
  { id: "gaming", label: "Gaming", couleur: "#7c3aed", chip: "var(--chip-paper)" },
  { id: "accessoires", label: "Accessoires", couleur: "#d97706", chip: "var(--chip-paper)" },
];

if (typeof window.CATEGORIES === "undefined" && typeof CATEGORIES === "undefined") {
  window.CATEGORIES = CATEGORIES_DEFAUT;
}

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
  }).format(Math.round(Number(montant) || 0));
}

function $(selecteur, racine = document) {
  return racine.querySelector(selecteur);
}

function $$(selecteur, racine = document) {
  return Array.from(racine.querySelectorAll(selecteur));
}

/** Protège contre les injections HTML (failles XSS côté affichage). */
function echapperHTML(valeur) {
  return String(valeur ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/** Statuts de commande : libellés français et classes de pastille. */
const STATUTS_COMMANDE = {
  en_attente: { libelle: "En attente", classe: "badge-statut--en_attente" },
  en_cours: { libelle: "En cours", classe: "badge-statut--en_cours" },
  livree: { libelle: "Livrée", classe: "badge-statut--livree" },
  annulee: { libelle: "Annulée", classe: "badge-statut--annulee" },
};

/** Normalise un statut quelconque ("En attente", "livrée"…) en code interne. */
function codeStatut(statut) {
  const brut = String(statut ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z]+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (brut.includes("annul")) return "annulee";
  if (brut.includes("livr")) return "livree";
  if (brut.includes("cours")) return "en_cours";
  if (brut.includes("attent")) return "en_attente";
  return brut;
}

/** Libellé français d'un statut de commande. */
function libelleStatut(statut) {
  const code = codeStatut(statut);
  return STATUTS_COMMANDE[code]?.libelle ?? String(statut ?? "—");
}

/** Transforme "2026-12-14 01:51:54" (MySQL) en objet Date local. */
function versDate(valeur) {
  if (valeur instanceof Date) return valeur;
  if (typeof valeur === "number") return new Date(valeur);
  const texte = String(valeur ?? "").trim();
  if (texte === "") return new Date(NaN);
  // MySQL renvoie "AAAA-MM-JJ HH:MM:SS" : on force l'ISO pour Safari.
  const normalise = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(texte)
    ? texte.replace(" ", "T")
    : texte;
  return new Date(normalise);
}

/** "lundi 14 décembre 2026 à 01:51" — repli sur la valeur brute si invalide. */
function dateLongue(valeur) {
  const date = versDate(valeur);
  if (Number.isNaN(date.getTime())) return String(valeur ?? "—");
  const jour = date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const heure = date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${jour} à ${heure}`;
}

/** "14/12/2026" — version courte pour les tableaux. */
function dateCourte(valeur) {
  const date = versDate(valeur);
  if (Number.isNaN(date.getTime())) return String(valeur ?? "—");
  return date.toLocaleDateString("fr-FR");
}

/** Pastille colorée prête à insérer dans le DOM. */
function chipStatutHTML(statut) {
  const code = codeStatut(statut);
  const meta = STATUTS_COMMANDE[code] ?? { libelle: String(statut ?? "—"), classe: "" };
  return `<span class="badge-statut ${meta.classe}">${echapperHTML(meta.libelle)}</span>`;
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
  if (!element || typeof element.animate !== "function") return;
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

/* ---------- 3. Accès aux données du catalogue (MySQL via PHP) ---------- */

function listeProduitsCourants() {
  return Array.isArray(window.PRODUITS_BDD) ? window.PRODUITS_BDD : [];
}

function trouverProduit(id) {
  return listeProduitsCourants().find((p) => Number(p.id) === Number(id)) || null;
}

function listeCategoriesCourantes() {
  if (typeof CATEGORIES !== "undefined" && Array.isArray(CATEGORIES)) return CATEGORIES;
  if (Array.isArray(window.CATEGORIES)) return window.CATEGORIES;
  return CATEGORIES_DEFAUT;
}

function trouverCategorie(id) {
  return listeCategoriesCourantes().find((c) => c.id === id) || null;
}

function libelleCategorie(id) {
  return trouverCategorie(id)?.label ?? id;
}

function couleurCategorie(id) {
  return trouverCategorie(id)?.chip ?? trouverCategorie(id)?.couleur ?? "var(--chip-paper)";
}

function estEnRupture(produit) {
  return Number(produit?.stock ?? 0) <= 0;
}

function urlFiche(produit) {
  return `produit.php?id=${encodeURIComponent(produit.id)}`;
}

function imageProduitHTML(produit, classe = "icone-produit--card") {
  const src = String(produit?.image || "").trim();
  if (!src) {
    return `<div class="product-card__placeholder ${echapperHTML(classe)}" aria-hidden="true">${echapperHTML(
      String(produit?.nom || "?").slice(0, 1).toUpperCase()
    )}</div>`;
  }
  return `<img src="${echapperHTML(src)}" alt="${echapperHTML(
    produit.nom
  )}" width="300" height="300" loading="lazy" decoding="async" data-img-produit="1">`;
}

function installerSecoursImages() {
  /* Les images cassées sont retirées proprement par l'écouteur global ci-dessous. */
}

document.addEventListener(
  "error",
  (evenement) => {
    const img = evenement.target;
    if (!img || img.tagName !== "IMG") return;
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
    <span class="product-card__stock ${rupture ? "product-card__stock--out" : ""
    }">${rupture ? "Épuisé" : "Disponible"}</span>
    <button class="fav-btn${favori ? " fav-btn--actif" : ""}" type="button" data-basculer-favori="${echapperHTML(produit.id)
    }" aria-pressed="${favori}" aria-label="${favori ? "Retirer" : "Ajouter"
    } ${echapperHTML(produit.nom)} ${favori ? "des favoris" : "aux favoris"
    }" title="Favoris">
      ${SVG_COEUR}
    </button>
    <a class="product-card__thumb" href="${urlFiche(
      produit
    )}" style="--thumb-bg:${echapperHTML(couleurCategorie(produit.categorie))}"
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
    <button class="product-card__add" type="button" data-ajout-panier="${echapperHTML(produit.id)
    }" aria-label="Ajouter ${echapperHTML(produit.nom)} au panier" ${rupture ? "disabled" : ""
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
      (total, l) => total + Number(l.produit.prix || 0) * l.qte,
      0
    );
  },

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
    const stockMax = Number(produit.stock ?? 0);
    const nouvelleQte = Math.min(dejaAjoute + qte, stockMax);

    if (nouvelleQte === dejaAjoute) {
      Toast.afficher(
        `Stock maximum atteint : ${stockMax} unité(s) disponible(s).`,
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

  definirQte(id, qte) {
    const lignes = this.lire();
    const produit = trouverProduit(id);
    const ligne = lignes.find((l) => l.id === Number(id));
    if (!produit || !ligne) return;

    ligne.qte = Math.min(Math.max(1, Math.floor(qte)), Number(produit.stock ?? 1));
    this.ecrire(lignes);
  },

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

/* ---------- 7 bis. Favoris ---------- */

const Favoris = {
  lire() {
    try {
      const brut = JSON.parse(localStorage.getItem(CLE_FAVORIS) || "[]");
      if (!Array.isArray(brut)) return [];
      return [...new Set(brut.map(Number).filter(Number.isInteger))];
    } catch {
      return [];
    }
  },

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

const SVG_COEUR =
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;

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
        <a class="btn btn--primary btn--block" href="catalogue.php" data-fermer-tiroir>Découvrir le catalogue</a>`;
      return;
    }

    liste.innerHTML = lignes
      .map(
        ({ produit, qte }) => `
      <li class="cart-line">
        <a class="cart-line__thumb" href="${urlFiche(
          produit
        )}" style="--thumb-bg:${echapperHTML(couleurCategorie(produit.categorie))}">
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
            <button class="qty__btn" type="button" data-tiroir-qte="-1" data-id="${echapperHTML(produit.id)
          }" aria-label="Diminuer la quantité" ${qte <= 1 ? "disabled" : ""
          }>−</button>
            <output class="qty__val num" aria-live="polite">${qte}</output>
            <button class="qty__btn" type="button" data-tiroir-qte="1" data-id="${echapperHTML(produit.id)
          }" aria-label="Augmenter la quantité" ${qte >= Number(produit.stock ?? 0) ? "disabled" : ""
          }>+</button>
          </div>
        </div>
        <div class="cart-line__right">
          <span class="cart-line__total num">${formatFCFA(
            Number(produit.prix || 0) * qte
          )}</span>
          <button class="line-remove" type="button" data-retirer-panier="${echapperHTML(produit.id)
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
      <a class="btn btn--primary btn--block" href="panier.php" data-fermer-tiroir>Voir mon panier</a>
      <a class="btn btn--outline btn--block" href="commande.php" data-fermer-tiroir>Commander</a>`;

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
    $("[data-fermer-tiroir]", this.refs)?.focus();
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
        <a class="logo" href="index.php">APPSTORE<span>.</span></a>
        <ul class="drawer-nav__list" data-menu-mobile-liste></ul>
        <p style="font-size:.8rem;color:var(--clr-muted);margin-top:auto;">Paiement à la livraison<br>Prix en francs CFA (XOF)</p>
      </nav>`;
    const liste = $("[data-menu-mobile-liste]", menu);

    // Reprend les liens de la navigation de l'en-tête (variable selon le rôle).
    const liensEntete = $$(".header .nav__list a");
    for (const lien of liensEntete) {
      const href = lien.getAttribute("href");
      if (!href) continue;
      const item = document.createElement("li");
      const a = document.createElement("a");
      a.href = href;
      a.textContent = lien.textContent.trim();
      if (lien.getAttribute("aria-current")) a.setAttribute("aria-current", "page");
      item.appendChild(a);
      liste.appendChild(item);
    }

    // Accès compte / espace client, puis panier sur les pages publiques.
    const lienCompte = $("[data-lien-compte]");
    if (lienCompte) {
      const href = lienCompte.getAttribute("href") || "connexion.php";
      const item = document.createElement("li");
      const a = document.createElement("a");
      a.href = href;
      a.textContent = /profil/i.test(href)
        ? "Mon profil"
        : /admin/i.test(href)
          ? "Administration"
          : "Mon compte";
      item.appendChild(a);
      liste.appendChild(item);
    }

    if ($("[data-ouvrir-tiroir]")) {
      const item = document.createElement("li");
      const a = document.createElement("a");
      a.href = "panier.php";
      a.textContent = "Mon panier";
      item.appendChild(a);
      liste.appendChild(item);
    }

    // Déconnexion : bouton dans le tiroir, relié au bouton réel de la page.
    if ($("[data-deconnexion]")) {
      const item = document.createElement("li");
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "nav__logout";
      bouton.textContent = "Déconnexion";
      bouton.addEventListener("click", () => {
        window.location.href = "deconnexion.php";
      });
      item.appendChild(bouton);
      liste.appendChild(item);
    }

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
    $("[data-fermer-menu]", this.refs)?.focus();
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

/* ---------- 10 bis. Tableaux responsives : étiquettes de colonnes ---------- */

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
  majBadgeFavoris();

  $$("[data-ouvrir-tiroir]").forEach((btn) =>
    btn.addEventListener("click", () => TiroirPanier.ouvrir())
  );
  $$("[data-ouvrir-menu]").forEach((btn) =>
    btn.addEventListener("click", () => MenuMobile.ouvrir(btn))
  );

  // Déconnexion : bouton de l'en-tête admin / livreur (et tout autre
  // élément marqué data-deconnexion). Sans cela, le bouton ne faisait rien.
  document.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-deconnexion]");
    if (!bouton || bouton.disabled) return;
    evenement.preventDefault();
    bouton.disabled = true;
    window.location.href = "deconnexion.php";
  });

  document.addEventListener("click", (evenement) => {
    const fermerTiroir = evenement.target.closest("[data-fermer-tiroir]");
    if (fermerTiroir) TiroirPanier.fermer();

    const fermerMenu = evenement.target.closest("[data-fermer-menu]");
    if (fermerMenu) MenuMobile.fermer($("#menu-btn"));
  });

  document.addEventListener("keydown", (evenement) => {
    if (evenement.key !== "Escape") return;
    if (TiroirPanier.refs?.dataset.open === "true") TiroirPanier.fermer();
    if (MenuMobile.refs?.dataset.open === "true") MenuMobile.fermer($("#menu-btn"));
  });

  document.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-ajout-panier]");
    if (!bouton || bouton.disabled) return;
    Panier.ajouter(Number(bouton.dataset.ajoutPanier));
  });

  document.addEventListener("click", (evenement) => {
    const boutonQte = evenement.target.closest("[data-tiroir-qte]");
    if (!boutonQte || boutonQte.disabled) return;
    const id = Number(boutonQte.dataset.id);
    const delta = Number(boutonQte.dataset.tiroirQte);
    const ligne = Panier.lire().find((l) => l.id === id);
    if (ligne) Panier.definirQte(id, ligne.qte + delta);
  });

  document.addEventListener("click", (evenement) => {
    const boutonRetirer = evenement.target.closest("[data-retirer-panier]");
    if (!boutonRetirer) return;
    Panier.retirer(Number(boutonRetirer.dataset.retirerPanier));
  });

  document.addEventListener("click", (evenement) => {
    const boutonFav = evenement.target.closest("[data-basculer-favori]");
    if (!boutonFav) return;
    const id = Number(boutonFav.dataset.basculerFavori);
    const actif = Favoris.basculer(id);
    majEtatFavori(id, actif);
    majBadgeFavoris();
  });

  document.addEventListener("panier:maj", () => {
    majBadgePanier();
    if (TiroirPanier.refs?.dataset.open === "true") {
      TiroirPanier.peindre();
    }
  });
}