/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne
   FILE    : js/contact.js
   PAGE    : contact.php   (Envoi de message via sp_envoyer_message)
   ============================================================= */

"use strict";

const qsContact = (sel, root = document) => root.querySelector(sel);

const CHAMPS_CONTACT = [
  { id: "c-nom", erreurId: "erreur-c-nom", label: "nom complet" },
  { id: "c-email", erreurId: "erreur-c-email", label: "adresse e-mail" },
  { id: "c-sujet", erreurId: "erreur-c-sujet", label: "sujet" },
  { id: "c-message", erreurId: "erreur-c-message", label: "votre message" },
];

function afficherRetourContact(texte, type = "info") {
  const box = qsContact("#retour-contact");
  if (!box) return;
  box.textContent = texte;
  box.className = type === "error" ? "notice notice--warning" : "notice notice--info";
  box.hidden = false;
}

function messageErreurContact(champ, labelDefaut) {
  const valeur = champ.value.trim();
  const labelEl = champ.closest(".field")?.querySelector("label");
  const texteLabel = labelEl?.textContent.trim().toLowerCase() || labelDefaut;

  if (valeur === "") {
    return `Le champ « ${texteLabel} » est obligatoire.`;
  }

  if (champ.id === "c-email") {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valeur);
    if (!emailOk) {
      return "Veuillez saisir une adresse e-mail valide (ex. nom@exemple.com).";
    }
  }

  return "";
}

function marquerErreurContact(champ, erreurId, message) {
  const elErreur = qsContact(`#${erreurId}`);
  const invalide = message !== "";

  champ.setAttribute("aria-invalid", invalide ? "true" : "false");
  if (elErreur) {
    elErreur.textContent = message;
    elErreur.dataset.show = String(invalide);
  }
}

function validerFormContact() {
  let premierInvalide = null;

  CHAMPS_CONTACT.forEach(({ id, erreurId, label }) => {
    const champ = qsContact(`#${id}`);
    if (!champ) return;
    const msg = messageErreurContact(champ, label);
    marquerErreurContact(champ, erreurId, msg);
    if (msg && !premierInvalide) {
      premierInvalide = champ;
    }
  });

  if (premierInvalide) {
    premierInvalide.focus();
    if (typeof secouer === "function") secouer(premierInvalide);
    return false;
  }

  return true;
}

function installerValidationContact() {
  CHAMPS_CONTACT.forEach(({ id, erreurId, label }) => {
    const champ = qsContact(`#${id}`);
    if (!champ) return;

    const verifier = () => marquerErreurContact(champ, erreurId, messageErreurContact(champ, label));
    champ.addEventListener("blur", verifier);
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") {
        verifier();
      }
    });
    champ.addEventListener("change", verifier);
  });
}

function installerEnvoiContact() {
  const form = qsContact("#form-contact");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const boxRetour = qsContact("#retour-contact");
    if (boxRetour) {
      boxRetour.hidden = true;
      boxRetour.textContent = "";
    }

    if (!validerFormContact()) return;

    const btn = qsContact("#btn-envoyer-contact");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Envoi en cours…";
    }

    try {
      const nom = qsContact("#c-nom").value.trim();
      const email = qsContact("#c-email").value.trim();
      const sujet = qsContact("#c-sujet").value.trim();
      const message = qsContact("#c-message").value.trim();

      const params = new URLSearchParams({
        action: "envoyer_message",
        c_nom: nom,
        c_email: email,
        c_sujet: sujet,
        c_message: message,
      });

      const res = await fetch("contact.php", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });

      const rawText = await res.text();
      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error(`Réponse serveur invalide (HTTP ${res.status}). Vérifiez la console réseau.`);
      }

      if (!res.ok || !data.ok) {
        throw new Error(data.message || `Erreur lors de l'envoi (HTTP ${res.status}).`);
      }

      qsContact("#c-sujet").value = "";
      qsContact("#c-message").value = "";

      const ref = data.id_message ? ` (réf. #${Number(data.id_message)})` : "";
      const texteOk = `${data.message || "Message envoyé avec succès."}${ref}`;
      afficherRetourContact(texteOk, "info");

      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(data.message || "Message envoyé avec succès.", "success");
      }
    } catch (err) {
      const msgErr = err?.message || "Erreur réseau lors de l'envoi.";
      afficherRetourContact(msgErr, "error");
      if (typeof Toast !== "undefined" && Toast.afficher) {
        Toast.afficher(msgErr, "error");
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Envoyer le message";
      }
    }
  });
}

function initContact() {
  if (typeof initUI === "function") {
    try {
      initUI();
    } catch {
      // Ne pas bloquer le formulaire de contact en cas d'erreur d'UI
    }
  }
  installerValidationContact();
  installerEnvoiContact();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initContact);
} else {
  initContact();
}