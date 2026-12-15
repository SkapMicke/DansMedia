# DansMedia Studio

Öppna https://simons-dansmedia.vercel.app/admin.html i Safari eller Chrome och lägg till på hemskärmen. Lösenordet är en hemlig miljövariabel ADMIN_PASSWORD i Vercels produktionsprojekt simons-dansmedia. Spara det i lösenordshanteraren. Byt det genom att ändra variabeln och publicera om. Vid byte nollställs kopplingen mellan tidigare gilla och webbläsaren.

Under Sidor väljer du en huvudsida och trycker på markerat innehåll. Välj Återställ original för att ta bort en ändring. Ändringar av sidstruktur i kod kan flytta fält eftersom de följer ordningen i HTML. Bibliotekets Dölj styr portfolion. Lokala bildfiler, andra sidor och tidigare delade filadresser kan fortfarande visa materialet. Dela länken från filmspelaren för bestående länkar.

## Publicera kodändringar från projektmappen

Kör npm ci och vid ändrade lokala album npm run build. Kontrollera att .vercel/project.json pekar på simons-dansmedia. Kör sedan

    node scripts/mobile-stage.mjs
    vercel deploy --cwd .vercel/stage-films --prod

Endast denna byggväg innehåller Studio, API, katalog och optimerade bilder tillsammans. Använd en tom stagingmapp vid borttagna lokala filer. Den äldre Supabase-guiden och scripts/gallery.sql används inte i denna version. Inga produktionshemligheter ska kopieras till stage. GitHub publicerar inte automatiskt.

## Lagring

Privata Vercel Blob dansmedia-data innehåller media/ och state/v1.json. Vid första ändringen per UTC-dygn sparas föregående JSON i backups/ med 30 dagars livslängd. Kopian täcker text, metadata, kommentarer och gilla. Spara originalfiler separat och exportera lagringen regelbundet för oberoende backup. Återställning kräver manuell kontroll och kopiering i lagringen. Bevaka lagringsutrymme och trafik i Vercel. Den gemensamma JSON-filen är avsedd för små datamängder. Kommentarer är offentliga och namn är inte verifierade. Gilla räknas per webbläsare.
