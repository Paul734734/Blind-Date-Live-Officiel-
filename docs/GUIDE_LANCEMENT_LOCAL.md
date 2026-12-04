# BLIND DATE LIVE — Guide de lancement en local (Ubuntu)

Ce guide explique comment décompresser le projet, démarrer la base de données, lancer les tests du backend, démarrer l'API puis tester le frontend avec un duo.

## 1. Décompresser le projet

```bash
cd ~/Téléchargements        # ou ~/Downloads selon ta langue
sudo apt install -y unzip
unzip blind-date-live-backend-v1.zip -d ~/
cd ~/blind-date-live
```

## 2. Installer et démarrer PostgreSQL, puis créer les bases

```bash
sudo apt install -y postgresql
sudo service postgresql start
sudo -u postgres psql -c "CREATE USER bdl WITH PASSWORD 'bdl' SUPERUSER;" \
  -c "CREATE DATABASE bdl OWNER bdl;" \
  -c "CREATE DATABASE bdl_test OWNER bdl;"
```

Si PostgreSQL est déjà installé, ne refais que la création de l'utilisateur et des bases. Si une base existe déjà, l'erreur « already exists » est sans gravité.

## 3. Lancer les tests du backend (31 tests)

```bash
cd ~/blind-date-live/server
npm install
npm test
```

Les tests utilisent uniquement la base `bdl_test` et la réinitialisent à chaque exécution. Ils ne touchent pas à la base `bdl`. Résultat attendu : `31 passed`.

## 4. Démarrer l'API

```bash
cd ~/blind-date-live/server
npm start
```

L'API écoute sur `http://localhost:3001` et crée les tables automatiquement au démarrage. Laisse ce terminal ouvert.

## 4 bis. Charger la semaine 1 de jeux

Dans un autre terminal, donne le dimanche qui précède la semaine (le jeu du lundi s'ouvre ce dimanche à 20 h, heure du Cameroun) :

```bash
cd ~/blind-date-live/server
npm run seed -- 2026-12-06
```

La commande programme les 10 manches (5 jours × 2) et peut être relancée sans doublons. Le contenu à relire est dans `docs/SEMAINE_1_A_RELIRE.md`.

## 5. Test rapide de l'API (dans un autre terminal)

```bash
curl -X POST localhost:3001/api/auth/register -H "Content-Type: application/json" \
  -d '{"email":"paul@test.cm","password":"motdepasse1","firstName":"Paul"}'
```

Réponse attendue : un objet JSON avec `id`, `email`, `first_name` et `role`.

## 6. Lancer le frontend

Tu peux tester tous les jeux de la semaine 1 dès maintenant, sans base de données :

- **Défi du jour** (onglet Défis) : choisis le jour (Lundi → Vendredi), tu vois les deux manches, tu lis les **Règles** puis tu cliques **Jouer**. Un compte à rebours de **10 secondes** (« Préparez-vous ») précède le jeu ; chaque question laisse **45 secondes** pour répondre.
- Deux modes : **🤖 Partenaire simulé** (l'ordinateur joue l'autre) ou **👫 Je joue les deux rôles** (tu passes l'appareil entre les deux partenaires).
- **Découvrir** : programme des 13 semaines et bouton « ▶ Jouer ce jour ».
- Les scores de test restent dans ton navigateur. « Réinitialiser mes scores de test » les efface.
- Tests automatiques de l'interface : `npm test` à la racine du projet (22 tests).

```bash
cd ~/blind-date-live
npm install
npm run dev
```

Ouvre ensuite l'adresse affichée dans le terminal, en général `http://localhost:5173`.

> Pour l'instant, le frontend n'est pas encore connecté à l'API : il enregistre ses données dans le navigateur (localStorage). Les comptes et les duos créés dans le frontend n'existent donc pas dans la base PostgreSQL.

## 7. Tester un duo dans le frontend

La page **Défis** exige un duo actif. Un duo devient actif quand un deuxième compte rejoint le code et que le créateur accepte la demande.

**Important :** garde les deux comptes dans le même navigateur et le même profil. Une fenêtre privée ou un autre profil Chrome a un stockage séparé et ne trouvera pas le code.

1. Dans ton Chrome, clique sur l'icône de déconnexion (à côté de la cloche).
2. Crée un deuxième compte, par exemple `partenaire@test.cm`, et passe l'onboarding.
3. Va dans **Profil → Espace Nous** (ou « Gérer mon duo »), choisis de rejoindre un duo et saisis le code à 6 caractères affiché sur le premier compte (par exemple `Z5B3RS`). Si le code a expiré (validité 48 h), clique sur **Nouveau code** depuis le premier compte.
4. Déconnecte-toi, puis reconnecte-toi avec ton premier compte.
5. Tu verras la demande d'association : accepte-la. Le duo devient actif et la page **Défis** s'ouvre.
6. Pour jouer en tant que partenaire, déconnecte-toi et reconnecte-toi sur le deuxième compte.

Chaque compte joue une fois par fenêtre de 24 h (ouverture à 20 h). Pour que le duo ait un résultat, les deux comptes doivent donc valider leur participation, chacun leur tour.

## Dépannage

| Problème | Solution |
|---|---|
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL est arrêté : `sudo service postgresql start` |
| `npm: command not found` | Installer Node 20 ou plus récent |
| Le code de duo est refusé | Vérifie que tu es dans le même navigateur et le même profil, et que le code n'a pas expiré |
| Les tests échouent à la connexion | Vérifie que les bases `bdl` et `bdl_test` existent (étape 2) |
