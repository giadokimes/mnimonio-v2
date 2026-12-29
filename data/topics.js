/* Μνημόνιο Τσέπης v2 — data/topics.js
   Η ΜΟΝΗ πύλη εισόδου: «ΤΙ ΕΧΕΙΣ ΜΠΡΟΣΤΑ ΣΟΥ;»
   Κάθε θέμα είναι γραμμένο στη γλώσσα του δρόμου (όχι νομική ορολογία) και δείχνει
   σε συγκεκριμένα περιστατικά. ΚΑΘΕ περιστατικό ανήκει σε ΕΝΑ μόνο θέμα — κανένα αδιέξοδο.
   Η σειρά μέσα στο θέμα: ό,τι συναντάς συχνότερα / πιο άμεσα πρώτο. */

window.MNIM_TOPICS = [
  {
    id: "kaugas",
    label: "ΚΑΥΓΑΣ / ΞΥΛΟ",
    sub: "μπουνιές · βλάβη · συμπλοκή",
    color: "#b91c1c",
    items: ["ep-308", "ep-309", "ep-310", "ep-311", "ep-313", "ep-168", "ep-314"]
  },
  {
    id: "spiti",
    label: "ΒΙΑ ΣΤΟ ΣΠΙΤΙ",
    sub: "ενδοοικογενειακή · όροι · panic",
    color: "#1d4ed8",
    items: ["dv-somatiki", "dv-apeili", "dv-enopion-anilikou", "dv-oro", "dv-prostasia", "dv-stalking", "dv-gamos", "dv-oplo-krisi"]
  },
  {
    id: "apeili",
    label: "ΑΠΕΙΛΗ / ΥΒΡΕΙΣ",
    sub: "απειλή · φτύσιμο · δυσφήμηση",
    color: "#d97706",
    items: ["ep-apeili-333", "ep-ftysimo-361", "ep-syko-363"]
  },
  {
    id: "thoryvos",
    label: "ΘΟΡΥΒΟΣ",
    sub: "ησυχία · ηχοστάθμη · γείτονες",
    color: "#0f766e",
    items: ["no-spiti", "no-24h", "no-ixostathmi", "no-oikodomikes", "no-zoa"]
  },
  {
    id: "magazi",
    label: "ΜΑΓΑΖΙ / ΚΥΕ",
    sub: "σφράγιση · κάπνισμα · ωράριο",
    color: "#7e22ce",
    items: ["sh-kapnisma", "sh-mousiki-osd", "sh-sfragisi", "sh-anilikoi", "sh-adeia-ergasias", "sh-pezodromio", "sh-ypaithrio", "sh-pnev"]
  },
  {
    id: "zoa",
    label: "ΖΩΑ",
    sub: "δάγκωμα · κακοποίηση · chip",
    color: "#b45309",
    items: ["an-dagkoma", "an-kakopoiisi", "an-peripatos", "an-simansi", "an-adespota", "an-zoo-se-zoo", "an-emporia-theamata", "an-taxidia"]
  },
  {
    id: "troxaio",
    label: "ΤΡΟΧΑΙΟ / ΚΟΚ",
    sub: "ατύχημα · τραυματίας · φυγή",
    color: "#1e40af",
    bridge: "kok",
    items: ["kk-ylikes", "kk-traymatias", "kk-egkataleipsi"]
  },
  {
    id: "anilikos",
    label: "ΑΝΗΛΙΚΟΣ",
    sub: "δράστης · θύμα · κίνδυνος",
    color: "#c2410c",
    items: ["mn-drastis", "mn-thyma", "mn-krisi-ousies", "mn-eyalotoi"]
  },
  {
    id: "astynomikos",
    label: "ΚΑΤΑ ΑΣΤΥΝΟΜΙΚΟΥ",
    sub: "βία · φτύσιμο · απείθεια",
    color: "#0369a1",
    items: ["ep-167", "ep-308-ypallilos", "ep-ftysimo-astynomikou", "ep-169"]
  },
  {
    id: "klopi",
    label: "ΚΛΟΠΗ / ΛΗΣΤΕΙΑ",
    sub: "κλοπή · διάρρηξη · φθορά",
    color: "#475569",
    items: ["ep-klopi", "ep-listeia", "ep-fthora", "ep-oikiako"]
  },
  {
    id: "oplo",
    label: "ΟΠΛΟ / ΕΚΤΑΚΤΑ",
    sub: "μαχαίρι · πυροβολισμοί · νεκρός",
    color: "#991b1b",
    items: ["ep-oplo", "ep-ektahta"]
  },
  {
    id: "erevna",
    label: "ΕΡΕΥΝΑ / ΕΛΕΓΧΟΣ",
    sub: "ταυτότητα · προσαγωγή · κατοικία",
    color: "#4d7c0f",
    items: ["ep-taytopoiisi", "ep-somatiki-ereyna", "ep-ereyna-katoikias", "ep-fygi", "no-prosagogi"]
  },
  {
    id: "krisi",
    label: "ΚΡΙΣΗ / ΟΥΣΙΕΣ",
    sub: "μέθη · ναρκωτικά · αυτοκτονία",
    color: "#6d28d9",
    items: ["ep-narkotika", "ep-methi", "ep-krisi"]
  },
  {
    id: "ergotaksio",
    label: "ΕΡΓΟΤΑΞΙΟ",
    sub: "αυθαίρετα · διακοπή · πινακίδα",
    color: "#78350f",
    items: ["pl-diakopi", "pl-katedafisi", "pl-pinakida"]
  },
  {
    id: "loipa",
    label: "ΛΟΙΠΑ",
    sub: "παρενόχληση · παρεμπόριο · ένταλμα",
    color: "#64748b",
    items: ["ep-genetisia", "ep-330", "ep-plas", "ep-paremporio", "ep-allo"]
  }
];
