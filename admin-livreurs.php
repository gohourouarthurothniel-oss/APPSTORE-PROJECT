<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

if (empty($_SESSION['admin_id'])) {
    header('Location: connexion.php?retour=' . urlencode('admin-livreurs.php'));
    exit;
}

$stmt = $db->prepare('CALL sp_liste_livreurs(:actifs_seulement)');
$stmt->bindValue(':actifs_seulement', 0, PDO::PARAM_INT);
$stmt->execute();
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
while ($stmt->nextRowset()) {
}
$stmt->closeCursor();

$livreursFormates = array_map(static function (array $row): array {
    $actifVal = $row['Actif'] ?? 1;
    return [
        'id'           => (int) ($row['Id_Livreur'] ?? 0),
        'nom'          => (string) ($row['NomComplet_Livreur'] ?? ''),
        'email'        => (string) ($row['Email_Livreur'] ?? ''),
        'contact'      => (string) ($row['Contact_Livreur'] ?? ''),
        'localisation' => (string) ($row['Localisation_Livreur'] ?? ''),
        'description'  => (string) ($row['Description_Livreur'] ?? ''),
        'niveauEtude'  => (string) ($row['NiveauEtude_Livreur'] ?? ''),
        'profession'   => (string) ($row['Profession_Livreur'] ?? ''),
        'actif'        => (int) $actifVal === 1,
        'nbEnCours'    => (int) ($row['Nb_En_Cours'] ?? 0),
        'nbLivrees'    => (int) ($row['Nb_Livrees'] ?? 0),
    ];
}, $rows);
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Administration — Livreurs — APPSTORE</title>
  <meta name="description" content="Gestion des livreurs APPSTORE : ajout, modification, activation/suspension et suivi des livraisons.">
  <meta name="theme-color" content="#0b1b33">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛍️</text></svg>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <a class="skip-link" href="#contenu">Aller au contenu principal</a>

  <header class="header">
    <div class="container header__inner">
      <a class="logo" href="index.php">APPSTORE<span>.</span></a>
      <nav class="nav" aria-label="Navigation administration">
        <ul class="nav__list">
          <li><a href="admin.php">Tableau de bord</a></li>
          <li><a href="admin-produits.php">Produits</a></li>
          <li><a href="admin-commandes.php">Commandes</a></li>
          <li><a href="admin-livreurs.php" aria-current="page">Livreurs</a></li>
          <li><button class="nav__logout" type="button" data-deconnexion>Déconnexion</button></li>
        </ul>
      </nav>
      <div class="header__actions">
        <a class="icon-btn" href="admin.php" data-lien-compte aria-label="Administration" title="Administration">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
        </a>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false" aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu">
    <div class="container">
      <header class="page-head">
        <div>
          <h1>Gestion des livreurs</h1>
          <p id="compte-livreurs">Équipe de livraison.</p>
        </div>
        <button class="btn btn--primary" type="button" id="btn-nouveau-livreur">+ Ajouter un livreur</button>
      </header>

      <dialog class="modal" id="dialog-livreur-form" aria-labelledby="titre-form-livreur">
        <form class="form-card form-card--modal" id="form-livreur" method="POST" action="api/livreurs.php" novalidate>
          <input type="hidden" id="al-id" name="id" value="">
          <input type="hidden" id="al-action" name="action" value="create">

          <div class="modal__head">
            <h2 id="titre-form-livreur">Ajouter un livreur</h2>
            <button class="icon-btn" type="button" data-fermer-livreur-form aria-label="Fermer la fenêtre">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <div class="field">
            <label for="al-nom">Nom complet</label>
            <input id="al-nom" name="nom" type="text" required placeholder="Ex. Kouamé Yao">
            <p class="error-msg" role="alert" id="erreur-al-nom"></p>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="al-email">Adresse e-mail</label>
              <input id="al-email" name="email" type="email" required placeholder="Ex. kouame.livreur@appstore.ci">
              <p class="error-msg" role="alert" id="erreur-al-email"></p>
            </div>
            <div class="field">
              <label for="al-contact">Contact (téléphone)</label>
              <input id="al-contact" name="contact" type="tel" required placeholder="Ex. +225 07 00 00 00 00">
              <p class="error-msg" role="alert" id="erreur-al-contact"></p>
            </div>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="al-localisation">Zone / Localisation</label>
              <input id="al-localisation" name="localisation" type="text" required placeholder="Ex. Yamoussoukro / Abidjan">
              <p class="error-msg" role="alert" id="erreur-al-localisation"></p>
            </div>
            <div class="field" id="champ-al-cni-wrap">
              <label for="al-cni">Numéro CNI</label>
              <input id="al-cni" name="cni" type="text" placeholder="Ex. CI001234567">
              <p class="error-msg" role="alert" id="erreur-al-cni"></p>
            </div>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="al-niveau">Niveau d'étude (optionnel)</label>
              <input id="al-niveau" name="niveau_etude" type="text" placeholder="Ex. Licence 2">
            </div>
            <div class="field">
              <label for="al-profession">Profession (optionnel)</label>
              <input id="al-profession" name="profession" type="text" placeholder="Ex. Coursier">
            </div>
          </div>

          <div class="field">
            <label for="al-description">Description / Notes (optionnel)</label>
            <textarea id="al-description" name="description" rows="2" placeholder="Informations complémentaires sur le livreur…"></textarea>
          </div>

          <div class="field">
            <label for="al-mdp" id="label-al-mdp">Mot de passe livreur</label>
            <input id="al-mdp" name="mot_de_passe" type="password" placeholder="Minimum 4 caractères">
            <p class="hint" id="hint-al-mdp">Obligatoire à la création ; laissez vide lors d'une modification pour conserver le mot de passe actuel.</p>
            <p class="error-msg" role="alert" id="erreur-al-mdp"></p>
          </div>

          <div class="form-actions">
            <button class="btn btn--primary" type="submit" id="btn-enregistrer-livreur">Enregistrer</button>
            <button class="btn btn--ghost" type="button" data-fermer-livreur-form>Annuler</button>
          </div>
        </form>
      </dialog>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th scope="col">Livreur</th>
              <th scope="col">E-mail / Contact</th>
              <th scope="col">Zone / Localisation</th>
              <th scope="col">En cours</th>
              <th scope="col">Livrées</th>
              <th scope="col">Statut</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody id="lignes-livreurs"></tbody>
        </table>
      </div>

      <p class="notice notice--info" style="margin-top:var(--sp-4);">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none;margin-top:2px;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
        <span>La création appelle <code>sp_creer_livreur</code> (avec chiffrement AES de la CNI). Seuls les livreurs <strong>Actifs</strong> apparaissent lors de l'attribution d'une commande dans <code>admin-commandes.php</code>.</span>
      </p>
    </div>
  </main>

  <footer class="footer" data-footer-role="admin">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Navigation du rôle">
          <h3>Rôle</h3>
          <ul>
            <li><a href="admin.php">Tableau de bord</a></li>
            <li><a href="admin-produits.php">Produits</a></li>
            <li><a href="admin-commandes.php">Commandes</a></li>
            <li><a href="admin-livreurs.php">Livreurs</a></li>
          </ul>
        </nav>
        <nav aria-label="Assistance">
          <h3>Assistance</h3>
          <ul>
            <li><a href="index.php">Retour à la boutique</a></li>
            <li><a href="contact.html">Contact</a></li>
          </ul>
        </nav>
        <div>
          <h3>Informations</h3>
          <ul>
            <li>Paiement à la livraison uniquement</li>
            <li>Prix en francs CFA (XOF)</li>
            <li>Administration synchronisée MySQL</li>
          </ul>
        </div>
      </div>
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique</p>
    </div>
  </footer>

  <script>
    window.LIVREURS_BDD = <?= json_encode($livreursFormates, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/admin-livreurs.js" defer></script>
</body>
</html>