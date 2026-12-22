// Alles wat je zelf invult staat in dit bestand.
window.PUZZEL = {
  // Supabase > Project Settings > API Keys.
  // Gebruik de publishable (of anon) key. Zet hier NOOIT de secret of service_role key.
  // Leeg laten = proefmodus: alleen samenspelen tussen tabbladen op één apparaat.
  // Er is geen database nodig: alleen Supabase Realtime wordt gebruikt.
  supabaseUrl: "https://gtnmyqfuanroxdstdiny.supabase.co",
  supabaseKey: "sb_publishable_Aviox2pfPG1LY0u0njed8Q_Be6ChD8-",

  // Dertien namen, in de volgorde van de nummers op de truien in de tekening.
  namen: [
    "Nummer 1",
    "Nummer 2",
    "Nummer 3",
    "Nummer 4",
    "Nummer 5",
    "Nummer 6",
    "Nummer 7",
    "Nummer 8",
    "Nummer 9",
    "Nummer 10",
    "Nummer 11",
    "Roxanne",
    "Martijn",
  ],

  // De tekst die verschijnt als iemand de sleutel aantikt.
  slot: {
    titel: "Jullie hebben de sleutel!",
    tekst:
      "Eén hoofd draagt geen dak. Niemand kreeg dit alleen voor elkaar, maar samen is de puzzel af. Neem de sleutel mee, haal elkaar op en doe op kerstavond samen de kerkdeur open.",
  },
};
