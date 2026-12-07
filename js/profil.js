/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/profil.js
   PAGE    : profil.html   (Mon profil — F-02 : consultation et
             mise à jour du compte client, déconnexion)
   ============================================================= */

"use strict";

/* ---------- Redirection si non connecté ---------- */

function exigerSession() {
  const session = Session.lire();
  if (!session) {
    Toast.afficher("Connectez-vous pour accéder à votre profil.", "info");
    window.location.href = "connexion.html";
    return null;
  }
  return session;
}

/* ---------- Rendu du profil ---------- */

function peindreProfil(session) {
  $("#acc-profil").textContent = `Bonjour, ${session.nomComplet} !`;
  $("#p-email").value = session.email;
  $("#p-nom").value = session.nomComplet;
  $("#p-contact").value = session.contact;
  $("#p-localisation").value = session.localisation;

  const commandes = commandesStockees().filter(
    (c) => c.client && c.client.contact === session.contact
  );
  const total = commandes
    .filter((c) => codeStatut(c.statut) !== "annulee")
    .reduce((somme, c) => somme + (c.prixTotal || 0), 0);

  $("#statut-commandes").textContent = commandes.length;
  $("#statut-total").textContent = formatFCFA(total);
}

/* ---------- Validation + enregistrement ---------- */

function validerChampProfil(champ) {
  const valeur = champ.value.trim();
  if (valeur === "") {
    return "Ce champ est obligatoire. Merci de le remplir pour continuer.";
  }
  if (champ.id === "p-contact") {
    if (valeur.replace(/[^\d]/g, "").length < 8) {
      return "Numéro incomplet : saisissez au moins 8 chiffres (ex. +225 05 44 55 66 77).";
    }
  }
  return "";
}

function marquerErreurProfil(champ, texte) {
  const bloc = champ.closest(".field");
  bloc.querySelector(".error-msg").textContent = texte;
  bloc.querySelector(".error-msg").dataset.show = String(texte !== "");
  champ.setAttribute("aria-invalid", texte === "" ? "false" : "true");
}

function installerEdition(session) {
  const form = $("#form-profil");
  ["p-nom", "p-contact", "p-localisation"].forEach((id) => {
    const champ = $(`#${id}`);
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") {
        marquerErreurProfil(champ, validerChampProfil(champ));
      }
    });
  });

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    const champs = ["p-nom", "p-contact", "p-localisation"];
    let premierInvalide = null;

    champs.forEach((id) => {
      const champ = $(`#${id}`);
      const message = validerChampProfil(champ);
      marquerErreurProfil(champ, message);
      if (message && !premierInvalide) premierInvalide = champ;
    });

    if (premierInvalide) {
      premierInvalide.focus();
      return;
    }

    /* Mise à jour du compte stocké + de la session */
    const utilisateurs = JSON.parse(
      localStorage.getItem(CLE_UTILISATEURS) || "[]"
    );
    const index = utilisateurs.findIndex((u) => u.id === session.id);
    if (index !== -1) {
      utilisateurs[index].nomComplet = $("#p-nom").value.trim();
      utilisateurs[index].contact = $("#p-contact").value.trim();
      utilisateurs[index].localisation = $("#p-localisation").value.trim();
      localStorage.setItem(CLE_UTILISATEURS, JSON.stringify(utilisateurs));
    }

    Session.connecter(utilisateurs[index] || {
      ...session,
      nomComplet: $("#p-nom").value.trim(),
      contact: $("#p-contact").value.trim(),
      localisation: $("#p-localisation").value.trim(),
    });

    peindreProfil(Session.lire());
    Toast.afficher("Vos informations ont été enregistrées.", "success");
  });

  $("#btn-deconnexion").addEventListener("click", () => {
    confirmerAction(
      "Se déconnecter ?",
      "Vous devrez vous reconnecter pour accéder à votre profil et à vos commandes.",
      () => Session.deconnexion("index.html")
    );
  });
}

/* ---------- Initialisation ---------- */

function initProfil() {
  initUI();
  const session = exigerSession();
  if (!session) return;
  peindreProfil(session);
  installerEdition(session);
}

document.addEventListener("DOMContentLoaded", initProfil);
