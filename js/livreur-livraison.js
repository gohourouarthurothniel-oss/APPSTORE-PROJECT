/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/livreur-livraison.js
   PAGE    : livreur-livraison.html?id=…   (F-13 : livraison)
   RÔLE    : fiche de livraison du livreur, passage au statut
             « Livrée » après remise et encaissement du montant.
   ============================================================= */

"use strict";

let livraisonCourante = null;

/* ---------- Rendu ---------- */

function peindreLivraison() {
  const conteneur = $("#detail-livraison");
  const code = codeStatut(livraisonCourante.statut);

  $("#titre-livraison").textContent = `Livraison ${livraisonCourante.reference}`;
  $("#sous-titre-livraison").textContent = `Commande du ${dateLongue(
    livraisonCourante.date
  )}`;

  conteneur.innerHTML = `
    <div>
      <article class="form-card">
        <div style="display:flex;flex-wrap:wrap;gap:var(--sp-3);align-items:center;justify-content:space-between;">
          <h2>Client et adresse</h2>
          ${chipStatutHTML(livraisonCourante.statut)}
        </div>
        <dl style="display:grid;gap:var(--sp-2);font-size:.92rem;">
          <div style="display:flex;justify-content:space-between;gap:var(--sp-4);">
            <dt style="color:var(--clr-muted);">Destinataire</dt>
            <dd style="margin:0;font-weight:600;text-align:right;">${echapperHTML(
              livraisonCourante.client.nomComplet
            )}</dd>
          </div>
          <div style="display:flex;justify-content:space-between;gap:var(--sp-4);">
            <dt style="color:var(--clr-muted);">Adresse</dt>
            <dd style="margin:0;text-align:right;">${echapperHTML(
              livraisonCourante.client.adresseLivraison
            )}, ${echapperHTML(livraisonCourante.client.ville)}</dd>
          </div>
          <div style="display:flex;justify-content:space-between;gap:var(--sp-4);">
            <dt style="color:var(--clr-muted);">Contact</dt>
            <dd style="margin:0;text-align:right;">
              <a href="tel:${echapperHTML(
                livraisonCourante.client.contact.replace(/\s/g, "")
              )}" style="color:var(--clr-primary);font-weight:600;">
                ${echapperHTML(livraisonCourante.client.contact)}
              </a>
            </dd>
          </div>
        </dl>
        <div class="notice notice--info" style="margin-top:var(--sp-3);">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none;margin-top:2px;"><title>Conseil</title><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          <span>Appelez le client avant de partir, puis remettez les articles
          et encaissez le montant exact en espèces.</span>
        </div>
      </article>

      <article class="form-card" style="margin-top:var(--sp-5);">
        <h2>Articles à remettre</h2>
        <ul class="recap__lines">
          ${livraisonCourante.lignesCommande
            .map(
              (ligne) => `
            <li class="recap__line">
              <span>${ligne.quantite} × ${echapperHTML(ligne.nomProduit)}</span>
              <span class="num">${formatFCFA(ligne.prixTotalLigne)}</span>
            </li>`
            )
            .join("")}
        </ul>
      </article>
    </div>

    <aside class="cart-summary" style="position:static;">
      <h2 style="font-family:var(--font-display);font-size:1.05rem;">Encaissement</h2>
      <div class="summary-row">
        <span>Livraison</span>
        <span>Réglée à la réception</span>
      </div>
      <div class="summary-row summary-row--total">
        <span>${
          code === "livree" ? "Montant encaissé" : "À encaisser"
        }</span>
        <span class="num" style="color:var(--clr-success);">${formatFCFA(
          livraisonCourante.prixTotal
        )}</span>
      </div>

      ${
        code === "livree"
          ? `<div class="notice notice--info" style="margin-top:var(--sp-2);">
               <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;margin-top:2px;"><path d="M20 6 9 17l-5-5"/></svg>
               <span>Livraison terminée. Le client est notifié côté espace client.</span>
             </div>`
          : `<button class="btn btn--primary btn--block" type="button" id="btn-livree">Marquer comme livrée</button>
             <p style="font-size:.78rem;color:var(--clr-muted);text-align:center;">
               À faire uniquement après remise des articles et encaissement.
             </p>`
      }
    </aside>`;

  installerSecoursImages(conteneur);

  $("#btn-livree")?.addEventListener("click", () => {
    confirmerAction(
      "Marquer la livraison comme livrée ?",
      `Confirmez que vous avez remis les ${livraisonCourante.lignesCommande
        .reduce((total, l) => total + l.quantite, 0)
        } article(s) et encaissé ${formatFCFA(livraisonCourante.prixTotal)}.`,
      () => {
        livraisonCourante = majCommande(livraisonCourante.reference, {
          statut: "livree",
        });
        Toast.afficher(
          `Livraison terminée : ${formatFCFA(livraisonCourante.prixTotal)} encaissés.`,
          "success"
        );
        peindreLivraison();
      }
    );
  });
}

/* ---------- Initialisation ---------- */

function initLivraison() {
  // TODO BACK-END PHP : espace réservé au rôle livreur (session serveur).
  if (!exigerRole("livreur")) return;
  initUI();
  DonneesDemo.amorcer();

  const reference = new URLSearchParams(location.search).get("id");
  livraisonCourante = trouverCommande(reference);

  if (!livraisonCourante) {
    $("#detail-livraison").hidden = true;
    $("#livraison-vide").hidden = false;
    return;
  }

  peindreLivraison();
}

document.addEventListener("DOMContentLoaded", initLivraison);
