# Simons DansMedia

Installera beroendena med `npm install` och kör `npm run build` efter att bilder har lagts till eller ändrats. Bygget kräver Node.js 20.9 eller senare och skapar portfoliokatalogen samt optimerade bildversioner i `assets/portfolio-previews/`. Originalbilderna ändras inte.

Bildversionerna genereras även vid Vercel-bygget och ska inte checkas in i Git. Kör bygget innan webbplatsen visas lokalt.

Textfiler som bara innehåller en platshållare hoppas över med en varning; andra bilder som inte kan läsas stoppar bygget.

Vercel-bygget kopierar därefter webbplatsens filer till `public/`, som är publiceringskatalogen. Samma steg kan köras lokalt med `npm run build` följt av `node scripts/build-site.mjs`.
