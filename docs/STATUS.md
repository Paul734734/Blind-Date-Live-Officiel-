# État d'avancement (backend)

## Terminé et testé (npm --prefix server test : 22 tests)
- Schéma PostgreSQL (server/src/db/schema.sql) : users, sessions, duos, games (versionnés), questions, jours de compétition (fenêtre 24 h imposée par CHECK), sessions de jeu, résultats, registre XP idempotent, gel hebdo, qualifications, audit.
- Auth (scrypt, sessions hachées, rate-limit login/inscription), rôles user/admin.
- Duos : code 6 caractères (48 h), rejoindre, confirmation par le créateur, 1 duo ouvert par personne.
- Fenêtre 20 h → +24 h contrôlée par le serveur (horloge injectable), participation asynchrone, sauvegarde progressive, reprise, validation unique, refus après expiration.
- Moteur de notation des 10 jeux (fonctions pures) + modificateurs (×1,5 vendredi, mort subite + bonus XP unique, mise quitte ou double via registre XP).
- Participations incomplètes : aucun score inventé (politique configurable par jeu).
- Jeux gratuits : XP seulement, sans effet sur le classement.
- Classement couples (écart avec la 6e place), gel + Top 6 en transaction, correction admin journalisée.

## Non fait (prochaines phases)
Contenu des jeux (questions), interface/API d'administration complète, modes à rôles (Tabou, Bluff : saisie des anecdotes), Décathlon composé depuis l'admin, classement individuel testé, Mur des 10, remplaçants, messagerie, timeline, notifications, abonnements/paiements, OTP, OAuth, e-mail, push, stockage, OpenAPI, connexion du frontend (toujours en localStorage).
