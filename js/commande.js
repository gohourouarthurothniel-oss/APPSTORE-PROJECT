/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/commande.js
   PAGE    : commande.html   (Validation de commande, F-06 / F-07)
   RÔLE    : - formulaire d'adresse de livraison avec validation
             - récapitulatif de la commande (prix figés à l'achat)
             - création de la commande au statut « En attente »
             POINT D'INTÉGRATION BACK-END : la fonction
             enregistrerCommande() est le seul endroit à modifier
             (remplacer la simulation localStorage par un POST
             vers api/commandes.php de vos coéquipiers).
   ============================================================= */

"use strict";

const CHAMPS = [
  { id: "nom", erreurId: "erreur-nom" },
  { id: "contact", erreurId: "erreur-contact" },
  { id: "ville", erreurId: "erreur-ville" },
  { id: "adresse", erreurId: "erreur-adresse" },
];

/* ---------- Validation des champs ---------- */

function messageErreur(champ) {
  const valeur = champ.value.trim();

  if (valeur === "") {
    return `Le champ « ${
      $("label", champ.closest(".field"))?.textContent.toLowerCase() ??
      champ.id
    } » est obligatoire. Merci de le remplir pour continuer.`;
  }

  if (champ.id === "contact") {
    const chiffres = valeur.replace(/[^\d]/g, "");
    if (chiffres.length < 8) {
      return "Numéro incomplet : saisissez au moins 8 chiffres (ex. +225 07 07 07 07 07).";
    }
  }

  return "";
}

function marquerErreur(champ, message) {
  const champDiv = champ.closest(".field");
  const texteErreur = $(`#${champDiv.querySelector(".error-msg").id}`);
  const valide = message === "";

  champ.setAttribute("aria-invalid", valide ? "false" : "true");
  champDiv.querySelector(".error-msg").textContent = message;
  champDiv.querySelector(".error-msg").dataset.show = String(!valide);
}

/* Validation au blur (la première fois), puis en temps réel */
function installerValidation() {
  const form = $("#form-commande");

  CHAMPS.forEach(({ id }) => {
    const champ = $(`#${id}`);
    champ.addEventListener("blur", () => marquerErreur(champ, messageErreur(champ)));
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") {
        marquerErreur(champ, messageErreur(champ));
      }
    });
  });

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    validerEtEnvoyer();
  });
}

function validerFormulaire() {
  let premierInvalide = null;

  CHAMPS.forEach(({ id, erreurId }) => {
    const champ = $(`#${id}`);
    const message = messageErreur(champ);
    marquerErreur(champ, message);
    if (message && !premierInvalide) premierInvalide = champ;
  });

  if (premierInvalide) {
    premierInvalide.focus();
    secouer(premierInvalide);
    return false;
  }

  return true;
}

/* ---------- Récapitulatif ---------- */

function peindreRecap() {
  const lignes = Panier.lignes();

  $("#vue-commande").hidden = lignes.length === 0;
  $("#commande-vide").hidden = lignes.length > 0;

  $("#recap-commande").innerHTML = `
    <h2 style="font-family:var(--font-display);font-size:1.1rem;">Votre commande</h2>
    <ul class="recap__lines">
      ${lignes
        .map(
          ({ produit, qte }) => `
        <li class="recap__line">
          <span>${qte} × ${echapperHTML(produit.nom)}</span>
          <span class="num">${formatFCFA(produit.prix * qte)}</span>
        </li>`
        )
        .join("")}
    </ul>
    <div class="summary-row summary-row--total">
      <span>Total</span>
      <span class="num">${formatFCFA(Panier.sousTotal())}</span>
    </div>
    <p style="font-size:.8rem;color:var(--clr-muted);">
      Les prix sont figés au moment de la commande (PRIX_UNITAIRE_ACHAT).
    </p>`;
}

/* ---------- Création de la commande (F-07) ---------- */

function genererReference() {
  const annee = new Date().getFullYear();
  const numero = Math.floor(1000 + Math.random() * 9000);
  return `AS-${annee}-${numero}`;
}

/**
 * SIMULATION — le front-end enregistre la commande localement.
 * INTEGRATION BACK-END : remplacer ce corps par :
 *   fetch("api/commandes.php", {
 *     method: "POST",
 *     headers: { "Content-Type": "application/json" },
 *     body: JSON.stringify(commande)
 *   });
 * Le Back-end doit recalculer le total côté serveur (jamais lui confier
 * celui du navigateur) et créer COMMANDE + LIGNE_COMMANDE en une
 * seule transaction, au statut « en_attente ».
 */
function enregistrerCommande(commande) {
  try {
    const commandes = JSON.parse(
      localStorage.getItem(CLE_COMMANDES) || "[]"
    );
    commandes.push(commande);
    localStorage.setItem(CLE_COMMANDES, JSON.stringify(commandes));
  } catch {
    /* Stockage indisponible : la simulation continue sans historique */
  }
}

async function validerEtEnvoyer() {
  /* Garde-fou : impossible de valider un panier vide */
  if (Panier.nombreArticles() === 0) {
    peindreRecap();
    return;
  }

  if (!validerFormulaire()) return;

  const bouton = $("#btn-confirmer");
  bouton.disabled = true;
  bouton.textContent = "Enregistrement en cours…";

  const lignes = Panier.lignes();
  const commande = {
    reference: genererReference(),
    date: new Date().toISOString(),
    statut: "en_attente",
    client: {
      nomComplet: $("#nom").value.trim(),
      contact: $("#contact").value.trim(),
      ville: $("#ville").value.trim(),
      adresseLivraison: $("#adresse").value.trim(),
    },
    /* Les prix sont figés à l'achat (PRIX_UNITAIRE_ACHAT) */
    lignesCommande: lignes.map(({ produit, qte }) => ({
      idProduit: produit.id,
      nomProduit: produit.nom,
      quantite: qte,
      prixUnitaireAchat: produit.prix,
      prixTotalLigne: produit.prix * qte,
    })),
    prixTotal: Panier.sousTotal(),
  };

  /* Petit délai pour simuler la requête réseau */
  await new Promise((resoudre) => setTimeout(resoudre, 500));

  enregistrerCommande(commande);
  Panier.vider();

  bouton.disabled = false;
  bouton.textContent = "Confirmer la commande";

  peindreConfirmation(commande);
}

/* ---------- Vue de confirmation ---------- */

function peindreConfirmation(commande) {
  $("#vue-commande").hidden = true;
  $("#commande-vide").hidden = true;
  $("#vue-confirmation").hidden = false;

  /* Étape 3 active dans le fil d'étapes */
  $$("#etapes li").forEach((li, index) => {
    if (index === 2) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  });

  $("#vue-confirmation").innerHTML = `
    <div class="confirm-hero">
      <div class="confirm-hero__icon">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
      </div>
      <h1>Commande confirmée !</h1>
      <p>
        Merci <strong>${echapperHTML(
          commande.client.nomComplet
        )}</strong>, votre commande a bien été enregistrée.
        Un livreur vous contactera au <strong>${echapperHTML(
          commande.client.contact
        )}</strong> avant la livraison.
      </p>
      <p class="order-ref num">${echapperHTML(commande.reference)}</p>
      <span class="pdp__badge" style="background:#e8f1fd;color:var(--clr-info);">
        Statut : ${libelleStatut(commande.statut)}
      </span>

      <div class="cart-summary" style="position:static;width:100%;text-align:left;">
        <h2 style="font-family:var(--font-display);font-size:1.05rem;">Récapitulatif</h2>
        <ul class="recap__lines">
          ${commande.lignesCommande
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
          <span>Livraison à</span>
          <span style="text-align:right;">${echapperHTML(
            commande.client.adresseLivraison
          )}, ${echapperHTML(commande.client.ville)}</span>
        </div>
        <div class="summary-row summary-row--total">
          <span>Total à payer à la livraison</span>
          <span class="num">${formatFCFA(commande.prixTotal)}</span>
        </div>
      </div>

      <div class="form-actions" style="justify-content:center;margin-top:var(--sp-3);">
        <a class="btn btn--primary" href="index.html">Continuer mes achats</a>
      </div>
    </div>`;

  window.scrollTo({ top: 0, behavior: "smooth" });
  Toast.afficher(
    `Commande ${commande.reference} enregistrée avec succès.`,
    "success"
  );
}

/* ---------- Initialisation ---------- */

function initCommande() {
  initUI();
  installerValidation();

  /* Si le panier change (vide), on réévalue la vue */
  document.addEventListener("panier:maj", () => {
    if ($("#vue-confirmation").hidden) peindreRecap();
  });

  peindreRecap();
}

document.addEventListener("DOMContentLoaded", initCommande);
