/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/commandes.js
   PAGE    : commandes.php   (Historique + statuts — exigence F-08)
   ============================================================= */

"use strict";

function filtreActuel() {
  const active = $("[data-chips-statut] [aria-pressed=\"true\"]");
  return active ? active.dataset.statut : "tous";
}

function commandesFiltrees() {
  const statut = filtreActuel();
  const source = Array.isArray(window.COMMANDES_BDD) ? window.COMMANDES_BDD : [];

  let commandes = [...source].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  if (statut !== "tous") {
    commandes = commandes.filter((c) => codeStatut(c.statut) === statut);
  }
  return commandes;
}

function peindreChipsStatut() {
  const conteneur = $("[data-chips-statut]");
  if (!conteneur) return;

  const courant = filtreActuel();
  const options = [
    { code: "tous", label: "Toutes" },
    { code: "en_attente", label: "En attente" },
    { code: "en_cours", label: "En cours" },
    { code: "livree", label: "Livrées" },
    { code: "annulee", label: "Annulées" },
  ];

  conteneur.innerHTML = options
    .map(
      (option) =>
        `<button class="chip" type="button" data-statut="${option.code
        }" aria-pressed="${courant === option.code}">${option.label}</button>`
    )
    .join("");
}

function peindreListe() {
  const conteneur = $("#liste-commandes");
  if (!conteneur) return;

  const commandes = commandesFiltrees();

  conteneur.innerHTML = commandes
    .map(
      (commande) => `
    <article class="cart-summary" style="position:static;align-content:start;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-3);justify-content:space-between;">
        <div>
          <span style="font-size:.75rem;color:var(--clr-muted);">Commande du ${dateLongue(
        commande.date
      )}</span>
          <h2 style="font-family:var(--font-display);font-size:1.05rem;">
            Réf. <span class="num">${echapperHTML(commande.reference)}</span>
          </h2>
        </div>
        ${chipStatutHTML(commande.statut)}
      </div>

      <ul class="recap__lines" style="margin-block:var(--sp-2);">
        ${(commande.lignesCommande || [])
          .map(
            (ligne) =>
              `<li class="recap__line"><span>${ligne.quantite} × ${echapperHTML(
                ligne.nomProduit
              )}</span><span class="num">${formatFCFA(
                ligne.prixTotalLigne
              )}</span></li>`
          )
          .join("")}
      </ul>

      <div class="summary-row summary-row--total">
        <span>Total</span>
        <span class="num">${formatFCFA(commande.prixTotal)}</span>
      </div>

      <a class="btn btn--primary btn--block" href="suivi-commande.php?id=${encodeURIComponent(
            String(commande.id_commande)
          )}">Suivre cette commande</a>
    </article>`
    )
    .join("");

  const vide = $("#commandes-vide");
  const compte = $("#compte-commandes");
  if (vide) vide.hidden = commandes.length > 0;
  if (compte) {
    compte.textContent =
      commandes.length === 0
        ? "Aucune commande pour ce filtre."
        : `${commandes.length} commande(s).`;
  }
}

function initCommandesClient() {
  if (typeof initUI === "function") initUI();

  peindreChipsStatut();
  peindreListe();

  const chips = $("[data-chips-statut]");
  if (chips) {
    chips.addEventListener("click", (evenement) => {
      const chip = evenement.target.closest("[data-statut]");
      if (!chip) return;
      majChipsActifs("[data-chips-statut]", chip.dataset.statut);
      peindreListe();
    });
  }
}

document.addEventListener("DOMContentLoaded", initCommandesClient);