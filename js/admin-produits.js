/* =============================================================
   PROJECT : APPSTORE — Boutique en ligne (Front-end only)
   FILE    : js/admin-produits.js
   PAGE    : admin-produits.html   (F-10 : liste, ajout, modification)
   MODE    : SIMULATION — le catalogue modifié est persisté dans
             localStorage (clé appstore_catalogue).
   TODO BACK-END PHP :
             - POST / PUT / DELETE api/produits.php
             - upload de la photo dans api/upload.php (dossier /uploads)
             - validation serveur du prix, du stock et de la catégorie
   ============================================================= */

"use strict";

let modeEdition = null; /* produit.id en cours de modification, sinon null */
let imageCourante = ""; /* chemin existant ou data-URL de l'aperçu */

/* ---------- Persistance ---------- */

function catalogueLocal() {
  const actif = listeProduits();
  return Array.isArray(actif) ? [...actif] : [];
}

function ecrireCatalogue(cat) {
  localStorage.setItem(CLE_CATALOGUE, JSON.stringify(cat));
}

/* ---------- Modale ajout / édition ---------- */

function remplirSelecteurCategorie() {
  $("#ap-categorie").innerHTML = CATEGORIES.map(
    (categorie) =>
      `<option value="${echapperHTML(categorie.id)}">${echapperHTML(categorie.label)}</option>`
  ).join("");
}

function afficherApercuImage(source) {
  const apercu = $("#ap-dropzone-apercu");
  const vide = $("#ap-dropzone-vide");
  const img = $("#ap-apercu");
  if (!apercu || !vide || !img) return;

  if (source) {
    img.src = source;
    apercu.hidden = false;
    vide.hidden = true;
  } else {
    img.removeAttribute("src");
    apercu.hidden = true;
    vide.hidden = false;
  }
}

function ouvrirFormulaireAjout() {
  modeEdition = null;
  imageCourante = "";
  const form = $("#form-produit");
  form.reset();
  $("#titre-form-produit").textContent = "Ajouter un produit";
  $("#btn-enregistrer-produit").textContent = "Enregistrer le produit";
  afficherApercuImage("");
  $("#dialog-produit").showModal();
  $("#ap-nom").focus();
}

function ouvrirFormulaireEdition(produit) {
  modeEdition = produit.id;
  imageCourante = produit.image || "";
  const form = $("#form-produit");
  form.reset();
  $("#titre-form-produit").textContent = `Modifier : ${produit.nom}`;
  $("#btn-enregistrer-produit").textContent = "Mettre à jour le produit";
  $("#ap-nom").value = produit.nom;
  $("#ap-categorie").value = produit.categorie;
  $("#ap-prix").value = produit.prix;
  $("#ap-stock").value = produit.stock;
  $("#ap-description").value = produit.description;
  afficherApercuImage(imageCourante);
  $("#dialog-produit").showModal();
  $("#ap-nom").focus();
}

function fermerFormulaire() {
  const dialogue = $("#dialog-produit");
  if (dialogue?.open) dialogue.close();
  modeEdition = null;
  imageCourante = "";
}

/* ---------- Image : fichier local, glisser-déposer, presse-papiers ---------- */

function chargerFichierImage(fichier) {
  if (!fichier) return;
  if (!fichier.type.startsWith("image/")) {
    Toast.afficher("Choisissez un fichier image (JPG, PNG ou WebP).", "info");
    return;
  }
  if (fichier.size > 2 * 1024 * 1024) {
    Toast.afficher("Image trop lourde : 2 Mo maximum.", "info");
    return;
  }
  const lecteur = new FileReader();
  lecteur.addEventListener("load", () => {
    // TODO BACK-END PHP : envoyer le fichier via FormData vers api/upload.php
    // et stocker le chemin renvoyé dans la colonne IMAGE du produit.
    imageCourante = String(lecteur.result);
    afficherApercuImage(imageCourante);
  });
  lecteur.readAsDataURL(fichier);
}

function installerDepotImage() {
  const zone = $("#ap-dropzone");
  const input = $("#ap-image");
  const boutonChoisir = $("#ap-choisir-image");
  const boutonRetirer = $("#ap-retirer-image");
  const dialogue = $("#dialog-produit");

  boutonChoisir?.addEventListener("click", () => input.click());
  zone?.addEventListener("click", (evenement) => {
    if (evenement.target.closest("button")) return;
    input.click();
  });

  input?.addEventListener("change", () => chargerFichierImage(input.files[0]));

  ["dragenter", "dragover"].forEach((type) =>
    zone?.addEventListener(type, (evenement) => {
      evenement.preventDefault();
      zone.classList.add("dropzone--actif");
    })
  );
  ["dragleave", "drop"].forEach((type) =>
    zone?.addEventListener(type, (evenement) => {
      evenement.preventDefault();
      zone.classList.remove("dropzone--actif");
    })
  );
  zone?.addEventListener("drop", (evenement) => {
    chargerFichierImage(evenement.dataTransfer?.files?.[0]);
  });

  /* Coller une image (Ctrl+V) n'importe où dans la modale. */
  dialogue?.addEventListener("paste", (evenement) => {
    const element = [...(evenement.clipboardData?.items || [])].find((i) =>
      i.type.startsWith("image/")
    );
    if (!element) return;
    evenement.preventDefault();
    chargerFichierImage(element.getAsFile());
  });

  boutonRetirer?.addEventListener("click", () => {
    imageCourante = "";
    if (input) input.value = "";
    afficherApercuImage("");
  });
}

/* ---------- Validation ---------- */

function validerChampProduit(champ) {
  const valeur = champ.value.trim();
  if (champ.tagName === "SELECT" && valeur === "") {
    return "Choisissez une catégorie pour classer le produit dans le catalogue.";
  }
  if (valeur === "") {
    return "Ce champ est obligatoire. Merci de le remplir pour continuer.";
  }
  if (champ.id === "ap-prix") {
    const prix = Number(valeur);
    if (!Number.isInteger(prix) || prix <= 0) {
      return "Prix invalide : saisissez un montant entier en francs CFA, supérieur à 0.";
    }
  }
  if (champ.id === "ap-stock") {
    const stock = Number(valeur);
    if (!Number.isInteger(stock) || stock < 0) {
      return "Stock invalide : saisissez un nombre entier positif ou nul.";
    }
  }
  return "";
}

function marquerErreurProduit(champ, texte) {
  const bloc = champ.closest(".field");
  const cible = bloc?.querySelector(".error-msg");
  if (!cible) return;
  cible.textContent = texte;
  cible.dataset.show = String(texte !== "");
  champ.setAttribute("aria-invalid", texte === "" ? "false" : "true");
}

/* ---------- Liste ---------- */

function peindreTableau() {
  const recherche = $("#ap-recherche").value.trim().toLowerCase();
  const produits = catalogueLocal().filter((p) =>
    p.nom.toLowerCase().includes(recherche)
  );

  $("tbody#lignes-produits").innerHTML = produits
    .map(
      (produit) => `
    <tr>
      <td>
        <span class="row-thumb" style="--thumb-bg:${couleurCategorie(
          produit.categorie
        )}">${imageProduitHTML(produit, "icone-produit--row")}</span>
        <strong class="row-nom">${echapperHTML(produit.nom)}</strong>
      </td>
      <td>${echapperHTML(libelleCategorie(produit.categorie))}</td>
      <td class="num">${formatFCFA(produit.prix)}</td>
      <td class="num">${produit.stock}</td>
      <td><span class="statut-chip ${
        produit.stock > 0 ? "statut--livree" : "statut--annulee"
      }">${produit.stock > 0 ? "Disponible" : "Rupture"}</span></td>
      <td>
        <div class="table-actions">
          <button class="line-remove" type="button" data-modifier="${produit.id}">Modifier</button>
          <button class="line-remove" type="button" data-supprimer="${produit.id}" style="color:var(--clr-danger);">Supprimer</button>
        </div>
      </td>
    </tr>`
    )
    .join("");

  $("#compte-admin-produits").textContent = `${produits.length} produit(s).`;
  etiqueterTableaux();
}

/* ---------- Événements ---------- */

function installerEvenements() {
  $("#btn-nouveau-produit").addEventListener("click", ouvrirFormulaireAjout);

  $$("[data-fermer-produit]").forEach((bouton) =>
    bouton.addEventListener("click", fermerFormulaire)
  );

  installerDepotImage();

  /* Validation dynamique */
  ["ap-nom", "ap-categorie", "ap-prix", "ap-stock", "ap-description"].forEach(
    (id) => {
      const champ = $(`#${id}`);
      champ.addEventListener("blur", () =>
        marquerErreurProduit(champ, validerChampProduit(champ))
      );
      champ.addEventListener("input", () => {
        if (champ.getAttribute("aria-invalid") === "true") {
          marquerErreurProduit(champ, validerChampProduit(champ));
        }
      });
      champ.addEventListener("change", () =>
        marquerErreurProduit(champ, validerChampProduit(champ))
      );
    }
  );

  /* Soumission : ajout ou modification */
  $("#form-produit").addEventListener("submit", (evenement) => {
    evenement.preventDefault();
    // TODO BACK-END PHP : POST api/produits.php (multipart) puis rechargement.

    const champs = ["ap-nom", "ap-categorie", "ap-prix", "ap-stock", "ap-description"];
    let premierInvalide = null;
    champs.forEach((id) => {
      const champ = $(`#${id}`);
      const message = validerChampProduit(champ);
      marquerErreurProduit(champ, message);
      if (message && !premierInvalide) premierInvalide = champ;
    });
    if (premierInvalide) {
      premierInvalide.focus();
      return;
    }

    const cat = catalogueLocal();
    const donnees = {
      nom: $("#ap-nom").value.trim(),
      categorie: $("#ap-categorie").value,
      prix: Number($("#ap-prix").value),
      stock: Number($("#ap-stock").value),
      description: $("#ap-description").value.trim(),
      image: imageCourante,
    };

    if (modeEdition) {
      const index = cat.findIndex((p) => p.id === modeEdition);
      if (index !== -1) cat[index] = { ...cat[index], ...donnees };
      Toast.afficher(`${donnees.nom} a été mis à jour.`, "success");
    } else {
      cat.push({
        id: cat.reduce((max, p) => Math.max(max, p.id), 0) + 1,
        ...donnees,
      });
      Toast.afficher(`${donnees.nom} a été ajouté au catalogue.`, "success");
    }

    ecrireCatalogue(cat);
    fermerFormulaire();
    peindreTableau();
  });

  /* Actions de ligne */
  $("tbody#lignes-produits").addEventListener("click", (evenement) => {
    const boutonModifier = evenement.target.closest("[data-modifier]");
    const boutonSupprimer = evenement.target.closest("[data-supprimer]");

    if (boutonModifier) {
      const produit = listeProduits().find(
        (p) => p.id === Number(boutonModifier.dataset.modifier)
      );
      if (produit) ouvrirFormulaireEdition(produit);
      return;
    }

    if (boutonSupprimer) {
      const id = Number(boutonSupprimer.dataset.supprimer);
      const produit = listeProduits().find((p) => p.id === id);
      if (!produit) return;
      confirmerAction(
        "Supprimer ce produit ?",
        `« ${produit.nom} » sera retiré du catalogue. Cette action est irréversible en mode démonstration.`,
        () => {
          ecrireCatalogue(
            catalogueLocal().filter((p) => p.id !== id)
          );
          Toast.afficher(`${produit.nom} a été supprimé du catalogue.`, "info");
          peindreTableau();
        }
      );
    }
  });

  /* Recherche : pas de rechargement à la touche Entrée. */
  const formulaireRecherche = $("#ap-recherche").closest("form");
  formulaireRecherche?.addEventListener("submit", (evenement) =>
    evenement.preventDefault()
  );

  $("#ap-recherche").addEventListener(
    "input",
    debounce(peindreTableau, 150)
  );
}

/* ---------- Initialisation ---------- */

function initAdminProduits() {
  // TODO BACK-END PHP : page réservée au rôle admin (session serveur).
  if (!exigerRole("admin")) return;
  initUI();
  remplirSelecteurCategorie();
  peindreTableau();
  installerEvenements();
}

document.addEventListener("DOMContentLoaded", initAdminProduits);
