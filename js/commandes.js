/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/commandes.js
   PAGE    : commandes.html   (Historique + statuts — exigence F-08)
   ============================================================= */

"use strict";

/* ---------- Rendu ---------- */

function filtreActuel() {
  const active = $("[data-chips-statut] [aria-pressed=\"true\"]");
  return active ? active.dataset.statut : "tous";
}

function commandesFiltrees() {
  const statut = filtreActuel();
  const session = Session.lire();
  if (!session) return [];

  /* Filtrage strict : un client ne voit jamais les commandes d'un autre.
     TODO BACK-END PHP : WHERE commande.contact = :contact du client connecté. */
  let commandes = commandesStockees().filter(
    (c) => c.client && c.client.contact === session.contact
  );
  commandes = [...commandes].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );

  if (statut !== "tous") {
    commandes = commandes.filter((c) => codeStatut(c.statut) === statut);
  }
  return commandes;
}

function peindreChipsStatut() {
  const conteneur = $("[data-chips-statut]");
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
        `<button class="chip" type="button" data-statut="${
          option.code
        }" aria-pressed="${courant === option.code}">${option.label}</button>`
    )
    .join("");
}

function peindreListe() {
  const conteneur = $("#liste-commandes");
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
        ${commande.lignesCommande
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

      <a class="btn btn--primary btn--block" href="suivi-commande.html?id=${encodeURIComponent(
        commande.reference
      )}">Suivre cette commande</a>
    </article>`
    )
    .join("");

  $("#commandes-vide").hidden = commandes.length > 0;
  $("#compte-commandes").textContent =
    commandes.length === 0
      ? "Aucune commande pour ce filtre."
      : `${commandes.length} commande(s).`;
}

/* ---------- Initialisation ---------- */

function initCommandesClient() {
  // TODO BACK-END PHP : page réservée au client connecté.
  const session = Session.lire();
  if (!session) {
    window.location.replace(
      `connexion.html?retour=${encodeURIComponent("commandes.html")}`
    );
    return;
  }
  if (session.role === "admin") {
    window.location.replace("admin-commandes.html");
    return;
  }
  if (session.role === "livreur") {
    window.location.replace("livreur.html");
    return;
  }

  initUI();
  DonneesDemo.amorcer();

  peindreChipsStatut();
  peindreListe();

  $("[data-chips-statut]").addEventListener("click", (evenement) => {
    const chip = evenement.target.closest("[data-statut]");
    if (!chip) return;
    majChipsActifs("[data-chips-statut]", chip.dataset.statut);
    peindreListe();
  });
}

document.addEventListener("DOMContentLoaded", initCommandesClient);
