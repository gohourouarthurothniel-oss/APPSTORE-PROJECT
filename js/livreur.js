/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/livreur.js
   PAGE    : livreur.html   (Espace livreur — exigences F-13)
   MODE    : SIMULATION — le compteur montre les envois du livreur
             n° 1 (Bakary Koné). INTEGRATION BACK-END : session
             livreur + api/livraisons.php.
   ============================================================= */

"use strict";

const LIVREUR_DEMO_ID = 1;

/* ---------- Rendu ---------- */

function peindreLivreurs() {
  const conteneur = $("#liste-livraisons");
  const commandes = commandesStockees()
    .filter((c) => codeStatut(c.statut) === "en_cours")
    .filter((c) => c.idLivreur === LIVREUR_DEMO_ID || !c.idLivreur)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  $("#compte-livraisons").textContent =
    commandes.length === 0
      ? "Aucune livraison en attente."
      : `${commandes.length} livraison(s) à effectuer.`;

  conteneur.innerHTML = commandes
    .map(
      (commande) => `
    <article class="cart-summary" style="position:static;align-content:start;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-3);justify-content:space-between;">
        <div>
          <span style="font-size:.75rem;color:var(--clr-muted);">
            À livrer · ${dateLongue(commande.date)}
          </span>
          <h2 style="font-family:var(--font-display);font-size:1.05rem;">
            Réf. <span class="num">${echapperHTML(commande.reference)}</span>
          </h2>
        </div>
        ${chipStatutHTML(commande.statut)}
      </div>

      <div style="display:grid;gap:2px;font-size:.9rem;margin-block:var(--sp-2);">
        <p><strong>Client :</strong> ${echapperHTML(commande.client.nomComplet)}
           · ${echapperHTML(commande.client.contact)}</p>
        <p><strong>Adresse :</strong> ${echapperHTML(
          commande.client.adresseLivraison
        )}, ${echapperHTML(commande.client.ville)}</p>
        <p><strong>Encaisser :</strong>
           <strong class="num" style="color:var(--clr-success);">
             ${formatFCFA(commande.prixTotal)}
           </strong>
           (paiement à la livraison)</p>
      </div>

      <a class="btn btn--primary btn--block" href="livreur-livraison.html?id=${encodeURIComponent(
        commande.reference
      )}">Ouvrir la livraison</a>
    </article>`
    )
    .join("");

  $("#livraisons-vide").hidden = commandes.length > 0;
}

/* ---------- Initialisation ---------- */

function initLivreur() {
  // TODO BACK-END PHP : espace réservé au rôle livreur (session serveur).
  if (!exigerRole("livreur")) return;
  initUI();
  DonneesDemo.amorcer();
  peindreLivreurs();
}

document.addEventListener("DOMContentLoaded", initLivreur);
