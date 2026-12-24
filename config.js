// Alles wat je zelf invult staat in dit bestand.
window.PUZZEL = {
  // Supabase > Project Settings > API Keys.
  // Gebruik de publishable (of anon) key. Zet hier NOOIT de secret of service_role key.
  // Leeg laten = proefmodus: alleen samenspelen tussen tabbladen op één apparaat.
  // Er is geen database nodig: alleen Supabase Realtime wordt gebruikt.
  supabaseUrl: "https://gtnmyqfuanroxdstdiny.supabase.co",
  supabaseKey: "sb_publishable_Aviox2pfPG1LY0u0njed8Q_Be6ChD8-",

  // Veertien namen; 1 tot en met 13 in de volgorde van de nummers op de truien in de tekening.
  namen: [
    "Martin",
    "Sabine",
    "Philippe",
    "Benjamin",
    "Kathlynn",
    "Jules",
    "Yolande",
    "Maxime",
    "Andre",
    "Anne",
    "Fien",
    "Roxanne",
    "Martijn",
    "Arthur",
  ],

  // De tekst die verschijnt als iemand de sleutel aantikt.
  slot: {
    titel: "Jullie hebben de sleutel!",
    tekst:
      "Eén hoofd draagt geen dak. Niemand kreeg dit alleen voor elkaar, maar samen is de puzzel af. Neem de sleutel mee en zoek elkaar op, want samen vinden jullie ook de kerstmis terug.",
  },
};
