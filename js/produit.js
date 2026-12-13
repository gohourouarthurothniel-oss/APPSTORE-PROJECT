/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/produit.js
   PAGE    : produit.php   (Fiche produit synchronisée MySQL)
   ============================================================= */

"use strict";

const qsProduit = (sel, root = document) => root.querySelector(sel);

function formaterPrixProduit(montant) {
  const val = Number(montant ?? 0);
  if (typeof formatFCFA === "function") return formatFCFA(val);
  if (typeof formaterPrix === "function") return formaterPrix(val);
  return `${val.toLocaleString("fr-FR")} F CFA`;
}

function echapperProduit(str) {
  if (typeof echapperHTML === "function") return echapperHTML(str);
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function rendreProduitIntrouvable() {
  const fiche = qsProduit("#fiche-produit");
  const similaires = qsProduit("#similaires");
  if (similaires) similaires.hidden = true;
  if (!fiche) return;

  fiche.innerHTML = `
    <div class="empty-state" style="background:var(--clr-surface);border-radius:var(--radius-lg);padding:var(--sp-8);text-align:center;">
      <h2>Produit introuvable</h2>
      <p style="color:var(--clr-muted);margin:var(--sp-3) 0 var(--sp-5);">
        Ce produit n'existe pas ou a été retiré du catalogue. Revenez au catalogue pour découvrir nos produits disponibles.
      </p>
      <a class="btn btn--primary" href="catalogue.php">Retour au catalogue</a>
    </div>`;
}

function rendreFicheProduit(p) {
  const fiche = qsProduit("#fiche-produit");
  if (!fiche || !p) {
    rendreProduitIntrouvable();
    return;
  }

  const id = Number(p.id ?? p.id_produit ?? 0);
  const nom = String(p.nom ?? p.nom_produit ?? "Produit");
  const categorie = String(p.categorie ?? "Général");
  const description = String(p.description ?? "Description détaillée disponible en boutique.");
  const prix = Number(p.prix ?? p.prixUnitaire ?? p.prix_unitaire ?? 0);
  const stock = Number(p.stock ?? p.quantiteStock ?? p.quantite_stock ?? 0);
  const image = String(p.image ?? p.imageUrl ?? p.image_url ?? "");
  const indisponible = stock <= 0 || Number(p.actif ?? 1) === 0;

  const titreH1 = qsProduit("#titre-produit");
  const filCat = qsProduit("#fil-categorie");
  if (titreH1) titreH1.textContent = nom;
  if (filCat) filCat.textContent = categorie;
  document.title = `${nom} — APPSTORE`;

  const visuelHtml = image
    ? `<img src="${echapperProduit(image)}" alt="${echapperProduit(nom)}" style="width:100%;height:100%;object-fit:cover;border-radius:var(--radius-md);">`
    : `<div class="pdp__placeholder" aria-hidden="true">${echapperProduit(nom.slice(0, 2).toUpperCase())}</div>`;

  const badgeStockHtml = indisponible
    ? `<span class="badge-stock badge-stock--rupture">Rupture de stock</span>`
    : stock <= 5
      ? `<span class="badge-stock badge-stock--faible">Plus que ${stock} en stock</span>`
      : `<span class="badge-stock badge-stock--dispo">En stock (${stock} disponibles)</span>`;

  fiche.innerHTML = `
    <div class="pdp__media">
      ${visuelHtml}
    </div>
    <div class="pdp__body">
      <div class="pdp__meta">
        <span class="tag">${echapperProduit(categorie)}</span>
        ${badgeStockHtml}
      </div>
      <h2 class="pdp__title">${echapperProduit(nom)}</h2>
      <p class="pdp__price num">${formaterPrixProduit(prix)}</p>
      <p class="pdp__desc">${echapperProduit(description)}</p>

      <div class="pdp__actions" style="display:flex;align-items:center;gap:var(--sp-3);flex-wrap:wrap;margin-top:var(--sp-5);">
        <label class="visually-hidden" for="qte-produit">Quantité</label>
        <input id="qte-produit" type="number" min="1" max="${Math.max(1, stock)}" value="1"
               ${indisponible ? "disabled" : ""}
               style="width:84px;padding:10px 12px;border:1px solid var(--clr-border);border-radius:var(--radius-md);">
        <button class="btn btn--primary" type="button" id="btn-ajouter-pdp"
                data-ajouter-panier="${id}" ${indisponible ? "disabled" : ""}>
          ${indisponible ? "Indisponible" : "Ajouter au panier"}
        </button>
        <a class="btn btn--ghost" href="catalogue.php">Retour au catalogue</a>
      </div>
    </div>`;

  const btnAjouter = qsProduit("#btn-ajouter-pdp");
  const inputQte = qsProduit("#qte-produit");

  btnAjouter?.addEventListener("click", () => {
    const qte = Math.max(1, Math.min(stock || 1, Number(inputQte?.value || 1)));
    if (typeof ajouterAuPanier === "function") {
      ajouterAuPanier(id, qte);
    } else if (typeof Panier !== "undefined" && typeof Panier.ajouter === "function") {
      Panier.ajouter({
        id,
        nom,
        prix,
        image,
        quantite: qte,
      });
      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(`${nom} ajouté au panier.`, "success");
      }
    }
  });
}

function rendreSimilairesProduit(liste) {
  const section = qsProduit("#similaires");
  const grille = qsProduit("#grille-similaires");
  if (!section || !grille) return;

  const items = Array.isArray(liste) ? liste : [];
  if (items.length === 0) {
    section.hidden = true;
    return;
  }

  section.hidden = false;
  grille.innerHTML = items
    .map((item) => {
      const id = Number(item.id ?? item.id_produit ?? 0);
      const nom = String(item.nom ?? item.nom_produit ?? "Produit");
      const cat = String(item.categorie ?? "Général");
      const prix = Number(item.prix ?? item.prixUnitaire ?? item.prix_unitaire ?? 0);
      const img = String(item.image ?? item.imageUrl ?? item.image_url ?? "");

      return `
        <article class="product-card">
          <a class="product-card__media" href="produit.php?id=${id}">
            ${img ? `<img src="${echapperProduit(img)}" alt="${echapperProduit(nom)}" loading="lazy">` : `<div class="product-card__placeholder">${echapperProduit(nom.slice(0, 2).toUpperCase())}</div>`}
          </a>
          <div class="product-card__body">
            <span class="product-card__cat">${echapperProduit(cat)}</span>
            <h3 class="product-card__title"><a href="produit.php?id=${id}">${echapperProduit(nom)}</a></h3>
            <div class="product-card__foot">
              <strong class="num">${formaterPrixProduit(prix)}</strong>
              <a class="btn btn--ghost" href="produit.php?id=${id}">Voir</a>
            </div>
          </div>
        </article>`;
    })
    .join("");
}

async function initProduit() {
  if (typeof initUI === "function") {
    try {
      initUI();
    } catch {
      // Ne pas bloquer le rendu du produit
    }
  }

  const produitInitial = window.PRODUIT_BDD || null;
  const similairesInitials = window.PRODUITS_SIMILAIRES_BDD || [];

  if (produitInitial && produitInitial.id) {
    rendreFicheProduit(produitInitial);
    rendreSimilairesProduit(similairesInitials);
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const idParam = params.get("id");
  if (!idParam) {
    rendreProduitIntrouvable();
    return;
  }

  try {
    const res = await fetch(`api/produits.php?id=${encodeURIComponent(idParam)}`);
    const data = await res.json();
    const prod = data?.produit || data?.data || (Array.isArray(data) ? data[0] : null);
    if (prod && prod.id) {
      rendreFicheProduit(prod);
      rendreSimilairesProduit(data?.similaires || []);
    } else {
      rendreProduitIntrouvable();
    }
  } catch {
    rendreProduitIntrouvable();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initProduit);
} else {
  initProduit();
}