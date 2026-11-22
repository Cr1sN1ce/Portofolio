begin;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('language-binder','language-binder','desktop','published','completed',true,0,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'language-binder'),'ro','Language Binder','Binduri personale universale pentru schimbarea limbii în Windows.','Aplicație WinForms care permite crearea de combinații de taste personalizate pentru schimbarea rapidă a limbii de introducere în Windows. Limbile disponibile sunt citite automat din setările sistemului, fără configurare manuală.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'language-binder'),id from public.categories where slug = 'desktop' on conflict do nothing;
insert into public.technologies(name) values('C#') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'language-binder'),id,0 from public.technologies where name = 'C#' on conflict do nothing;
insert into public.technologies(name) values('WinForms') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'language-binder'),id,1 from public.technologies where name = 'WinForms' on conflict do nothing;
insert into public.technologies(name) values('.NET') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'language-binder'),id,2 from public.technologies where name = '.NET' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('language-binder',(select id from public.projects where legacy_id = 'language-binder')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('calculator-cpp','calculator-cpp','desktop','published','completed',false,1,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'calculator-cpp'),'ro','Calculator C++','Calculator cu operații avansate și istoric în consolă.','Calculator de consolă scris în C++ cu suport pentru operații matematice avansate (radical, putere, procent), memorie de calcule și afișare formatată a istoricului sesiunii.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'calculator-cpp'),id from public.categories where slug = 'desktop' on conflict do nothing;
insert into public.technologies(name) values('C++') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'calculator-cpp'),id,0 from public.technologies where name = 'C++' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('calculator-cpp',(select id from public.projects where legacy_id = 'calculator-cpp')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('time-manager','time-manager','desktop','published','completed',false,2,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'time-manager'),'ro','Time Manager','Gestiunea timpului cu deșteptător inteligent și oprire automată.','Aplicație WinForms pentru managementul timpului cu funcție de alarmă inteligentă. La ora setată, poate opri automat un program specificat de utilizator prin indicarea căii .exe.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'time-manager'),id from public.categories where slug = 'desktop' on conflict do nothing;
insert into public.technologies(name) values('C#') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'time-manager'),id,0 from public.technologies where name = 'C#' on conflict do nothing;
insert into public.technologies(name) values('WinForms') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'time-manager'),id,1 from public.technologies where name = 'WinForms' on conflict do nothing;
insert into public.technologies(name) values('.NET') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'time-manager'),id,2 from public.technologies where name = '.NET' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('time-manager',(select id from public.projects where legacy_id = 'time-manager')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('app-binder','app-binder','desktop','published','completed',false,3,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'app-binder'),'ro','App Binder','Pornire rapidă a aplicațiilor prin combinații de taste personalizate.','WinForms pentru crearea de hotkey-uri proprii care lansează instant aplicațiile preferate. Utilizatorul indică calea .exe a aplicației, setează combinația dorită, iar App Binder o activează la nivel de sistem.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'app-binder'),id from public.categories where slug = 'desktop' on conflict do nothing;
insert into public.technologies(name) values('C#') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'app-binder'),id,0 from public.technologies where name = 'C#' on conflict do nothing;
insert into public.technologies(name) values('WinForms') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'app-binder'),id,1 from public.technologies where name = 'WinForms' on conflict do nothing;
insert into public.technologies(name) values('.NET') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'app-binder'),id,2 from public.technologies where name = '.NET' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('app-binder',(select id from public.projects where legacy_id = 'app-binder')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('file-organizer','file-organizer','desktop','published','completed',false,4,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'file-organizer'),'ro','File Organizer','Sortare automată a fișierelor cu generare de rapoarte.','Script Python care scanează un director specificat și sortează automat fișierele în subdirectoare pe baza extensiei (imagini, documente, video, audio, cod). Generează un raport text cu toate acțiunile efectuate.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'file-organizer'),id from public.categories where slug = 'desktop' on conflict do nothing;
insert into public.technologies(name) values('Python') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'file-organizer'),id,0 from public.technologies where name = 'Python' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('file-organizer',(select id from public.projects where legacy_id = 'file-organizer')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('data-exporter','data-exporter','desktop','published','completed',false,5,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'data-exporter'),'ro','Data Exporter','Export date în Excel, PDF și Word.','Utilitar Python pentru exportul structurat al datelor din CSV sau baze de date SQLite în multiple formate: Excel (.xlsx), PDF și Word (.docx). Suportă template-uri personalizate pentru rapoarte.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'data-exporter'),id from public.categories where slug = 'desktop' on conflict do nothing;
insert into public.technologies(name) values('Python') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'data-exporter'),id,0 from public.technologies where name = 'Python' on conflict do nothing;
insert into public.technologies(name) values('openpyxl') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'data-exporter'),id,1 from public.technologies where name = 'openpyxl' on conflict do nothing;
insert into public.technologies(name) values('reportlab') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'data-exporter'),id,2 from public.technologies where name = 'reportlab' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('data-exporter',(select id from public.projects where legacy_id = 'data-exporter')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('formlar','formlar','web','published','completed',false,6,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'formlar'),'ro','Formlar','Formular de înscriere la un curs IT imaginar.','Pagină web cu formular complet de înscriere la un curs IT fictiv. Include validare front-end, design responsiv și stilizare CSS custom cu efecte de focus și tranziții animate.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'formlar'),id from public.categories where slug = 'web' on conflict do nothing;
insert into public.technologies(name) values('HTML5') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'formlar'),id,0 from public.technologies where name = 'HTML5' on conflict do nothing;
insert into public.technologies(name) values('CSS3') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'formlar'),id,1 from public.technologies where name = 'CSS3' on conflict do nothing;
insert into public.technologies(name) values('JavaScript') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'formlar'),id,2 from public.technologies where name = 'JavaScript' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('formlar',(select id from public.projects where legacy_id = 'formlar')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('portfolio-web','portfolio-web','web','published','completed',true,7,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'portfolio-web'),'ro','N1cePortofolio','Site portofoliu personal cu proiecte, competențe și contact.','Portofoliu personal complet, realizat cu HTML5 semantic, CSS3 custom (Flexbox + Grid) și Bootstrap 5. Include pagini separate pentru Acasă, Despre, Proiecte și Contact, sistem de filtrare proiecte și design responsiv.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'portfolio-web'),id from public.categories where slug = 'web' on conflict do nothing;
insert into public.technologies(name) values('HTML5') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'portfolio-web'),id,0 from public.technologies where name = 'HTML5' on conflict do nothing;
insert into public.technologies(name) values('CSS3') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'portfolio-web'),id,1 from public.technologies where name = 'CSS3' on conflict do nothing;
insert into public.technologies(name) values('JavaScript') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'portfolio-web'),id,2 from public.technologies where name = 'JavaScript' on conflict do nothing;
insert into public.technologies(name) values('Bootstrap 5') on conflict do nothing;
insert into public.project_technologies select (select id from public.projects where legacy_id = 'portfolio-web'),id,3 from public.technologies where name = 'Bootstrap 5' on conflict do nothing;
insert into public.project_links(project_id,kind,url) values((select id from public.projects where legacy_id = 'portfolio-web'),'github','https://github.com/Cr1sN1ce') on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('portfolio-web',(select id from public.projects where legacy_id = 'portfolio-web')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('messenger-ui','messenger-ui','design','published','completed',false,8,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'messenger-ui'),'ro','Messenger App UI','Design system complet pentru aplicație messenger mobilă — dark mode inclus.','UI Kit complet pentru o aplicație de mesagerie mobilă. Include ecrane de autentificare, conversații, profil și setări. Design system cu componente reutilizabile, dark/light mode și specificații pentru dezvoltatori.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'messenger-ui'),id from public.categories where slug = 'design' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('messenger-ui',(select id from public.projects where legacy_id = 'messenger-ui')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('n1ce-hotel','n1ce-hotel','design','published','completed',true,9,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'n1ce-hotel'),'ro','N1ceHotel','Mockup pentru un hotel imaginar cu full funcționare în Figma.','Design complet pentru un site de hotel fictiv, cu flux de rezervare funcțional în Figma. Include pagini de prezentare, galerie camere, formular de rezervare și pagina de confirmare. Prototip interactiv cu toate tranzițiile animate.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'n1ce-hotel'),id from public.categories where slug = 'design' on conflict do nothing;
insert into public.project_links(project_id,kind,url) values((select id from public.projects where legacy_id = 'n1ce-hotel'),'figma','https://www.figma.com/design/vpkb5odBid6GiIblbCnQ3n/Esanu-Cristian-s-team-library?node-id=3416-72&t=8BcCxspU9IcNF8jN-1') on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('n1ce-hotel',(select id from public.projects where legacy_id = 'n1ce-hotel')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('gaming-dashboard','gaming-dashboard','design','published','completed',false,10,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'gaming-dashboard'),'ro','Gaming Dashboard UI','Interfață dashboard pentru gameri cu statistici și clasament.','Dashboard UI pentru o platformă de gaming. Include secțiuni de statistici personale, clasament global, istoric meciuri și profil de jucător. Stil vizual dark cu accente neon.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'gaming-dashboard'),id from public.categories where slug = 'design' on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('gaming-dashboard',(select id from public.projects where legacy_id = 'gaming-dashboard')) on conflict do nothing;
insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values ('robot-design','robot-design','design','published','completed',false,11,2024) on conflict(legacy_id) do nothing;
insert into public.project_translations(project_id,locale,title,summary,description)
    values((select id from public.projects where legacy_id = 'robot-design'),'ro','Robot','Design a trei roboței fără tematică, cu diverse emoții.','Ilustrații vectoriale în Figma cu trei personaje robot cu emoții diferite (fericit, supărat, neutru). Fiecare robot are stilul său vizual unic, paleta de culori proprie și o micro-animație sugerată în prototip.') on conflict do nothing;
insert into public.project_categories select (select id from public.projects where legacy_id = 'robot-design'),id from public.categories where slug = 'design' on conflict do nothing;
insert into public.project_links(project_id,kind,url) values((select id from public.projects where legacy_id = 'robot-design'),'figma','https://www.figma.com/design/vpkb5odBid6GiIblbCnQ3n/Esanu-Cristian-s-team-library?node-id=3426-4&t=8BcCxspU9IcNF8jN-1') on conflict do nothing;
insert into public.redirects(legacy_id,project_id) values('robot-design',(select id from public.projects where legacy_id = 'robot-design')) on conflict do nothing;
commit;
