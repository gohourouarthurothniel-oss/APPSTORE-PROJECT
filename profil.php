<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

function detruireSessionClient(): void
{
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            time() - 42000,
            $params['path'],
            $params['domain'],
            (bool) $params['secure'],
            (bool) $params['httponly']
        );
    }
    session_destroy();
}

// Traitement AJAX de déconnexion (fallback si deconnexion.php est absent ou déplacé)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'deconnexion') {
    detruireSessionClient();
    if (!empty($_SERVER['HTTP_X_REQUESTED_WITH'])) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ok' => true, 'redirect' => 'connexion.php']);
        exit;
    }
    header('Location: connexion.php');
    exit;
}

if (empty($_SESSION['client_id'])) {
    header('Location: connexion.php?retour=' . urlencode('profil.php'));
    exit;
}

$idClient = (int) $_SESSION['client_id'];

// Traitement AJAX de mise à jour du profil via sp_modifier_profil_client
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'update_profil') {
    header('Content-Type: application/json; charset=utf-8');

    $nom = trim((string) ($_POST['nom'] ?? ''));
    $contact = trim((string) ($_POST['contact'] ?? ''));
    $localisation = trim((string) ($_POST['localisation'] ?? ''));

    if ($nom === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'message' => 'Le nom complet est obligatoire.']);
        exit;
    }

    if (strlen(preg_replace('/\D/', '', $contact) ?? '') < 8) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'message' => 'Le numéro de contact est invalide.']);
        exit;
    }

    if ($localisation === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'message' => 'La localisation est obligatoire.']);
        exit;
    }

    try {
        $stmtCurrent = $db->prepare('CALL sp_profil_client(:id_client)');
        $stmtCurrent->bindValue(':id_client', $idClient, PDO::PARAM_INT);
        $stmtCurrent->execute();
        $currentRow = $stmtCurrent->fetch(PDO::FETCH_ASSOC);
        while ($stmtCurrent->nextRowset()) {
        }
        $stmtCurrent->closeCursor();

        if (!$currentRow) {
            http_response_code(404);
            echo json_encode(['ok' => false, 'message' => 'Profil client introuvable.']);
            exit;
        }

        $dateNaissance = (string) ($currentRow['Date_Naissance_Client'] ?? '');

        $stmtUpd = $db->prepare('CALL sp_modifier_profil_client(:id_client, :nom, :date_naissance, :localisation, :contact)');
        $stmtUpd->bindValue(':id_client', $idClient, PDO::PARAM_INT);
        $stmtUpd->bindValue(':nom', $nom, PDO::PARAM_STR);
        if ($dateNaissance !== '') {
            $stmtUpd->bindValue(':date_naissance', $dateNaissance, PDO::PARAM_STR);
        } else {
            $stmtUpd->bindValue(':date_naissance', null, PDO::PARAM_NULL);
        }
        $stmtUpd->bindValue(':localisation', $localisation, PDO::PARAM_STR);
        $stmtUpd->bindValue(':contact', $contact, PDO::PARAM_STR);
        $stmtUpd->execute();
        $updatedRow = $stmtUpd->fetch(PDO::FETCH_ASSOC) ?: [];
        while ($stmtUpd->nextRowset()) {
        }
        $stmtUpd->closeCursor();

        $nomFinal = (string) ($updatedRow['Nom_Complet'] ?? $nom);
        $contactFinal = (string) ($updatedRow['Contact_Client'] ?? $contact);
        $localisationFinal = (string) ($updatedRow['Localisation_Client'] ?? $localisation);

        $_SESSION['nom'] = $nomFinal;
        $_SESSION['client_nom'] = $nomFinal;
        $_SESSION['contact'] = $contactFinal;
        $_SESSION['client_contact'] = $contactFinal;
        $_SESSION['residence'] = $localisationFinal;
        $_SESSION['client_ville'] = $localisationFinal;

        echo json_encode([
            'ok' => true,
            'message' => 'Profil mis à jour avec succès.',
            'profil' => [
                'id'           => $idClient,
                'nom'          => $nomFinal,
                'email'        => (string) ($currentRow['Email_Client'] ?? ''),
                'contact'      => $contactFinal,
                'localisation' => $localisationFinal,
            ],
        ]);
    } catch (PDOException $e) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'message' => $e->getMessage()]);
    }
    exit;
}

// Chargement initial du profil via sp_profil_client
$stmtProfil = $db->prepare('CALL sp_profil_client(:id_client)');
$stmtProfil->bindValue(':id_client', $idClient, PDO::PARAM_INT);
$stmtProfil->execute();
$profilRow = $stmtProfil->fetch(PDO::FETCH_ASSOC);
while ($stmtProfil->nextRowset()) {
}
$stmtProfil->closeCursor();

if (!$profilRow) {
    detruireSessionClient();
    header('Location: connexion.php');
    exit;
}

$profilData = [
    'id'           => (int) ($profilRow['Id_Client'] ?? $idClient),
    'nom'          => (string) ($profilRow['Nom_Complet'] ?? ''),
    'email'        => (string) ($profilRow['Email_Client'] ?? ''),
    'contact'      => (string) ($profilRow['Contact_Client'] ?? ''),
    'localisation' => (string) ($profilRow['Localisation_Client'] ?? ''),
];

$_SESSION['nom'] = $profilData['nom'];
$_SESSION['client_nom'] = $profilData['nom'];
$_SESSION['contact'] = $profilData['contact'];
$_SESSION['client_contact'] = $profilData['contact'];
$_SESSION['residence'] = $profilData['localisation'];
$_SESSION['client_ville'] = $profilData['localisation'];
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mon profil — APPSTORE</title>
  <meta name="description" content="Consultez et mettez à jour vos informations personnelles sur APPSTORE.">
  <meta name="theme-color" content="#f3f5f9">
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

      <nav class="nav" aria-label="Navigation principale">
        <ul class="nav__list">
          <li><a href="index.php">Accueil</a></li>
          <li><a href="catalogue.php">Catalogue</a></li>
          <li><a href="contact.php">Contact</a></li>
          <?php if (!empty($_SESSION['client_id'])): ?>
            <li><a href="commandes.php">Mes commandes</a></li>
          <?php endif; ?>
        </ul>
      </nav>

      <div class="header__actions">
        <a class="icon-btn" href="profil.php" data-lien-compte aria-label="Espace client" title="Espace client">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>
          </svg>
        </a>
        <button class="icon-btn" type="button" data-ouvrir-tiroir aria-haspopup="dialog" aria-label="Ouvrir le panier">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
          </svg>
          <span class="badge" data-badge-panier hidden>0</span>
        </button>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false" aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18"/>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu">
    <div class="container">
      <header class="page-head">
        <div>
          <h1>Mon profil</h1>
          <p id="bienvenue-profil">Bienvenue, <?= htmlspecialchars($profilData['nom'] !== '' ? $profilData['nom'] : 'Client', ENT_QUOTES, 'UTF-8') ?> !</p>
        </div>
        <div style="display:flex;gap:var(--sp-3);flex-wrap:wrap;align-items:center;">
          <a class="btn btn--ghost" href="commandes.php">Mes commandes</a>
          <a class="btn btn--ghost" href="catalogue.php">Catalogue</a>
        </div>
      </header>

      <div class="checkout" style="grid-template-columns:minmax(0, 720px);">
        <form class="form-card" id="form-profil" method="POST" action="profil.php" novalidate>
          <h2>Mes informations</h2>

          <div class="field">
            <label for="profil-email">Adresse e-mail</label>
            <input id="profil-email" name="email" type="email" readonly
                   value="<?= htmlspecialchars($profilData['email'], ENT_QUOTES, 'UTF-8') ?>">
            <p class="hint">L'adresse e-mail est liée à votre identifiant de connexion.</p>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="profil-nom">Nom complet</label>
              <input id="profil-nom" name="nom" type="text" autocomplete="name" required
                     value="<?= htmlspecialchars($profilData['nom'], ENT_QUOTES, 'UTF-8') ?>"
                     placeholder="Ex. Koffi Jean-Eudes">
              <p class="error-msg" role="alert" id="erreur-profil-nom"></p>
            </div>

            <div class="field">
              <label for="profil-contact">Contact (téléphone)</label>
              <input id="profil-contact" name="contact" type="tel" inputmode="tel" autocomplete="tel" required
                     value="<?= htmlspecialchars($profilData['contact'], ENT_QUOTES, 'UTF-8') ?>"
                     placeholder="Ex. +225 07 07 07 07 07">
              <p class="error-msg" role="alert" id="erreur-profil-contact"></p>
            </div>
          </div>

          <div class="field">
            <label for="profil-localisation">Localisation</label>
            <input id="profil-localisation" name="localisation" type="text" autocomplete="address-level2" required
                   value="<?= htmlspecialchars($profilData['localisation'], ENT_QUOTES, 'UTF-8') ?>"
                   placeholder="Ex. Yamoussoukro / Cocody">
            <p class="error-msg" role="alert" id="erreur-profil-localisation"></p>
          </div>

          <div class="form-actions">
            <button class="btn btn--primary" type="submit" id="btn-enregistrer-profil">Enregistrer les modifications</button>
            <button class="btn btn--ghost" type="button" id="btn-deconnexion-profil" data-deconnexion style="color:var(--clr-danger);border-color:rgba(217,45,32,.25);background:rgba(217,45,32,.06);">Se déconnecter</button>
          </div>

          <p class="notice notice--info" style="margin-top:var(--sp-4);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none;margin-top:2px;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
            <span>Le mot de passe et la date de naissance ne sont modifiables que par le Back-end (validation du mot de passe actuel obligatoire).</span>
          </p>
        </form>
      </div>
    </div>
  </main>

  <footer class="footer" data-footer-role="client">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Espace client du pied de page">
          <h3>Espace client</h3>
          <ul>
            <li><a href="profil.php">Mon profil</a></li>
            <li><a href="commandes.php">Mes commandes</a></li>
            <li><a href="panier.php">Mon panier</a></li>
            <li><a href="contact.php">Contact</a></li>
          </ul>
        </nav>
        <nav aria-label="Navigation du pied de page">
          <h3>Navigation</h3>
          <ul>
            <li><a href="index.php">Accueil</a></li>
            <li><a href="catalogue.php">Catalogue</a></li>
            <li><a href="contact.php">Contact</a></li>
          </ul>
        </nav>
        <div>
          <h3>Informations</h3>
          <ul>
            <li>Paiement à la livraison uniquement</li>
            <li>Prix en francs CFA (XOF)</li>
            <li>Livraison 24 – 48 h</li>
          </ul>
        </div>
      </div>
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique · Synchronisé MySQL</p>
    </div>
  </footer>

  <script>
    window.PROFIL_CLIENT_BDD = <?= json_encode($profilData, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/profil.js" defer></script>
</body>
</html>