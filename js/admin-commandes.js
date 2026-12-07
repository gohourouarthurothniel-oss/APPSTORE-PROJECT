/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/admin-commandes.js
   PAGE    : admin-commandes.html   (F-11 : validation, attribution)
   LOGIQUE : - valider une commande → statut en_cours + livreur attribué
             - annuler une commande → statut annulee + stock rétabli
             (la décrémentation de stock est simulée localement sur
             catalogueLocal ; le Back-end la fera en transaction MySQL)
   ============================================================= */

"use strict";

let referenceEnCours = null;

/* ---------- Helpers stock local ---------- */

function catalogueLocal() {
  try {
    return JSON.parse(localStorage.getItem(CLE_CATALOGUE) || "null") || null;
  } catch {
    return null;
  }
}

function ajusterStock(idProduit, delta) {
  const stockDistance = catalogueLocal();
  if (!stockDistance) return; /* catalogue non modifié : rien à faire */
  const produit = stockDistance.find((p) => p.id === idProduit);
  if (!produit) return;
  produit.stock = Math.max(0, produit.stock + delta);
  ecrireLocal(stockDistance);
}

function ecrireLocal(cat) {
  localStorage.setItem(CLE_CATALOGUE, JSON.stringify(cat));
}

/* ---------- Filtres ---------- */

function peindreChips() {
  const courant = $("[data-chips-admin] [aria-pressed=\"true\"]")?.dataset.statut || "tous";
  const options = [
    { code: "tous", label: "Toutes" },
    { code: "en_attente", label: "En attente" },
    { code: "en_cours", label: "En cours" },
    { code: "livree", label: "Livrées" },
    { code: "annulee", label: "Annulées" },
  ];
  $("[data-chips-admin]").innerHTML = options
    .map(
      (option) =>
        `<button class="chip" type="button" data-statut="${option.code}" aria-pressed="${courant === option.code}">${option.label}</button>`
    )
    .join("");
}

/* ---------- Liste ---------- */

function peindreListe() {
  const filtre = $("[data-chips-admin] [aria-pressed=\"true\"]")?.dataset.statut || "tous";
  const livreurs = DonneesDemo.livreursStockes();

  let commandes = [...commandesStockees()].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  );
  if (filtre !== "tous") {
    commandes = commandes.filter((c) => codeStatut(c.statut) === filtre);
  }

  $("#compte-admin-commandes").textContent =
    commandes.length === 0
      ? "Aucune commande pour ce filtre."
      : `${commandes.length} commande(s) à consulter.`;

  $("#liste-admin-commandes").innerHTML = commandes
    .map((commande) => {
      const code = codeStatut(commande.statut);
      const livreur = livreurs.find((l) => l.id === commande.idLivreur);

      return `
      <article class="cart-summary" style="position:static;align-content:start;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:var(--sp-3);justify-content:space-between;">
          <div>
            <span style="font-size:.75rem;color:var(--clr-muted);">
              ${dateHeureLongue(commande.date)}
            </span>
            <h2 style="font-family:var(--font-display);font-size:1.05rem;">
              Réf. <span class="num">${echapperHTML(commande.reference)}</span>
              · ${echapperHTML(commande.client.nomComplet)}
            </h2>
            <p style="font-size:.85rem;color:var(--clr-muted);">
              Adresse : ${echapperHTML(commande.client.adresseLivraison)},
              ${echapperHTML(commande.client.ville)} · ${echapperHTML(commande.client.contact)}
            </p>
          </div>
          ${chipStatutHTML(commande.statut)}
        </div>

        <ul class="recap__lines" style="margin-block:var(--sp-2);">
          ${commande.lignesCommande
            .map(
              (ligne) =>
                `<li class="recap__line"><span>${ligne.quantite} × ${echapperHTML(
                  ligne.nomProduit
                )}</span><span class="num">${formatFCFA(ligne.prixTotalLigne)}</span></li>`
            )
            .join("")}
        </ul>

        <div class="summary-row">
          <span>Livreur</span>
          <span>${livreur ? echapperHTML(livreur.nomComplet) : "—"}</span>
        </div>
        <div class="summary-row summary-row--total">
          <span>Total à encaisser</span>
          <span class="num">${formatFCFA(commande.prixTotal)}</span>
        </div>

        ${
          code === "en_attente"
            ? `<div class="form-actions" style="margin-top:var(--sp-2);">
                 <button class="btn btn--primary" type="button" data-valider="${commande.reference}">Valider et attribuer un livreur</button>
                 <button class="btn btn--danger" type="button" data-annuler="${commande.reference}">Annuler</button>
               </div>`
            : ""
        }
        ${
          code === "en_cours"
            ? `<div class="form-actions" style="margin-top:var(--sp-2);">
                 <a class="btn btn--outline" href="livreur-livraison.html?id=${encodeURIComponent(commande.reference)}">Vue livreur</a>
                 <button class="btn btn--danger" type="button" data-annuler="${commande.reference}">Annuler la commande</button>
               </div>`
            : ""
        }
      </article>`;
    })
    .join("");

  $("#admin-commandes-vide").hidden = commandes.length > 0;
}

/* ---------- Actions (valider / attribuer / annuler) ---------- */

function installerActions() {
  const liste = $("#liste-admin-commandes");

  liste.addEventListener("click", (evenement) => {
    const boutonValider = evenement.target.closest("[data-valider]");
    const boutonAnnuler = evenement.target.closest("[data-annuler]");
    if (!boutonValider && !boutonAnnuler) return;

    const reference = boutonValider
      ? boutonValider.dataset.valider
      : boutonAnnuler.dataset.annuler;
    const commande = trouverCommande(reference);
    if (!commande) return;

    if (boutonValider) {
      ouvrirDialogAttribution(commande);
      return;
    }

    confirmerAction(
      "Annuler cette commande ?",
      `La commande ${commande.reference} passera au statut « Annulée » et le stock des produits sera rétabli.`,
      () => {
        const maj = majCommande(reference, { statut: "annulee", idLivreur: null });
        if (maj) {
          maj.lignesCommande.forEach((ligne) =>
            ajusterStock(ligne.idProduit, +ligne.quantite)
          );
        }
        Toast.afficher(`Commande ${reference} annulée, stock rétabli.`, "info");
        peindreListe();
      }
    );
  });

  $("[data-chips-admin]").addEventListener("click", (evenement) => {
    const chip = evenement.target.closest("[data-statut]");
    if (!chip) return;
    majChipsActifs("[data-chips-admin]", chip.dataset.statut);
    peindreListe();
  });

  $("#liste-livreurs-dispo").addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-affecter]");
    if (!bouton || bouton.disabled) return;
    attribuerLivreur(Number(bouton.dataset.affecter));
  });
}

function coursesEnCours(idLivreur) {
  return commandesStockees().filter(
    (commande) =>
      commande.idLivreur === idLivreur && codeStatut(commande.statut) === "en_cours"
  ).length;
}

function ouvrirDialogAttribution(commande) {
  referenceEnCours = commande.reference;
  const livreurs = DonneesDemo.livreursStockes();

  $("#dialog-livreur-texte").textContent =
    `Commande ${commande.reference} — ${commande.client.nomComplet}, ` +
    `total ${formatFCFA(commande.prixTotal)} à encaisser à la livraison.`;

  $("#liste-livreurs-dispo").innerHTML = livreurs
    .map((livreur) => {
      const enCours = coursesEnCours(livreur.id);
      const disponible = livreur.actif && enCours < 3;
      return `<article class="livreur-card${disponible ? "" : " livreur-card--indisponible"}">
        <div class="livreur-card__head">
          <div>
            <strong>${echapperHTML(livreur.nomComplet)}</strong>
            <span>${echapperHTML(livreur.localisation)}</span>
          </div>
          <span class="statut-chip ${
            disponible ? "statut--livree" : "statut--annulee"
          }">${disponible ? "Disponible" : "Indisponible"}</span>
        </div>
        <p class="livreur-card__meta">
          ${enCours} course${enCours > 1 ? "s" : ""} en cours · ${echapperHTML(
            livreur.contact
          )}
        </p>
        <button class="btn btn--primary btn--block" type="button"
                data-affecter="${livreur.id}" ${disponible ? "" : "disabled"}>
          Affecter cette commande
        </button>
      </article>`;
    })
    .join("");

  const dialogue = $("#dialog-livreur");
  dialogue.showModal();
  $("[data-affecter]:not([disabled])", dialogue)?.focus();
}

function attribuerLivreur(idLivreur) {
  const maj = majCommande(referenceEnCours, {
    statut: "en_cours",
    idLivreur,
  });
  if (!maj) return;
  maj.lignesCommande.forEach((ligne) =>
    ajusterStock(ligne.idProduit, -ligne.quantite)
  );
  $("#dialog-livreur").close();
  Toast.afficher(
    `Commande ${maj.reference} validée et attribuée à ${
      DonneesDemo.livreursStockes().find((l) => l.id === idLivreur)?.nomComplet ??
      "un livreur"
    }.`,
    "success"
  );
  peindreListe();
}

/* ---------- Initialisation ---------- */

function initAdminCommandes() {
  // TODO BACK-END PHP : page réservée au rôle admin (session serveur).
  if (!exigerRole("admin")) return;
  initUI();
  DonneesDemo.amorcer();
  peindreChips();
  peindreListe();
  installerActions();

  $("[data-fermer-dialog]").addEventListener("click", () =>
    $("#dialog-livreur").close()
  );
}

document.addEventListener("DOMContentLoaded", initAdminCommandes);
