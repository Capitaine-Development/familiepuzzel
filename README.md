# De verdwenen kerstmis: de familiepuzzel

Eén grote tafel met 88 losse stukjes. Iedereen opent dezelfde link, kiest zijn naam en sleept stukjes naar hun plek. Alles is live te zien bij de anderen. Geen buildstap, geen npm, geen database.

## Online zetten

1. **Namen:** vul in `config.js` de dertien namen in. De Supabase-gegevens staan er al in.
2. **Vercel:** voer in deze map `npx vercel --prod` uit. Kies als framework *Other*, zonder build command.
3. **Domein:** voeg je domein toe bij *Project > Settings > Domains* en zet het DNS-record dat Vercel toont bij je domeinbeheerder.
4. **Toegang:** open de link in een privévenster. Vraagt hij om een Vercel-login, zet dan *Settings > Deployment Protection* uit.
5. **Realtime:** zie je elkaar niet bewegen, controleer dan in Supabase bij *Realtime > Settings* of *Allow public access* aanstaat.

## Links

- `https://jouw-domein/` is de echte puzzel (kamer `kerstavond`).
- `...?kamer=test` is een aparte tafel om te oefenen. Test nooit in de echte kamer.
- `...?scherm=1` toont de hele tafel op een tv, beamer of laptop, zonder zelf mee te spelen.
- `...?wie=5` kiest meteen speler 5. Handig om iedereen een eigen link te sturen.

## Goed om te weten

- Er wordt niets centraal opgeslagen. De stand leeft in de open browsers, en elk apparaat onthoudt de laatste stand. Zolang er iemand meedoet, of iemand van de vorige keer terugkomt, gaat de puzzel verder.
- Iedereen met de link kan meespelen en de namen zien. Er is geen login.
- Halverwege valt bij iedereen de stroom uit. Dat hoort zo.
- Als de puzzel af is, kan iedereen op de sleutel tikken. Daar zit ook de knop om voor iedereen opnieuw te beginnen.

Het lettertype Comic Relief valt onder de SIL Open Font License (`comicrelief-OFL.txt`).
