/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/panier.js
   PAGE    : panier.php   (Panier dédié, exigence F-05)
   RÔLE    : modification des quantités, suppression d'articles,
             calcul du total — synchronisé avec localStorage et
             les produits chargés depuis MySQL (window.PRODUITS_BDD).
   ============================================================= */

"use strict";

/* ---------- Rendu de la liste ---------- */

function peindreListe() {
  const liste = $("#liste-panier");
  const vuePanier = $("#vue-panier");
  const panierVide = $("#panier-vide");
  const comptePanier = $("#compte-panier");

  if (!liste) return;

  const lignes = Panier.lignes();

  if (vuePanier) vuePanier.hidden = lignes.length === 0;
  if (panierVide) panierVide.hidden = lignes.length > 0;
  if (comptePanier) {
    comptePanier.textContent =
      lignes.length === 0
        ? ""
        : `${Panier.nombreArticles()} article(s)`;
  }

  liste.innerHTML = lignes
    .map(({ produit, qte }) => {
      const stockMax = Number(produit.stock ?? 0);
      const prixUnitaire = Number(produit.prix ?? 0);
      const estMax = qte >= stockMax;

      return `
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
        <p class="cart-line__price num">${formatFCFA(prixUnitaire)} l'unité</p>

        <div style="display:flex;align-items:center;gap:var(--sp-2);margin-top:var(--sp-2);">
          <div class="qty" role="group" aria-label="Quantité de ${echapperHTML(
        produit.nom
      )}">
            <button class="qty__btn" type="button" data-changer-qte="-1" data-id="${echapperHTML(produit.id)
        }" aria-label="Diminuer la quantité" ${qte <= 1 ? "disabled" : ""
        }>−</button>
            <output class="qty__val num" aria-live="polite">${qte}</output>
            <button class="qty__btn" type="button" data-changer-qte="1" data-id="${echapperHTML(produit.id)
        }" aria-label="Augmenter la quantité" ${estMax ? "disabled" : ""
        }>+</button>
          </div>
          ${estMax
          ? `<span style="font-size:.75rem;color:var(--clr-muted);">Stock max</span>`
          : ""
        }
        </div>
      </div>

      <div class="cart-line__right">
        <span class="cart-line__total num">${formatFCFA(
          prixUnitaire * qte
        )}</span>
        <button class="line-remove" type="button" data-retirer-ligne="${echapperHTML(produit.id)
        }" aria-label="Supprimer ${echapperHTML(produit.nom)} du panier">
          Supprimer
        </button>
      </div>
    </li>`;
    })
    .join("");

  installerSecoursImages(liste);
  peindreRecap();
}

/* ---------- Récapitulatif ---------- */

function peindreRecap() {
  const recap = $("#recap-panier");
  if (!recap) return;

  const sousTotal = Panier.sousTotal();

  recap.innerHTML = `
    <h2 style="font-family:var(--font-display);font-size:1.1rem;">Récapitulatif</h2>
    <div class="summary-row">
      <span>Articles</span>
      <strong class="num">${Panier.nombreArticles()}</strong>
    </div>
    <div class="summary-row">
      <span>Sous-total</span>
      <span class="num">${formatFCFA(sousTotal)}</span>
    </div>
    <div class="summary-row">
      <span>Frais de livraison</span>
      <span>Payés à la réception</span>
    </div>
    <div class="summary-row summary-row--total">
      <span>Total à payer</span>
      <span class="num">${formatFCFA(sousTotal)}</span>
    </div>
    <a class="btn btn--primary btn--block" href="commande.php">Passer la commande</a>
    <p style="font-size:.78rem;color:var(--clr-muted);text-align:center;">
      Paiement en espèces à la réception · Annulation possible tant que la commande est en attente
    </p>`;
}

/* ---------- Interactions ---------- */

function installerInteractions() {
  const liste = $("#liste-panier");
  if (!liste) return;

  liste.addEventListener("click", (evenement) => {
    const boutonQte = evenement.target.closest("[data-changer-qte]");
    if (boutonQte && !boutonQte.disabled) {
      const id = Number(boutonQte.dataset.id);
      const delta = Number(boutonQte.dataset.changerQte);
      const ligne = Panier.lire().find((l) => l.id === id);
      if (ligne) Panier.definirQte(id, ligne.qte + delta);
      return;
    }

    const boutonRetirer = evenement.target.closest("[data-retirer-ligne]");
    if (!boutonRetirer) return;

    const id = Number(boutonRetirer.dataset.retirerLigne);
    const produit = trouverProduit(id);
    const ligneRetiree = Panier.retirer(id);
    if (!ligneRetiree) return;

    Toast.afficher(
      `${produit?.nom ?? "Article"} supprimé du panier.`,
      "info",
      5200
    );

    const toast = $("#zone-toasts")?.lastElementChild;
    if (toast) {
      const boutonAnnuler = document.createElement("button");
      boutonAnnuler.type = "button";
      boutonAnnuler.textContent = "Annuler";
      boutonAnnuler.className = "line-remove";
      boutonAnnuler.style.color = "#7dd3fc";
      boutonAnnuler.addEventListener("click", () => {
        Panier.ajouter(id, ligneRetiree.qte);
        toast.remove();
      });
      toast.appendChild(boutonAnnuler);
    }
  });
}

/* ---------- Initialisation ---------- */

function initPanierPage() {
  if (typeof initUI === "function") initUI();
  peindreListe();
  installerInteractions();

  document.addEventListener("panier:maj", () => {
    if ($("#vue-panier")) peindreListe();
  });
}

document.addEventListener("DOMContentLoaded", initPanierPage);