/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/suivi-commande.js
   PAGE    : suivi-commande.html?id=…   (F-08 suivi / F-09 annulation)
   ============================================================= */

"use strict";

const ETAPES_SUIVI = [
  {
    code: "en_attente",
    titre: "Commande enregistrée",
    desc: "Votre commande est enregistrée et attend sa validation par la boutique.",
  },
  {
    code: "en_cours",
    titre: "Livraison en cours",
    desc: "Un livreur a été affecté et prendra contact avec vous avant de passer.",
  },
  {
    code: "livree",
    titre: "Commande livrée",
    desc: "Commande remise au client et réglée à la livraison. Merci de votre confiance !",
  },
];

let commandeSuivie = null;

/* ---------- Timeline ---------- */

function etapesTimeline(statut) {
  const code = codeStatut(statut);

  if (code === "annulee") {
    return ETAPES_SUIVI.map((etape) => ({ ...etape, etat: "fait" }));
  }

  const indexCourant = ETAPES_SUIVI.findIndex(
    (etape) => etape.code === code
  );

  return ETAPES_SUIVI.map((etape, index) => ({
    ...etape,
    etat:
      index < indexCourant
        ? "fait"
        : index === indexCourant
          ? "actuel"
          : "futur",
  }));
}

function timelineHTML(commande) {
  const etapes = etapesTimeline(commande.statut);
  return `
    <ol class="timeline">
      ${etapes
        .map(
          (etape) => `
        <li class="timeline__etape--${etape.etat}">
          <span class="timeline__point">
            ${
              etape.etat === "fait"
                ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`
                : `<span aria-hidden="true">·</span>`
            }
          </span>
          <div>
            <p class="timeline__titre">${etape.titre}</p>
            <p class="timeline__desc">${etape.desc}</p>
          </div>
        </li>`
        )
        .join("")}
    </ol>`;
}

/* ---------- Rendu complet ---------- */

function peindreSuivi() {
  const conteneur = $("#detail-suivi");
  const code = codeStatut(commandeSuivie.statut);

  $("#titre-suivi").textContent = `Commande ${commandeSuivie.reference}`;
  $("#sous-titre-suivi").textContent = `Passée le ${dateLongue(
    commandeSuivie.date
  )}`;

  const livreur = DonneesDemo.livreursStockes().find(
    (l) => l.id === commandeSuivie.idLivreur
  );

  conteneur.innerHTML = `
    <div>
      <article class="form-card">
        <div style="display:flex;flex-wrap:wrap;gap:var(--sp-3);align-items:center;justify-content:space-between;">
          <h2>Avancement</h2>
          ${chipStatutHTML(commandeSuivie.statut)}
        </div>

        ${
          code === "annulee"
            ? `<div class="notice notice--warning">
                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none;margin-top:2px;"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
                 <span>Cette commande a été annulée. Le stock des produits a été rétabli (règle du cahier des charges).</span>
               </div>`
            : timelineHTML(commandeSuivie)
        }
      </article>

      <article class="form-card" style="margin-top:var(--sp-5);">
        <h2>Livraison</h2>
        <dl style="display:grid;gap:var(--sp-2);font-size:.92rem;">
          <div style="display:flex;justify-content:space-between;gap:var(--sp-4);">
            <dt style="color:var(--clr-muted);">Destinataire</dt>
            <dd style="margin:0;font-weight:600;text-align:right;">${echapperHTML(
              commandeSuivie.client.nomComplet
            )}</dd>
          </div>
          <div style="display:flex;justify-content:space-between;gap:var(--sp-4);">
            <dt style="color:var(--clr-muted);">Adresse</dt>
            <dd style="margin:0;text-align:right;">${echapperHTML(
              commandeSuivie.client.adresseLivraison
            )}, ${echapperHTML(commandeSuivie.client.ville)}</dd>
          </div>
          <div style="display:flex;justify-content:space-between;gap:var(--sp-4);">
            <dt style="color:var(--clr-muted);">Contact</dt>
            <dd style="margin:0;font-weight:600;text-align:right;">${echapperHTML(
              commandeSuivie.client.contact
            )}</dd>
          </div>
          <div style="display:flex;justify-content:space-between;gap:var(--sp-4);">
            <dt style="color:var(--clr-muted);">Livreur attribué</dt>
            <dd style="margin:0;font-weight:600;text-align:right;">${
              livreur ? echapperHTML(livreur.nomComplet) : "En cours d'attribution"
            }</dd>
          </div>
        </dl>

        ${
          code === "en_attente"
            ? `<button class="btn btn--danger" type="button" id="btn-annuler" style="margin-top:var(--sp-4);">Annuler la commande</button>
               <p style="font-size:.78rem;color:var(--clr-muted);margin-top:var(--sp-2);">
                 Possible tant que la commande est « En attente » (exigence F-09).
               </p>`
            : ""
        }
      </article>
    </div>

    <aside class="cart-summary" style="position:static;">
      <h2 style="font-family:var(--font-display);font-size:1.05rem;">Articles</h2>
      <ul class="recap__lines">
        ${commandeSuivie.lignesCommande
          .map(
            (ligne) => `
          <li class="recap__line">
            <span>${ligne.quantite} × ${echapperHTML(ligne.nomProduit)}</span>
            <span class="num">${formatFCFA(ligne.prixTotalLigne)}</span>
          </li>`
          )
          .join("")}
      </ul>
      <div class="summary-row">
        <span>Paiement</span>
        <span>À la livraison</span>
      </div>
      <div class="summary-row summary-row--total">
        <span>Total ${code === "livree" ? "payé" : "à payer"}</span>
        <span class="num">${formatFCFA(commandeSuivie.prixTotal)}</span>
      </div>
      <a class="btn btn--outline btn--block" href="catalogue.html">Faire une nouvelle commande</a>
    </aside>`;

  installerSecoursImages(conteneur);

  $("#btn-annuler")?.addEventListener("click", () => {
    confirmerAction(
      "Annuler cette commande ?",
      "La commande repassera au statut « Annulée » et ne pourra pas être réactivée. Le stock sera rétabli.",
      () => {
        commandeSuivie = majCommande(commandeSuivie.reference, {
          statut: "annulee",
        });
        Toast.afficher("Commande annulée.", "info");
        peindreSuivi();
      }
    );
  });
}

/* ---------- Initialisation ---------- */

function initSuivi() {
  initUI();
  DonneesDemo.amorcer();

  const reference = new URLSearchParams(location.search).get("id");
  commandeSuivie = trouverCommande(reference);

  if (!commandeSuivie) {
    $("#detail-suivi").hidden = true;
    $("#suivi-vide").hidden = false;
    return;
  }

  peindreSuivi();
}

document.addEventListener("DOMContentLoaded", initSuivi);
