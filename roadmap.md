# Roadmap

- [x] Détecter les appareils simultanés et alerter sur les nouvelles connexions administrateur, sans blocage automatique
- [x] Exiger une référence Wave unique vérifiée avant confirmation et permettre les signalements ; empêcher les métadonnées de vérification falsifiées à l’inscription d’une demande
- [x] Proposer la double authentification administrateur et activer la protection des mots de passe compromis ; activation personnelle du second code requise
- [x] Conserver les limites du service sans limite d’inscription par réseau, conformément au choix confirmé
- [ ] Ajouter un CAPTCHA réel : configuration du fournisseur non disponible avec les outils actuels ; anti-robot existant conservé
- [x] Exécuter 19 tests de règles locales et 9 contrôles de sécurité déployés en lecture seule, y compris droits de lecture, refus d’écriture directe et unicité des références
- [ ] Vérifier les paiements, les alertes et les codes depuis une session réelle : création du compte de test refusée

- [x] Renforcer le formulaire d’inscription : règles, confirmation, force et erreurs
- [x] Ajouter la récupération par email et la page publique de nouveau mot de passe
- [x] Vérifier 12 tests, inscription réelle jusqu’au catalogue, connexion acceptée/refusée, demande de récupération et lien absent ; affichage mobile/ordinateur vérifié
- [ ] Vérifier une réinitialisation depuis l’email reçu : nécessite un lien reçu dans une boîte accessible
- [ ] Aligner les exigences de mot de passe côté service d’authentification : réglage réservé au propriétaire dans More → Users → Auth settings → Email (8 caractères, majuscule, chiffre, spécial)

- [x] Afficher l’invitation aux notifications après création du compte ou prochaine connexion, sans exiger l’installation
- [x] Garder le bouton manuel et vérifier inscription, reconnexion, actualisation et message iPhone sur écran mobile ; autorisation native et réception sur téléphone réel non vérifiées

- [x] Éviter les onglets blancs Wave et restaurer la demande au retour du paiement
- [x] Vérifier document, abonnement et réouverture en Chrome mobile simulé : un seul onglet, capture retrouvée après retour et actualisation ; ouverture de l’application Wave sur téléphone réel non vérifiée

- [x] Remplacer les téléchargements par des fichiers directs sans nouvel onglet
- [x] Vérifier PDF et image depuis un compte connecté, sans nouvel onglet, sur écran mobile ; feuille iOS vérifiée par test, appareils Safari/Chrome réels non disponibles

- [x] Ajouter la suppression du compte depuis le profil et l’administration
- [x] Vérifier la suppression sécurisée et la réinscription avec le même Gmail

- [x] Supprimer la confirmation email et aller directement aux informations étudiant
- [x] Vérifier une inscription complète jusqu’au catalogue et la persistance de connexion

- [x] Supprimer l’approbation à l’inscription et ouvrir les accès en attente
- [x] Adapter le formulaire et les messages à l’accès immédiat
- [x] Vérifier les règles, le catalogue connecté et préserver les accès payants (nouvelle inscription complète non testée : session disponible administrateur)

- [x] Ajouter la durée configurable et les dates d’expiration des abonnements
- [x] Révoquer l’accès à expiration et notifier l’étudiant
- [x] Vérifier les règles par tests et sauvegarder une durée depuis le compte administrateur

- [x] Ajouter la visionneuse intégrée PDF et image
- [x] Connecter la consultation et le téléchargement original
- [x] Vérifier le rendu mobile, les interactions et la compilation
- [x] Remplacer la marque LicenceHub par CorrigéPro
- [x] Ajouter le filigrane étudiant aux documents consultés
- [x] Vérifier les visionneuses PDF et image sur mobile et ordinateur
