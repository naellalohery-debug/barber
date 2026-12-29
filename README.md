# Site de réservation coiffeur

## 1. Supabase (offre gratuite)
1. Créer un projet sur supabase.com (région Europe).
2. SQL Editor : coller tout `supabase/schema.sql`, puis Run.
3. Authentication > Users > Add user : e-mail et mot de passe du coiffeur (cocher "Auto confirm"). Copier son UID.
4. SQL Editor : `insert into admins values ('UID_COPIÉ');`
5. Désactiver l'inscription publique (Authentication > Sign In / Providers > Allow new users to sign up).

## 2. Lancer (Node.js 20 ou plus)
    npm install
    copy .env.example .env      (Mac/Linux : cp)
Remplir `.env` avec l'URL du projet et la clé publique "anon" (jamais la clé service_role). Puis :
    npm run dev
Site : http://localhost:5173, admin : http://localhost:5173/#admin

## 3. Mettre en ligne
Importer le dossier dans Vercel ou Netlify (build `npm run build`, dossier `dist`) et ajouter les deux variables.

## Tests avant ouverture
Réserver, réserver le même créneau depuis un 2e téléphone, annuler, ajouter un congé, vérifier qu'un visiteur ne voit aucun rendez-vous.

## À faire ensuite
Confirmation et rappels e-mail/SMS (Edge Function + Resend ou Twilio, SMS payants), envoi de photos via Supabase Storage, grille calendrier, modification en ligne par le client, mention de protection des données.
