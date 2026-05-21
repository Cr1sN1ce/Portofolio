/**
 * ============================================================
 *  N1cePortofolio — BAZA DE DATE PROIECTE
 *  Singurul fișier pe care îl editezi când adaugi un proiect.
 * ============================================================
 *
 *  STRUCTURA unui proiect:
 *  {
 *    id:          "unic-id-fara-spatii",          // folosit în URL: project.html?id=unic-id
 *    title:       "Numele proiectului",
 *    category:    "desktop" | "web" | "design",
 *    emoji:       "📦",                            // emoji pentru card
 *    shortDesc:   "Descriere scurtă (card)",
 *    description: "Descriere lungă completă...",
 *    year:        "2024",
 *    status:      "Finalizat" | "În progres" | "Open Source",
 *
 *    // DOAR pentru desktop / web:
 *    languages:   ["C#", "SQLite", "WinForms"],   // (omit pentru design)
 *    downloadUrl: "https://...",                   // (omit dacă nu există download)
 *    githubUrl:   "https://github.com/...",        // (opțional)
 *    demoUrl:     "https://...",                   // (opțional, mai ales web)
 *
 *    // DOAR pentru design:
 *    figmaUrl:    "https://www.figma.com/...",     // (opțional)
 *
 *    // Imagini / screenshots — array de URL-uri sau căi locale
 *    // Dacă e gol, se afișează un placeholder.
 *    screenshots: [
 *      "images/language-binder/screen1.png",
 *      "images/language-binder/screen2.png",
 *    ],
 *  }
 */

const PROJECTS = [

    {
        id: "language-binder",
        title: "Language Binder",
        category: "desktop",
        emoji: "📦",
        shortDesc: "Binduri personale universale pentru schimbarea limbii în Windows.",
        description: "Aplicație WinForms care permite crearea de combinații de taste personalizate pentru schimbarea rapidă a limbii de introducere în Windows. Limbile disponibile sunt citite automat din setările sistemului, fără configurare manuală.",
        year: "2024",
        status: "Finalizat",
        languages: ["C#", "WinForms", ".NET"],
        downloadUrl: "",
        githubUrl: "",
        screenshots: [],
    },

    {
        id: "calculator-cpp",
        title: "Calculator C++",
        category: "desktop",
        emoji: "🧮",
        shortDesc: "Calculator cu operații avansate și istoric în consolă.",
        description: "Calculator de consolă scris în C++ cu suport pentru operații matematice avansate (radical, putere, procent), memorie de calcule și afișare formatată a istoricului sesiunii.",
        year: "2024",
        status: "Finalizat",
        languages: ["C++"],
        downloadUrl: "",
        githubUrl: "",
        screenshots: [],
    },

    {
        id: "time-manager",
        title: "Time Manager",
        category: "desktop",
        emoji: "🕰️",
        shortDesc: "Gestiunea timpului cu deșteptător inteligent și oprire automată.",
        description: "Aplicație WinForms pentru managementul timpului cu funcție de alarmă inteligentă. La ora setată, poate opri automat un program specificat de utilizator prin indicarea căii .exe.",
        year: "2024",
        status: "Finalizat",
        languages: ["C#", "WinForms", ".NET"],
        downloadUrl: "",
        githubUrl: "",
        screenshots: [],
    },

    {
        id: "app-binder",
        title: "App Binder",
        category: "desktop",
        emoji: "💻",
        shortDesc: "Pornire rapidă a aplicațiilor prin combinații de taste personalizate.",
        description: "WinForms pentru crearea de hotkey-uri proprii care lansează instant aplicațiile preferate. Utilizatorul indică calea .exe a aplicației, setează combinația dorită, iar App Binder o activează la nivel de sistem.",
        year: "2024",
        status: "Finalizat",
        languages: ["C#", "WinForms", ".NET"],
        downloadUrl: "",
        githubUrl: "",
        screenshots: [],
    },

    {
        id: "file-organizer",
        title: "File Organizer",
        category: "desktop",
        emoji: "🐍",
        shortDesc: "Sortare automată a fișierelor cu generare de rapoarte.",
        description: "Script Python care scanează un director specificat și sortează automat fișierele în subdirectoare pe baza extensiei (imagini, documente, video, audio, cod). Generează un raport text cu toate acțiunile efectuate.",
        year: "2024",
        status: "Finalizat",
        languages: ["Python"],
        downloadUrl: "",
        githubUrl: "",
        screenshots: [],
    },

    {
        id: "data-exporter",
        title: "Data Exporter",
        category: "desktop",
        emoji: "🤖",
        shortDesc: "Export date în Excel, PDF și Word.",
        description: "Utilitar Python pentru exportul structurat al datelor din CSV sau baze de date SQLite în multiple formate: Excel (.xlsx), PDF și Word (.docx). Suportă template-uri personalizate pentru rapoarte.",
        year: "2024",
        status: "Finalizat",
        languages: ["Python", "openpyxl", "reportlab"],
        downloadUrl: "",
        githubUrl: "",
        screenshots: [],
    },

    {
        id: "formlar",
        title: "Formlar",
        category: "web",
        emoji: "📰",
        shortDesc: "Formular de înscriere la un curs IT imaginar.",
        description: "Pagină web cu formular complet de înscriere la un curs IT fictiv. Include validare front-end, design responsiv și stilizare CSS custom cu efecte de focus și tranziții animate.",
        year: "2024",
        status: "Finalizat",
        languages: ["HTML5", "CSS3", "JavaScript"],
        demoUrl: "",
        githubUrl: "",
        screenshots: [],
    },

    {
        id: "portfolio-web",
        title: "N1cePortofolio",
        category: "web",
        emoji: "🎓",
        shortDesc: "Site portofoliu personal cu proiecte, competențe și contact.",
        description: "Portofoliu personal complet, realizat cu HTML5 semantic, CSS3 custom (Flexbox + Grid) și Bootstrap 5. Include pagini separate pentru Acasă, Despre, Proiecte și Contact, sistem de filtrare proiecte și design responsiv.",
        year: "2024",
        status: "Finalizat",
        languages: ["HTML5", "CSS3", "JavaScript", "Bootstrap 5"],
        demoUrl: "",
        githubUrl: "https://github.com/Cr1sN1ce",
        screenshots: [],
    },

    {
        id: "messenger-ui",
        title: "Messenger App UI",
        category: "design",
        emoji: "🖌️",
        shortDesc: "Design system complet pentru aplicație messenger mobilă — dark mode inclus.",
        description: "UI Kit complet pentru o aplicație de mesagerie mobilă. Include ecrane de autentificare, conversații, profil și setări. Design system cu componente reutilizabile, dark/light mode și specificații pentru dezvoltatori.",
        year: "2024",
        status: "Finalizat",
        figmaUrl: "",
        screenshots: [],
    },

    {
        id: "n1ce-hotel",
        title: "N1ceHotel",
        category: "design",
        emoji: "🏠",
        shortDesc: "Mockup pentru un hotel imaginar cu full funcționare în Figma.",
        description: "Design complet pentru un site de hotel fictiv, cu flux de rezervare funcțional în Figma. Include pagini de prezentare, galerie camere, formular de rezervare și pagina de confirmare. Prototip interactiv cu toate tranzițiile animate.",
        year: "2024",
        status: "Finalizat",
        figmaUrl: "https://www.figma.com/design/vpkb5odBid6GiIblbCnQ3n/Esanu-Cristian-s-team-library?node-id=3416-72&t=8BcCxspU9IcNF8jN-1",
        screenshots: [],
    },

    {
        id: "gaming-dashboard",
        title: "Gaming Dashboard UI",
        category: "design",
        emoji: "🎮",
        shortDesc: "Interfață dashboard pentru gameri cu statistici și clasament.",
        description: "Dashboard UI pentru o platformă de gaming. Include secțiuni de statistici personale, clasament global, istoric meciuri și profil de jucător. Stil vizual dark cu accente neon.",
        year: "2024",
        status: "Finalizat",
        figmaUrl: "",
        screenshots: [],
    },

    {
        id: "robot-design",
        title: "Robot",
        category: "design",
        emoji: "🤖",
        shortDesc: "Design a trei roboței fără tematică, cu diverse emoții.",
        description: "Ilustrații vectoriale în Figma cu trei personaje robot cu emoții diferite (fericit, supărat, neutru). Fiecare robot are stilul său vizual unic, paleta de culori proprie și o micro-animație sugerată în prototip.",
        year: "2024",
        status: "Finalizat",
        figmaUrl: "https://www.figma.com/design/vpkb5odBid6GiIblbCnQ3n/Esanu-Cristian-s-team-library?node-id=3426-4&t=8BcCxspU9IcNF8jN-1",
        screenshots: [],
    },

];