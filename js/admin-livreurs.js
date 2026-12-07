/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/admin-livreurs.js
   PAGE    : admin-livreurs.html   (F-12 : gestion des livreurs)
   MODE    : SIMULATION — livreurs persistés dans localStorage
             (clé appstore_livreurs) via DonneesDemo.livreursStockes()
             / DonneesDemo.ecrireLivreurs().
             INTEGRATION BACK-END : api/livreurs.php (GET/POST/PUT).
   ============================================================= */

"use strict";

let livreurDeplie = null; /* id du livreur affiché dans le bloc détail */

/* ---------- Liste ---------- */

function occurrencesLivreur(idLivreur) {
  return commandesStockees().filter((c) => c.idLivreur === idLivreur).length;
}

function peindreLivreurs() {
  const livreurs = DonneesDemo.livreursStockes();

  $("tbody#lignes-livreurs").innerHTML = livreurs
    .map(
      (livreur) => `
    <tr data-livreur="${livreur.id}">
      <td>
        <strong>${echapperHTML(livreur.nomComplet)}</strong>
        <span style="display:block;font-size:.8rem;color:var(--clr-muted);">
          ${echapperHTML(livreur.profession)}
        </span>
      </td>
      <td>${echapperHTML(livreur.contact)}</td>
      <td>${echapperHTML(livreur.localisation)}</td>
      <td>
        <span class="statut-chip ${
          livreur.actif ? "statut--livree" : "statut--annulee"
        }">${livreur.actif ? "Actif" : "Désactivé"}</span>
      </td>
      <td>
        <div class="table-actions">
          <button class="line-remove" type="button" data-deplier="${livreur.id}">Détail</button>
          <button class="line-remove" type="button" data-basculer="${livreur.id}"
            style="color:${livreur.actif ? "var(--clr-danger)" : "var(--clr-success)"};">
            ${livreur.actif ? "Désactiver" : "Réactiver"}
          </button>
        </div>
      </td>
    </tr>`
    )
    .join("");

  $("#compte-livreurs").textContent =
    `${livreurs.filter((l) => l.actif).length} actif(s) sur ${livreurs.length} livreur(s).`;
  etiqueterTableaux();
}

function peindreDetail(idLivreur) {
  const livreur = DonneesDemo.livreursStockes().find((l) => l.id === idLivreur);
  const bloc = $("#bloc-detail-livreur");

  if (!livreur) {
    bloc.hidden = true;
    livreurDeplie = null;
    return;
  }

  livreurDeplie = idLivreur;
  const commandesLivreur = occurrencesLivreur(idLivreur);

  bloc.innerHTML = `
    <h2 style="font-family:var(--font-display);">Fiche livreur</h2>
    <p style="color:var(--clr-muted);font-size:.9rem;">Informations visibles par l'administrateur uniquement.</p>

    <dl class="detail-rows">
      <div><dt>Nom</dt><dd>${echapperHTML(livreur.nomComplet)}</dd></div>
      <div><dt>E-mail</dt><dd>${echapperHTML(livreur.email)}</dd></div>
      <div><dt>Numéro CNI</dt><dd>${echapperHTML(livreur.numCNI)}</dd></div>
      <div><dt>Contact</dt><dd>${echapperHTML(livreur.contact)}</dd></div>
      <div><dt>Localisation</dt><dd>${echapperHTML(livreur.localisation)}</dd></div>
      <div><dt>Photo CNI</dt><dd>${
        livreur.photoCNI
          ? `<img src="${livreur.photoCNI}" alt="Photo CNI de ${echapperHTML(livreur.nomComplet)}" style="max-height:170px;border:1px solid var(--clr-line);border-radius:var(--r-ctrl);">`
          : "Non fournie"
      }</dd></div>
      <div><dt>Profession</dt><dd>${echapperHTML(livreur.profession)}</dd></div>
      <div><dt>Description</dt><dd>${livreur.description
        ? echapperHTML(livreur.description)
        : "—"}</dd></div>
      <div><dt>Commandes attribuées</dt><dd class="num">${commandesLivreur}</dd></div>
    </dl>`;

  bloc.hidden = false;
}

/* ---------- Formulaire d'ajout (F-12) ---------- */

function validerChampLivreur(champ) {
  const valeur = champ.value.trim();
  if (valeur === "") {
    return "Ce champ est obligatoire. Merci de le remplir pour continuer.";
  }

  switch (champ.id) {
    case "al-email": {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeur)) {
        return "Format d'e-mail invalide. Exemple : nom@domaine.ci";
      }
      if (
        DonneesDemo.livreursStockes().some(
          (l) => l.email.toLowerCase() === valeur.toLowerCase()
        )
      ) {
        return "Cet e-mail est déjà utilisé par un autre livreur. Choisissez-en un autre.";
      }
      break;
    }
    case "al-mdp": {
      if (valeur.length < 8 || !/^(?=.*[a-zA-Z])(?=.*\d).+$/.test(valeur)) {
        return "Mot de passe trop faible : 8 caractères minimum, avec lettres et chiffres.";
      }
      break;
    }
    case "al-cni": {
      if (valeur.length < 8) {
        return "Le numéro CNI semble trop court. Vérifiez la saisie.";
      }
      break;
    }
    case "al-photo-cni": {
      const fichier = champ.files[0];
      if (!fichier) {
        return "Ajoutez la photo de la carte CNI (scan lisible).";
      }
      if (!fichier.type.startsWith("image/")) {
        return "Le fichier choisi doit être une image (JPG ou PNG).";
      }
      if (fichier.size > 3 * 1024 * 1024) {
        return "Photo trop lourde : choisissez un fichier de 3 Mo maximum.";
      }
      break;
    }
  }
  return "";
}

function marquerErreurLivreur(champ, texte) {
  const bloc = champ.closest(".field");
  const cible = bloc.querySelector(".error-msg");
  if (cible) cible.textContent = texte;
  champ.setAttribute("aria-invalid", texte === "" ? "false" : "true");
}

function peindreFormulaire() {
  const form = $("#form-livreur");
  form.hidden = !form.hidden;
  if (form.hidden) {
    $("#apercu-cni").hidden = true;
  } else {
    $("#al-nom").focus();
  }
}

/* Lecture de la photo CNI : redimensionnée en ~480 px et convertie
   en data URL JPEG pour tenir dans le localStorage de la maquette.
   Le Back-end générera à la place un vrai fichier via INPUT type=file
   + move_uploaded_file() et enregistrera son chemin en base. */
function lirePhotoCNI(champ) {
  return new Promise((resoudre) => {
    const fichier = champ?.files[0];
    if (!fichier) {
      resoudre("");
      return;
    }

    const lecteur = new FileReader();
    lecteur.onerror = () => resoudre("");
    lecteur.onload = () => {
      const img = new Image();
      img.onerror = () => resoudre("");
      img.onload = () => {
        const max = 480;
        const ratio = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        canvas
          .getContext("2d")
          .drawImage(img, 0, 0, canvas.width, canvas.height);
        resoudre(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = String(lecteur.result);
    };
    lecteur.readAsDataURL(fichier);
  });
}

/* ---------- Événements ---------- */

function installerEvenements() {
  $("#btn-nouveau-livreur").addEventListener("click", peindreFormulaire);
  $("#btn-annuler-livreur").addEventListener("click", peindreFormulaire);

  /* Validation dynamique */
  [
    "al-nom", "al-email", "al-cni", "al-contact",
    "al-localisation", "al-profession", "al-photo-cni", "al-mdp",
  ].forEach((id) => {
    const champ = $(`#${id}`);
    champ.addEventListener("blur", () =>
      marquerErreurLivreur(champ, validerChampLivreur(champ))
    );
    champ.addEventListener("input", () => {
      if (champ.getAttribute("aria-invalid") === "true") {
        marquerErreurLivreur(champ, validerChampLivreur(champ));
      }
    });
    champ.addEventListener("change", () =>
      marquerErreurLivreur(champ, validerChampLivreur(champ))
    );
  });

  /* Aperçu de la photo CNI dès sélection du fichier */
  $("#al-photo-cni").addEventListener("change", () => {
    const champ = $("#al-photo-cni");
    const apercu = $("#apercu-cni");
    if (champ.files[0]) {
      apercu.src = URL.createObjectURL(champ.files[0]);
      apercu.hidden = false;
    } else {
      apercu.src = "";
      apercu.hidden = true;
    }
  });

  /* Soumission */
  $("#form-livreur").addEventListener("submit", async (evenement) => {
    evenement.preventDefault();

    const ids = [
      "al-nom", "al-email", "al-cni", "al-contact",
      "al-localisation", "al-profession", "al-photo-cni", "al-mdp",
    ];
    let premierInvalide = null;
    ids.forEach((id) => {
      const champ = $(`#${id}`);
      const message = validerChampLivreur(champ);
      marquerErreurLivreur(champ, message);
      if (message && !premierInvalide) premierInvalide = champ;
    });
    if (premierInvalide) {
      premierInvalide.focus();
      return;
    }

    const livreurs = DonneesDemo.livreursStockes();
    const photoCNI = await lirePhotoCNI($("#al-photo-cni"));

    const nouveauLivreur = {
      id: DonneesDemo.nouveauId(livreurs),
      nomComplet: $("#al-nom").value.trim(),
      email: $("#al-email").value.trim(),
      numCNI: $("#al-cni").value.trim(),
      contact: $("#al-contact").value.trim(),
      localisation: $("#al-localisation").value.trim(),
      profession: $("#al-profession").value.trim(),
      description: $("#al-description").value.trim(),
      photoCNI,
      actif: true,
    };

    DonneesDemo.ecrireLivreurs([...livreurs, nouveauLivreur]);
    $("#form-livreur").reset();
    peindreFormulaire();
    peindreLivreurs();
    Toast.afficher(
      `${nouveauLivreur.nomComplet} peut maintenant se connecter à son espace.`,
      "success"
    );
  });

  /* Actions de ligne : détail / bascule actif */
  $("tbody#lignes-livreurs").addEventListener("click", (evenement) => {
    const boutonDeplier = evenement.target.closest("[data-deplier]");
    const boutonBasculer = evenement.target.closest("[data-basculer]");

    if (boutonDeplier) {
      const id = Number(boutonDeplier.dataset.deplier);
      if (livreurDeplie === id) {
        $("#bloc-detail-livreur").hidden = true;
        livreurDeplie = null;
      } else {
        peindreDetail(id);
      }
      return;
    }

    if (boutonBasculer) {
      const id = Number(boutonBasculer.dataset.basculer);
      const livreurs = DonneesDemo.livreursStockes();
      const livreur = livreurs.find((l) => l.id === id);
      if (!livreur) return;

      if (livreur.actif && occurrencesLivreur(id) > 0) {
        const commandesEnCours = commandesStockees().filter(
          (c) => c.idLivreur === id && codeStatut(c.statut) === "en_cours"
        ).length;
        if (commandesEnCours > 0) {
          Toast.afficher(
            `${livreur.nomComplet} a ${commandesEnCours} livraison(s) en cours. Terminez ou réattribuez ces commandes avant de désactiver ce compte.`,
            "error",
            6000
          );
          return;
        }
      }

      confirmerAction(
        livreur.actif ? "Désactiver ce livreur ?" : "Réactiver ce livreur ?",
        livreur.actif
          ? `${livreur.nomComplet} ne pourra plus se connecter ni recevoir de commandes.`
          : `${livreur.nomComplet} retrouvera l'accès à son espace livreur.`,
        () => {
          livreur.actif = !livreur.actif;
          DonneesDemo.ecrireLivreurs(livreurs);
          Toast.afficher(
            livreur.actif
              ? `${livreur.nomComplet} est de nouveau actif.`
              : `${livreur.nomComplet} a été désactivé.`,
            "info"
          );
          peindreLivreurs();
          if (livreurDeplie === id) peindreDetail(id);
        }
      );
    }
  });
}

/* ---------- Initialisation ---------- */

function initAdminLivreurs() {
  // TODO BACK-END PHP : page réservée au rôle admin (session serveur).
  if (!exigerRole("admin")) return;
  initUI();
  DonneesDemo.amorcer();
  peindreLivreurs();
  installerEvenements();
}

document.addEventListener("DOMContentLoaded", initAdminLivreurs);
