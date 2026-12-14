<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

$erreur_connexion = '';
$erreur_inscription = '';
$onglet_actif = 'connexion';

// Gestion sécurisée du paramètre de redirection (?retour=...)
$retour = trim((string) ($_GET['retour'] ?? $_POST['retour'] ?? ''));
if ($retour !== '' && (str_contains($retour, '://') || str_starts_with($retour, '//'))) {
    $retour = '';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    // ---------------------------------------------------------
    // 1. INSCRIPTION CLIENT
    // ---------------------------------------------------------
    if (isset($_POST['btn_inscription'])) {
        $onglet_actif      = 'inscription';
        $nom_user          = trim((string) ($_POST['nom_inscription'] ?? ''));
        $date_naissance    = trim((string) ($_POST['naissance_inscription'] ?? ''));
        $contact_user      = trim((string) ($_POST['contact_inscription'] ?? ''));
        $email_user        = strtolower(trim((string) ($_POST['email_inscription'] ?? '')));
        $localisation_user = trim((string) ($_POST['localisation_inscription'] ?? ''));
        $motdepasse_user   = (string) ($_POST['mdp_inscription'] ?? '');
        $motdepasse2_user  = (string) ($_POST['mdp2_inscription'] ?? '');
        $conditions        = isset($_POST['conditions']);

        if (
            $email_user === '' || $nom_user === '' || $date_naissance === '' ||
            $contact_user === '' || $localisation_user === '' ||
            $motdepasse_user === '' || $motdepasse2_user === ''
        ) {
            $erreur_inscription = 'Veuillez renseigner tous les champs.';
        } elseif (!filter_var($email_user, FILTER_VALIDATE_EMAIL)) {
            $erreur_inscription = 'Adresse e-mail invalide.';
        } elseif (strlen($motdepasse_user) < 8) {
            $erreur_inscription = 'Le mot de passe doit contenir au moins 8 caractères.';
        } elseif (!preg_match('/[A-Za-z]/', $motdepasse_user) || !preg_match('/\d/', $motdepasse_user)) {
            $erreur_inscription = 'Le mot de passe doit mélanger des lettres et des chiffres.';
        } elseif ($motdepasse_user !== $motdepasse2_user) {
            $erreur_inscription = 'Les mots de passe ne correspondent pas.';
        } elseif (!$conditions) {
            $erreur_inscription = 'Vous devez accepter les conditions générales.';
        } else {
            $stmtClient = $db->prepare('SELECT Id_Client FROM client WHERE LOWER(Email_Client) = ? LIMIT 1');
            $stmtClient->execute([$email_user]);

            $stmtAdmin = $db->prepare('SELECT Id_Admin FROM administrateur WHERE LOWER(Email_Admin) = ? LIMIT 1');
            $stmtAdmin->execute([$email_user]);

            if ($stmtClient->fetch(PDO::FETCH_ASSOC) || $stmtAdmin->fetch(PDO::FETCH_ASSOC)) {
                $erreur_inscription = 'Cet e-mail est déjà utilisé.';
            } else {
                $hashedpassword = password_hash($motdepasse_user, PASSWORD_DEFAULT);

                $insert = $db->prepare(
                    'INSERT INTO client (Nom_Complet, Date_Naissance_Client, Email_Client, Localisation_Client, Contact_Client, Mdp_Client)
                     VALUES (?, ?, ?, ?, ?, ?)'
                );
                $insert->execute([
                    $nom_user,
                    $date_naissance,
                    $email_user,
                    $localisation_user,
                    $contact_user,
                    $hashedpassword
                ]);

                $nouvelIdClient = (int) $db->lastInsertId();

                session_regenerate_id(true);
                unset($_SESSION['admin_id'], $_SESSION['admin_nom'], $_SESSION['livreur_id'], $_SESSION['livreur_nom']);
                $_SESSION['client_id']      = $nouvelIdClient;
                $_SESSION['nom']            = $nom_user;
                $_SESSION['date_naissance'] = $date_naissance;
                $_SESSION['email']          = $email_user;
                $_SESSION['residence']      = $localisation_user;
                $_SESSION['contact']        = $contact_user;

                $destinationClient = ($retour !== '' && !str_starts_with($retour, 'admin') && !str_starts_with($retour, 'livreur'))
                    ? $retour
                    : 'catalogue.php';
                header('Location: ' . $destinationClient);
                exit();
            }
        }
    }

    // ---------------------------------------------------------
    // 2. CONNEXION (ADMINISTRATEUR -> CLIENT -> LIVREUR)
    // ---------------------------------------------------------
    if (isset($_POST['btn_connexion'])) {
        $onglet_actif    = 'connexion';
        $identifiant     = trim((string) ($_POST['email_connexion'] ?? ''));
        $email_lower     = strtolower($identifiant);
        $motdepasse_user = (string) ($_POST['mdp_connexion'] ?? '');

        if ($identifiant === '' || $motdepasse_user === '') {
            $erreur_connexion = 'Veuillez renseigner les informations de connexion.';
        } else {
            // A. Vérification dans la table administrateur
            $stmtAdmin = $db->prepare('SELECT * FROM administrateur WHERE LOWER(Email_Admin) = ? LIMIT 1');
            $stmtAdmin->execute([$email_lower]);
            $admin = $stmtAdmin->fetch(PDO::FETCH_ASSOC);

            if ($admin) {
                if (!password_verify($motdepasse_user, (string) $admin['Mdp_Admin'])) {
                    $erreur_connexion = 'Identifiant ou mot de passe incorrect.';
                } else {
                    session_regenerate_id(true);
                    unset($_SESSION['client_id'], $_SESSION['livreur_id'], $_SESSION['livreur_nom']);
                    $_SESSION['admin_id']  = (int) $admin['Id_Admin'];
                    $_SESSION['admin_nom'] = (string) $admin['NomComplet_Admin'];
                    $_SESSION['nom']       = (string) $admin['NomComplet_Admin'];
                    $_SESSION['email']     = (string) $admin['Email_Admin'];

                    $destinationAdmin = ($retour !== '' && !str_starts_with($retour, 'livreur'))
                        ? $retour
                        : 'admin.php';
                    header('Location: ' . $destinationAdmin);
                    exit();
                }
            } else {
                // B. Vérification dans la table client
                $stmtClient = $db->prepare('SELECT * FROM client WHERE LOWER(Email_Client) = ? LIMIT 1');
                $stmtClient->execute([$email_lower]);
                $verified_user = $stmtClient->fetch(PDO::FETCH_ASSOC);

                if ($verified_user) {
                    if (!password_verify($motdepasse_user, (string) $verified_user['Mdp_Client'])) {
                        $erreur_connexion = 'Identifiant ou mot de passe incorrect.';
                    } else {
                        session_regenerate_id(true);
                        unset($_SESSION['admin_id'], $_SESSION['admin_nom'], $_SESSION['livreur_id'], $_SESSION['livreur_nom']);
                        $_SESSION['client_id']      = (int) $verified_user['Id_Client'];
                        $_SESSION['nom']            = (string) $verified_user['Nom_Complet'];
                        $_SESSION['date_naissance'] = (string) $verified_user['Date_Naissance_Client'];
                        $_SESSION['email']          = (string) $verified_user['Email_Client'];
                        $_SESSION['residence']      = (string) $verified_user['Localisation_Client'];
                        $_SESSION['contact']        = (string) $verified_user['Contact_Client'];

                        $destinationClient = ($retour !== '' && !str_starts_with($retour, 'admin') && !str_starts_with($retour, 'livreur'))
                            ? $retour
                            : 'catalogue.php';
                        header('Location: ' . $destinationClient);
                        exit();
                    }
                } else {
                    // C. Vérification dans la table livreur (Actif = 1)
                    $stmtLiv = $db->prepare('
                        SELECT * FROM livreur
                        WHERE (LOWER(Email_Livreur) = ? OR Contact_Livreur = ? OR LOWER(NomComplet_Livreur) = ?)
                          AND Actif = 1
                        LIMIT 1
                    ');
                    $stmtLiv->execute([$email_lower, $identifiant, $email_lower]);
                    $livreur = $stmtLiv->fetch(PDO::FETCH_ASSOC);

                    if ($livreur && password_verify($motdepasse_user, (string) $livreur['Mdp_Livreur'])) {
                        session_regenerate_id(true);
                        unset($_SESSION['admin_id'], $_SESSION['admin_nom'], $_SESSION['client_id']);
                        $_SESSION['livreur_id']  = (int) $livreur['Id_Livreur'];
                        $_SESSION['livreur_nom'] = (string) $livreur['NomComplet_Livreur'];
                        $_SESSION['nom']         = (string) $livreur['NomComplet_Livreur'];
                        $_SESSION['email']       = (string) ($livreur['Email_Livreur'] ?? '');

                        $destinationLivreur = ($retour !== '' && !str_starts_with($retour, 'admin'))
                            ? $retour
                            : 'livreur.php';
                        header('Location: ' . $destinationLivreur);
                        exit();
                    }

                    $erreur_connexion = 'Identifiant ou mot de passe incorrect.';
                }
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="fr">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Connexion / Inscription — APPSTORE</title>
  <meta name="description"
    content="Connectez-vous à votre espace APPSTORE ou créez un compte client pour commander et suivre vos livraisons.">
  <meta name="theme-color" content="#f3f5f9">
  <link rel="icon"
    href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛍️</text></svg>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link
    href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
    rel="stylesheet">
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
        <a class="icon-btn" href="connexion.php" data-lien-compte aria-label="Compte" title="Compte"><svg
            width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg></a>
        <button class="icon-btn" type="button" data-ouvrir-tiroir aria-haspopup="dialog" aria-label="Ouvrir le panier">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          <span class="badge" data-badge-panier hidden>0</span>
        </button>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false"
          aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu" class="auth-main">
    <h1 class="page-head"
      style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;">
      Connexion ou inscription — APPSTORE
    </h1>
    <div class="container">
      <div class="auth-sheet">

        <aside class="auth-visual">
          <div class="auth-scene" aria-hidden="true">
            <div class="auth-mock">
              <div class="auth-mock__bar">
                <span class="mock-dot mock-dot--r"></span>
                <span class="mock-dot mock-dot--o"></span>
                <span class="mock-dot mock-dot--g"></span>
                <span class="mock-url">appstore.ci</span>
              </div>
              <div class="auth-mock__body">
                <div class="auth-mock__side">
                  <span class="mock-logo"></span>
                  <span class="mock-bar"></span>
                  <span class="mock-bar mock-bar--court"></span>
                  <span class="mock-bar"></span>
                </div>
                <div class="auth-mock__content">
                  <span class="mock-search"></span>
                  <div class="mock-grid">
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--1"></span><span
                        class="mock-tile__bar"></span></div>
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--2"></span><span
                        class="mock-tile__bar"></span></div>
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--3"></span><span
                        class="mock-tile__bar"></span></div>
                    <div class="mock-tile"><span class="mock-tile__img mock-tile__img--4"></span><span
                        class="mock-tile__bar"></span></div>
                  </div>
                </div>
              </div>
            </div>

            <div class="auth-float auth-float--check">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--clr-success)" stroke-width="2.4"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <div class="auth-float auth-float--colis">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--clr-primary)" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
                <path d="M3 8l9 5 9-5M12 13v8" />
              </svg>
            </div>
            <div class="auth-float auth-float--ring"></div>
            <div class="auth-float auth-float--sq"></div>
            <div class="auth-float auth-float--sq2"></div>
          </div>

          <h2 class="auth-visual__titre">Commandez. Payez à la livraison.</h2>
          <p class="auth-visual__texte">
            Suivez vos commandes en temps réel, gardez vos favoris et vos adresses,
            et recevez vos colis en 24 – 48 h partout en Côte d'Ivoire.
          </p>
        </aside>

        <div class="auth-panel">
          <a class="logo auth-logo" href="index.php"
            aria-label="Retour à l'accueil APPSTORE">APPSTORE<span>.</span></a>

          <div class="tabs tabs--auth" role="tablist" aria-label="Connexion ou inscription">
            <button role="tab" id="tab-connexion"
              aria-selected="<?= $onglet_actif === 'connexion' ? 'true' : 'false' ?>"
              aria-controls="panneau-connexion" type="button"
              <?= $onglet_actif !== 'connexion' ? 'tabindex="-1"' : '' ?>>Connexion</button>
            <button role="tab" id="tab-inscription"
              aria-selected="<?= $onglet_actif === 'inscription' ? 'true' : 'false' ?>"
              aria-controls="panneau-inscription" type="button"
              <?= $onglet_actif !== 'inscription' ? 'tabindex="-1"' : '' ?>>Inscription</button>
          </div>

          <!-- Panneau Connexion -->
          <section id="panneau-connexion" role="tabpanel" aria-labelledby="tab-connexion"
            <?= $onglet_actif !== 'connexion' ? 'hidden' : '' ?>>
            <?php if ($erreur_connexion !== ''): ?>
              <p class="error-msg" role="alert" data-show="true" style="margin-bottom:12px;">
                <?= htmlspecialchars($erreur_connexion, ENT_QUOTES, 'UTF-8') ?>
              </p>
            <?php endif; ?>

            <form class="form-card form-card--auth" id="form-connexion" novalidate method="POST" action="">
              <input type="hidden" name="retour" value="<?= htmlspecialchars($retour, ENT_QUOTES, 'UTF-8') ?>">

              <div class="field">
                <label for="email-connexion">Adresse e-mail (ou contact livreur)</label>
                <input id="email-connexion" aria-describedby="erreur-email-connexion" type="text" autocomplete="username"
                  spellcheck="false" placeholder="Ex. aya.traore@example.com" name="email_connexion"
                  value="<?= htmlspecialchars($_POST['email_connexion'] ?? '', ENT_QUOTES, 'UTF-8') ?>" required>
                <p class="error-msg" role="alert" id="erreur-email-connexion"></p>
              </div>

              <div class="field">
                <label for="mdp-connexion">Mot de passe</label>
                <div class="input-wrap">
                  <input id="mdp-connexion" aria-describedby="erreur-mdp-connexion" type="password"
                    autocomplete="current-password" placeholder="••••••••" required name="mdp_connexion">
                  <button class="password-toggle" type="button" data-toggle-password="mdp-connexion"
                    aria-label="Afficher le mot de passe" aria-pressed="false">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                <p class="error-msg" role="alert" id="erreur-mdp-connexion"></p>
              </div>

              <button class="line-remove" type="button" id="lien-mdp-oublie" style="align-self:start;">Mot de passe
                oublié ?</button>
              <button class="btn btn--primary" type="submit" name="btn_connexion">Se connecter</button>
            </form>

            <p class="auth-switch">Pas encore de compte client ?
              <button type="button" data-bascule-tab="tab-inscription">Créer un compte</button>
            </p>
          </section>

          <!-- Panneau Inscription -->
          <section id="panneau-inscription" role="tabpanel" aria-labelledby="tab-inscription"
            <?= $onglet_actif !== 'inscription' ? 'hidden' : '' ?>>
            <?php if ($erreur_inscription !== ''): ?>
              <p class="error-msg" role="alert" data-show="true" style="margin-bottom:12px;">
                <?= htmlspecialchars($erreur_inscription, ENT_QUOTES, 'UTF-8') ?>
              </p>
            <?php endif; ?>

            <form class="form-card form-card--auth" id="form-inscription" novalidate method="POST" action="">
              <input type="hidden" name="retour" value="<?= htmlspecialchars($retour, ENT_QUOTES, 'UTF-8') ?>">

              <div class="field">
                <label for="nom-inscription">Nom complet</label>
                <input id="nom-inscription" aria-describedby="erreur-nom-inscription" type="text" autocomplete="name"
                  placeholder="Ex. Aya Traoré" required name="nom_inscription"
                  value="<?= htmlspecialchars($_POST['nom_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                <p class="error-msg" role="alert" id="erreur-nom-inscription"></p>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="naissance-inscription">Date de naissance</label>
                  <input id="naissance-inscription" aria-describedby="erreur-naissance-inscription" type="date"
                    autocomplete="bday" required name="naissance_inscription"
                    value="<?= htmlspecialchars($_POST['naissance_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                  <p class="error-msg" role="alert" id="erreur-naissance-inscription"></p>
                </div>
                <div class="field">
                  <label for="contact-inscription">Contact (téléphone)</label>
                  <input id="contact-inscription" aria-describedby="erreur-contact-inscription" type="tel"
                    inputmode="tel" autocomplete="tel" placeholder="Ex. +225 05 44 55 66 77" required spellcheck="false"
                    name="contact_inscription"
                    value="<?= htmlspecialchars($_POST['contact_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                  <p class="error-msg" role="alert" id="erreur-contact-inscription"></p>
                </div>
              </div>

              <div class="field">
                <label for="email-inscription">Adresse e-mail (unique)</label>
                <input id="email-inscription" aria-describedby="erreur-email-inscription" type="email"
                  autocomplete="email" spellcheck="false" placeholder="Ex. aya.traore@example.com" required
                  name="email_inscription"
                  value="<?= htmlspecialchars($_POST['email_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                <p class="error-msg" role="alert" id="erreur-email-inscription"></p>
              </div>

              <div class="field">
                <label for="localisation-inscription">Localisation</label>
                <input id="localisation-inscription" aria-describedby="erreur-localisation-inscription" type="text"
                  autocomplete="address-level2" placeholder="Ex. Treichville, Abidjan" required
                  name="localisation_inscription"
                  value="<?= htmlspecialchars($_POST['localisation_inscription'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                <p class="error-msg" role="alert" id="erreur-localisation-inscription"></p>
              </div>

              <div class="form-row">
                <div class="field">
                  <label for="mdp-inscription">Mot de passe</label>
                  <div class="input-wrap">
                    <input id="mdp-inscription" aria-describedby="erreur-mdp-inscription" type="password"
                      autocomplete="new-password" placeholder="8 caractères minimum" required name="mdp_inscription">
                    <button class="password-toggle" type="button" data-toggle-password="mdp-inscription"
                      aria-label="Afficher le mot de passe" aria-pressed="false">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </div>
                  <p class="hint">8 caractères minimum, avec lettres et chiffres.</p>
                  <p class="error-msg" role="alert" id="erreur-mdp-inscription"></p>
                </div>
                <div class="field">
                  <label for="mdp2-inscription">Confirmer le mot de passe</label>
                  <div class="input-wrap">
                    <input id="mdp2-inscription" aria-describedby="erreur-mdp2-inscription" type="password"
                      autocomplete="new-password" placeholder="••••••••" required name="mdp2_inscription">
                    <button class="password-toggle" type="button" data-toggle-password="mdp2-inscription"
                      aria-label="Afficher le mot de passe" aria-pressed="false">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    </button>
                  </div>
                  <p class="error-msg" role="alert" id="erreur-mdp2-inscription"></p>
                </div>
              </div>

              <label class="checkbox">
                <input type="checkbox" name="conditions" value="1" <?= isset($_POST['conditions']) ? 'checked' : '' ?> required>
                <span>J'accepte les conditions générales d'utilisation et de livraison à la réception.</span>
              </label>
              <p class="error-msg" role="alert" id="erreur-conditions"></p>

              <button class="btn btn--primary" type="submit" name="btn_inscription">Créer mon compte</button>
            </form>

            <p class="auth-switch">Déjà inscrit ?
              <button type="button" data-bascule-tab="tab-connexion">Se connecter</button>
            </p>
          </section>
        </div>

      </div>
    </div>
  </main>

  <script src="js/ui.js" defer></script>
  <script src="js/connexion.js" defer></script>
</body>

</html>