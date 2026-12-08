# Fit – persönliche Fitness-Web-App

Mobile Web-App (PWA) für Krafttraining: Einheiten erfassen, Abschluss-Statistik mit Rekorden, Selfie-Share, Dashboard mit Muskel-Heatmap und Trainingsempfehlung. Alle Daten liegen lokal im Browser (IndexedDB); Backup per Export/Import (Mehr → Daten & Backup).

## Entwickeln
```
npm install
npm run dev      # http://localhost:5173 – in der Konsole __seed() lädt Demo-Daten
npm run build
```

## Deployment
Push auf `main` → GitHub Action baut und veröffentlicht auf GitHub Pages
(Repo → Settings → Pages → Source: „GitHub Actions“).

## Auf dem iPhone installieren
Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
