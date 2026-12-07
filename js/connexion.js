/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/connexion.js
   PAGE    : connexion.html   (F-01 Inscription / F-02 Connexion)
   MODE    : SIMULATION CLIENT — les comptes sont stockés dans le
             navigateur. Toute la logique d'authentification est
             isolée ici pour une migration PHP sans réécriture HTML.
   TODO BACK-END PHP :
             - api/connexion.php  (password_verify + session_start)
             - api/inscription.php (password_hash, e-mail unique)
             - api/reset-password.php (token à usage unique par e-mail)
             - api/session.php (rôle, expiration, régénération d'ID)
   ============================================================= */

"use strict";

const CHAMPS_INSCRIPTION = [
  { id: "nom-inscription", erreurId: "erreur-nom-inscription" },
  { id: "naissance-inscription", erreurId: "erreur-naissance-inscription" },
  { id: "contact-inscription", erreurId: "erreur-contact-inscription" },
  { id: "email-inscription", erreurId: "erreur-email-inscription" },
  { id: "localisation-inscription", erreurId: "erreur-localisation-inscription" },
  { id: "mdp-inscription", erreurId: "erreur-mdp-inscription" },
  { id: "mdp2-inscription", erreurId: "erreur-mdp2-inscription" },
];

const ICONE_OEIL = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const ICONE_OEIL_BARRE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 4.2A10.9 10.9 0 0 1 12 4c6.5 0 10 8 10 8a17.8 17.8 0 0 1-2.2 3.2"/><path d="M6.6 6.6C3.6 8.5 2 12 2 12s3.5 8 10 8a10.7 10.7 0 0 0 4.2-.9"/></svg>`;

/* ---------- Utilitaires de validation ---------- */

function validerChamp(champ) {
  const valeur = champ.value.trim();

  if (champ.type === "checkbox") {
    return champ.checked ? "" : "Merci d'accepter les conditions pour créer un compte.";
  }
  if (valeur === "") {
    return "Ce champ est obligatoire. Merci de le remplir pour continuer.";
  }
  if (champ.id.includes("email")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur)) {
      return "Adresse e-mail invalide : vérifiez son format (ex. aya.traore@example.com).";
    }
  }
  if (champ.id.includes("contact")) {
    if (valeur.replace(/[^\d]/g, "").length < 8) {
      return "Numéro incomplet : saisissez au moins 8 chiffres (ex. +225 05 44 55 66 77).";
    }
  }
  if (champ.id.includes("mdp") && champ.id.includes("inscription") && !champ.id.includes("mdp2")) {
    if (valeur.length < 8) {
      return "Mot de passe trop court : utilisez 8 caractères minimum, avec lettres et chiffres.";
    }
    if (!/[a-zA-Z]/.test(valeur) || !/\d/.test(valeur)) {
      return "Mot de passe fragile : mélangez lettres et chiffres pour plus de sécurité.";
    }
  }
  if (champ.id.includes("naissance")) {
    if (new Date(valeur) >= new Date()) {
      return "Date de naissance invalide : elle doit être antérieure à aujourd'hui.";
    }
  }
  return "";
}

function marquerErreur(champ, texte) {
  const bloc = champ.closest(".field");
  const cible = bloc
    ? bloc.querySelector(".error-msg")
    : $("#erreur-conditions");
  if (!cible) return;
  cible.textContent = texte;
  cible.dataset.show = String(texte !== "");
  if (bloc) champ.setAttribute("aria-invalid", texte === "" ? "false" : "true");
}

function verifierChamp(champ) {
  const message = validerChamp(champ);
  marquerErreur(champ, message);
  return message === "";
}

function installerValidationDynamique(formulaire, champs) {
  champs.forEach(({ id }) => {
    const champ = $(`#${id}`);
    champ.addEventListener("blur", () => verifierChamp(champ));
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") verifierChamp(champ);
    });
  });
}

/* ---------- Comptes (simulation locale) ---------- */

// TODO BACK-END PHP : remplacer par fetch("api/connexion.php") etc.
function utilisateursEnregistres() {
  try {
    return JSON.parse(localStorage.getItem(CLE_UTILISATEURS) || "[]");
  } catch {
    return [];
  }
}

function ecrireUtilisateurs(utilisateurs) {
  localStorage.setItem(CLE_UTILISATEURS, JSON.stringify(utilisateurs));
}

/* ---------- Onglets ---------- */

function installerOnglets() {
  const onglets = $$(".tabs [role=tab]");

  const activer = (onglet) => {
    onglets.forEach((tab) => {
      const actif = tab === onglet;
      tab.setAttribute("aria-selected", String(actif));
      tab.tabIndex = actif ? 0 : -1;
      $(`#${tab.getAttribute("aria-controls")}`).hidden = !actif;
    });
    onglet.focus();
  };

  onglets.forEach((onglet, index) => {
    onglet.addEventListener("click", () => activer(onglet));
    onglet.addEventListener("keydown", (evenement) => {
      if (evenement.key === "ArrowRight" || evenement.key === "ArrowLeft") {
        evenement.preventDefault();
        activer(onglets[(index + 1) % onglets.length]);
      }
    });
  });
}

/* ---------- Afficher / masquer les mots de passe ---------- */

function installerTogglesMotDePasse() {
  $$("[data-toggle-password]").forEach((bouton) => {
    const champ = $(`#${bouton.dataset.togglePassword}`);
    if (!champ) return;
    bouton.addEventListener("click", () => {
      const visible = champ.type === "password";
      champ.type = visible ? "text" : "password";
      bouton.setAttribute("aria-pressed", String(visible));
      bouton.setAttribute(
        "aria-label",
        visible ? "Masquer le mot de passe" : "Afficher le mot de passe"
      );
      bouton.innerHTML = visible ? ICONE_OEIL_BARRE : ICONE_OEIL;
      champ.focus();
    });
  });
}

/* ---------- Mot de passe oublié ---------- */

function installerMotDePasseOublie() {
  const dialogue = $("#dialog-reset");
  const form = $("#form-reset");
  const champ = $("#reset-identifiant");
  if (!dialogue || !form || !champ) return;

  $("#lien-mdp-oublie").addEventListener("click", () => {
    form.reset();
    marquerErreurReset("");
    dialogue.showModal();
    champ.focus();
  });

  $("[data-fermer-reset]").addEventListener("click", () => dialogue.close());

  function marquerErreurReset(message) {
    const cible = $("#erreur-reset-identifiant");
    if (!cible) return;
    cible.textContent = message;
    cible.dataset.show = String(message !== "");
    champ.setAttribute("aria-invalid", message === "" ? "false" : "true");
  }

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    const valeur = champ.value.trim();
    if (valeur === "") {
      marquerErreurReset("Indiquez votre e-mail ou votre numéro de téléphone.");
      champ.focus();
      return;
    }
    if (valeur.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur)) {
      marquerErreurReset("Adresse e-mail invalide : vérifiez son format.");
      champ.focus();
      return;
    }

    // TODO BACK-END PHP : envoi token reset (POST api/reset-password.php,
    // token à usage unique + expiration 30 min, e-mail via PHPMailer).
    marquerErreurReset("");
    dialogue.close();
    Toast.afficher(
      "Si un compte correspond à cette information, un lien de réinitialisation vient d'être envoyé.",
      "success",
      4800
    );
  });
}

/* ---------- Connexion ---------- */

function installerConnexion() {
  const form = $("#form-connexion");
  const email = $("#email-connexion");
  const motDePasse = $("#mdp-connexion");

  [email, motDePasse].forEach((champ) =>
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") verifierChamp(champ);
    })
  );

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    // TODO BACK-END PHP : POST api/connexion.php, puis session_start()
    // et redirection selon $_SESSION['role'].
    const compte = utilisateursEnregistres().find(
      (u) => u.email.toLowerCase() === email.value.trim().toLowerCase()
    );

    if (!compte || compte.motDePasse !== motDePasse.value) {
      marquerErreur(motDePasse,
        "E-mail ou mot de passe incorrect. Vérifiez vos identifiants, ou utilisez « Mot de passe oublié ? »."
      );
      motDePasse.focus();
      secouer(motDePasse);
      return;
    }

    const roleDemande = new URLSearchParams(location.search).get("role");
    const roleCompte = compte.role || "client";
    if (roleDemande && roleDemande !== roleCompte) {
      marquerErreur(
        email,
        "Ce compte n'a pas les droits nécessaires pour cet espace. Utilisez un compte adapté."
      );
      email.focus();
      return;
    }

    Session.connecter(compte);
    Toast.afficher(`Bienvenue, ${compte.nomComplet} !`, "success");
    const defaut =
      roleCompte === "admin"
        ? "admin.html"
        : roleCompte === "livreur"
        ? "livreur.html"
        : "profil.html";
    window.location.href = urlRetourSure(defaut);
  });
}

/* ---------- Inscription ---------- */

function installerInscription() {
  const form = $("#form-inscription");
  installerValidationDynamique(form, CHAMPS_INSCRIPTION);

  $("#conditions").addEventListener("change", () => verifierChamp($("#conditions")));

  form.addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    // TODO BACK-END PHP : POST api/inscription.php avec password_hash()
    // et contrôle d'unicité de l'e-mail en base.

    let premierInvalide = null;
    let donnees = {};

    CHAMPS_INSCRIPTION.forEach(({ id }) => {
      const champ = $(`#${id}`);
      const valide = verifierChamp(champ);
      if (!valide && !premierInvalide) premierInvalide = champ;
      donnees[id] = champ.value.trim();
    });
    if (!verifierChamp($("#conditions")) && !premierInvalide) {
      premierInvalide = $("#conditions");
    }

    /* E-mail unique (exigence du cahier des charges) */
    if (premierInvalide !== $("#email-inscription")) {
      const emailPris = utilisateursEnregistres().some(
        (u) => u.email.toLowerCase() === donnees["email-inscription"].toLowerCase()
      );
      if (emailPris) {
        marquerErreur(
          $("#email-inscription"),
          "Cette adresse e-mail est déjà inscrite. Connectez-vous plutôt, ou utilisez une autre adresse."
        );
        premierInvalide = $("#email-inscription");
      }
    }

    /* Correspondance des deux mots de passe */
    if (
      premierInvalide === null &&
      donnees["mdp-inscription"] !== donnees["mdp2-inscription"]
    ) {
      marquerErreur(
        $("#mdp2-inscription"),
        "Les deux mots de passe ne correspondent pas. Vérifiez la confirmation."
      );
      premierInvalide = $("#mdp2-inscription");
    }

    if (premierInvalide) {
      premierInvalide.focus();
      if (premierInvalide.type !== "checkbox") secouer(premierInvalide);
      return;
    }

    const utilisateurs = utilisateursEnregistres();
    const compte = {
      id: utilisateurs.reduce((max, u) => Math.max(max, u.id), 0) + 1,
      role: "client",
      nomComplet: donnees["nom-inscription"],
      dateNaissance: donnees["naissance-inscription"],
      email: donnees["email-inscription"],
      localisation: donnees["localisation-inscription"],
      contact: donnees["contact-inscription"],
      motDePasse: donnees["mdp-inscription"],
    };
    utilisateurs.push(compte);
    ecrireUtilisateurs(utilisateurs);
    Session.connecter(compte);

    Toast.afficher("Compte créé avec succès. Bienvenue !", "success");
    window.location.href = urlRetourSure("profil.html");
  });
}

/* ---------- Liens de bascule ---------- */

function installerBasculeCompte() {
  $$("[data-bascule-tab]").forEach((lien) => {
    lien.addEventListener("click", () => {
      const onglet = $(`#${lien.dataset.basculeTab}`);
      if (onglet) onglet.click();
    });
  });

  if (location.hash === "#inscription") {
    const onglet = $("#tab-inscription");
    if (onglet && onglet.getAttribute("aria-selected") !== "true") {
      onglet.click();
    }
  }
}

/* ---------- Initialisation ---------- */

function initConnexion() {
  // Comptes de démonstration (client / admin / livreur).
  DonneesDemo.amorcer();

  /* Arrivée depuis une page de rôle avec une session inadéquate :
     on laisse le formulaire visible pour changer de compte.
     TODO BACK-END PHP : la session serveur sera régénérée à la connexion. */
  const demandeChangement =
    new URLSearchParams(location.search).get("switch") === "1";

  /* Un utilisateur déjà connecté ne voit pas le formulaire, sauf s'il
     vient d'un espace réservé à un autre rôle. */
  const session = Session.lire();
  if (session && !demandeChangement) {
    const role = session.role || "client";
    window.location.replace(
      role === "admin" ? "admin.html" : role === "livreur" ? "livreur.html" : "profil.html"
    );
    return;
  }

  if (demandeChangement) {
    Toast.afficher(
      "Connectez-vous avec un compte disposant du rôle requis pour cet espace.",
      "info",
      5200
    );
  }

  initUI();
  installerOnglets();
  installerTogglesMotDePasse();
  installerConnexion();
  installerInscription();
  installerMotDePasseOublie();
  installerBasculeCompte();
}

document.addEventListener("DOMContentLoaded", initConnexion);
