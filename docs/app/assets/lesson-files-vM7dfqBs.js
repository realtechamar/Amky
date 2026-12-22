var e=Object.assign({"/src/vorinstalliert/codesys-grundlagen-einstieg.json":`{
"format":"lernapp-v1","topic":"CODESYS","subtopic":"Grundlagen","chapter":"Einstieg",
"cards":[
{"id": "codesys-grundlagen-einstieg-001", "front": "Was ist CODESYS?", "back": "Entwicklungsumgebung zum Programmieren von SPS nach IEC 61131-3"},
{"id": "codesys-grundlagen-einstieg-002", "front": "Wofür steht SPS?", "back": "Speicherprogrammierbare Steuerung (englisch: PLC)"},
{"id": "codesys-grundlagen-einstieg-003", "front": "Wie arbeitet eine SPS?", "back": "Zyklisch: Eingänge lesen, Programm abarbeiten, Ausgänge schreiben"},
{"id": "codesys-grundlagen-einstieg-004", "front": "Welche Sprachen gehören zur IEC 61131-3?", "back": "ST, FUP (FBD), KOP (LD), AWL (IL), AS (SFC)"},
{"id": "codesys-grundlagen-einstieg-005", "front": "Was ist ST?", "back": "Structured Text: textbasierte Sprache, ähnlich wie Pascal"},
{"id": "codesys-grundlagen-einstieg-006", "front": "Was ist FUP?", "back": "Funktionsplan: grafisch, Bausteine mit Ein- und Ausgängen werden verbunden"},
{"id": "codesys-grundlagen-einstieg-007", "front": "Was ist KOP?", "back": "Kontaktplan: grafisch, mit Kontakten und Spulen wie ein Stromlaufplan"},
{"id": "codesys-grundlagen-einstieg-008", "front": "Was ist eine POU?", "back": "Programmorganisationseinheit: Programm, Funktionsbaustein oder Funktion"},
{"id": "codesys-grundlagen-einstieg-009", "front": "Wie heisst das Hauptprogramm in einem neuen CODESYS-Projekt?", "back": "PLC_PRG"},
{"id": "codesys-grundlagen-einstieg-010", "front": "Wie beginnt und endet der Variablenbereich in ST?", "back": "\`VAR\` und \`END_VAR\`"},
{"id": "codesys-grundlagen-einstieg-011", "front": "Was ist der Datentyp BOOL?", "back": "Wahrheitswert: \`TRUE\` oder \`FALSE\`"},
{"id": "codesys-grundlagen-einstieg-012", "front": "Was ist der Datentyp INT?", "back": "Ganzzahl mit 16 Bit (-32768 bis 32767)"},
{"id": "codesys-grundlagen-einstieg-013", "front": "Wie schreibt man eine Zuweisung in ST?", "back": "\`:=\`"},
{"id": "codesys-grundlagen-einstieg-014", "front": "Wofür stehen \`%IX0.0\` und \`%QX0.0\`?", "back": "Eingang (I) und Ausgang (Q), Byte 0, Bit 0"},
{"id": "codesys-grundlagen-einstieg-015", "front": "Was macht der Baustein TON?", "back": "Einschaltverzögerung: Ausgang Q wird nach der Zeit PT TRUE"}
],
"quiz":[
{"id": "codesys-grundlagen-einstieg-q001", "type": "typing", "question": "Wie heisst der Zuweisungsoperator in ST?", "answer": ":="},
{"id": "codesys-grundlagen-einstieg-q002", "type": "typing", "question": "Wie heisst der Datentyp für Ja/Nein (TRUE/FALSE)? Grossbuchstaben.", "answer": "BOOL"},
{"id": "codesys-grundlagen-einstieg-q003", "type": "typing", "question": "Wie heisst der Standardbaustein für eine Einschaltverzögerung? Grossbuchstaben.", "answer": "TON"},
{"id": "codesys-grundlagen-einstieg-q004", "type": "typing", "question": "Wie heisst das Hauptprogramm in einem neuen Projekt?", "answer": "PLC_PRG"},
{"id": "codesys-grundlagen-einstieg-q005", "type": "typing", "question": "Womit endet eine IF-Anweisung in ST? Grossbuchstaben.", "answer": "END_IF"},
{"id": "codesys-grundlagen-einstieg-q006", "type": "choice", "question": "Welche Sprachen gehören zur IEC 61131-3?", "options": ["ST", "Python", "KOP", "Java"], "correct": [0, 2]},
{"id": "codesys-grundlagen-einstieg-q007", "type": "choice", "question": "Was macht eine SPS im Zyklus zuerst?", "options": ["Eingänge lesen", "Ausgänge schreiben", "Programm abarbeiten", "Neu starten"], "correct": [0]},
{"id": "codesys-grundlagen-einstieg-q008", "type": "choice", "question": "Womit beginnt ein Variablenbereich in ST?", "options": ["VAR", "BEGIN", "DEFINE", "DIM"], "correct": [0]},
{"id": "codesys-grundlagen-einstieg-q009", "type": "choice", "question": "Welcher Operator bedeutet «ungleich» in ST?", "options": ["<>", "!=", "=/=", "><"], "correct": [0]},
{"id": "codesys-grundlagen-einstieg-q010", "type": "choice", "question": "Was kann ein Funktionsbaustein, eine Funktion aber nicht?", "options": ["Werte speichern (hat ein Gedächtnis)", "Einen Wert zurückgeben", "Variablen haben", "Aufgerufen werden"], "correct": [0]}
]
}
`,"/src/vorinstalliert/digitaltechnik-grundlagen-einstieg.json":`{
"format":"lernapp-v1","topic":"Digitaltechnik","subtopic":"Grundlagen","chapter":"Einstieg",
"cards":[
{"id": "digitaltechnik-grundlagen-einstieg-001", "front": "Was ist ein Bit?", "back": "Kleinste Informationseinheit: 0 oder 1"},
{"id": "digitaltechnik-grundlagen-einstieg-002", "front": "Wie viele Bit hat ein Byte?", "back": "8"},
{"id": "digitaltechnik-grundlagen-einstieg-003", "front": "Wie viele verschiedene Werte hat ein Byte?", "back": "$2^8=256$ (0 bis 255)"},
{"id": "digitaltechnik-grundlagen-einstieg-004", "front": "Welche Basis hat das Dualsystem?", "back": "2"},
{"id": "digitaltechnik-grundlagen-einstieg-005", "front": "Welche Basis hat das Hexadezimalsystem?", "back": "16"},
{"id": "digitaltechnik-grundlagen-einstieg-006", "front": "Welche Ziffern gibt es im Hexadezimalsystem?", "back": "0 bis 9 und A bis F (A=10 ... F=15)"},
{"id": "digitaltechnik-grundlagen-einstieg-007", "front": "Was ist dual 1010 im Dezimalsystem?", "back": "10"},
{"id": "digitaltechnik-grundlagen-einstieg-008", "front": "Wann gibt ein AND-Gatter 1 aus?", "back": "Nur wenn alle Eingänge 1 sind"},
{"id": "digitaltechnik-grundlagen-einstieg-009", "front": "Wann gibt ein OR-Gatter 1 aus?", "back": "Wenn mindestens ein Eingang 1 ist"},
{"id": "digitaltechnik-grundlagen-einstieg-010", "front": "Was macht ein NOT-Gatter?", "back": "Es invertiert das Signal (0 wird 1, 1 wird 0)"},
{"id": "digitaltechnik-grundlagen-einstieg-011", "front": "Was ist ein NAND-Gatter?", "back": "AND mit invertiertem Ausgang: nur 0, wenn alle Eingänge 1 sind"},
{"id": "digitaltechnik-grundlagen-einstieg-012", "front": "Wann gibt ein XOR-Gatter 1 aus?", "back": "Wenn die Eingänge verschieden sind"},
{"id": "digitaltechnik-grundlagen-einstieg-013", "front": "Gesetz von De Morgan: $\\\\overline{A\\\\cdot B}$", "back": "$\\\\overline{A}+\\\\overline{B}$"},
{"id": "digitaltechnik-grundlagen-einstieg-014", "front": "Was speichert ein Flipflop?", "back": "1 Bit"},
{"id": "digitaltechnik-grundlagen-einstieg-015", "front": "Aus welchen Gattern besteht ein Halbaddierer?", "back": "Summe = XOR, Übertrag = AND"}
],
"quiz":[
{"id": "digitaltechnik-grundlagen-einstieg-q001", "type": "typing", "question": "Wie viele Bit hat ein Byte?", "answer": "8"},
{"id": "digitaltechnik-grundlagen-einstieg-q002", "type": "typing", "question": "Welche Dezimalzahl ist hexadezimal F?", "answer": "15"},
{"id": "digitaltechnik-grundlagen-einstieg-q003", "type": "typing", "question": "Welche Dezimalzahl ist dual 101?", "answer": "5"},
{"id": "digitaltechnik-grundlagen-einstieg-q004", "type": "typing", "question": "Welches Gatter invertiert ein Signal? Grossbuchstaben.", "answer": "NOT"},
{"id": "digitaltechnik-grundlagen-einstieg-q005", "type": "typing", "question": "Welches Gatter gibt nur 1 aus, wenn die Eingänge verschieden sind? Grossbuchstaben.", "answer": "XOR"},
{"id": "digitaltechnik-grundlagen-einstieg-q006", "type": "choice", "question": "Welche Basis hat das Hexadezimalsystem?", "options": ["2", "8", "10", "16"], "correct": [3]},
{"id": "digitaltechnik-grundlagen-einstieg-q007", "type": "choice", "question": "Welche Gatter geben bei den Eingängen 1 und 1 den Ausgang 1?", "options": ["AND", "OR", "XOR", "NAND"], "correct": [0, 1]},
{"id": "digitaltechnik-grundlagen-einstieg-q008", "type": "choice", "question": "Was ist $\\\\overline{A\\\\cdot B}$ nach De Morgan?", "options": ["$\\\\overline{A}+\\\\overline{B}$", "$\\\\overline{A}\\\\cdot\\\\overline{B}$", "$A+B$", "$A\\\\cdot B$"], "correct": [0]},
{"id": "digitaltechnik-grundlagen-einstieg-q009", "type": "choice", "question": "Welches Gatter bildet im Halbaddierer die Summe?", "options": ["XOR", "AND", "OR", "NOT"], "correct": [0]},
{"id": "digitaltechnik-grundlagen-einstieg-q010", "type": "choice", "question": "Wie viel speichert ein einzelnes Flipflop?", "options": ["1 Bit", "2 Bit", "4 Bit", "16 Bit"], "correct": [0]}
]
}
`,"/src/vorinstalliert/mathematik-algebra-regeln.json":`{
"format":"lernapp-v1","topic":"Mathematik","subtopic":"Algebra","chapter":"Regeln",
"cards":[
{"id": "mathematik-algebra-regeln-001", "front": "Welche Reihenfolge gilt beim Rechnen?", "back": "Klammern zuerst, dann Punkt vor Strich"},
{"id": "mathematik-algebra-regeln-002", "front": "Was ergibt Minus mal Minus?", "back": "Plus"},
{"id": "mathematik-algebra-regeln-003", "front": "Kommutativgesetz der Addition", "back": "$a+b=b+a$"},
{"id": "mathematik-algebra-regeln-004", "front": "Assoziativgesetz der Addition", "back": "$(a+b)+c=a+(b+c)$"},
{"id": "mathematik-algebra-regeln-005", "front": "Distributivgesetz", "back": "$a(b+c)=ab+ac$"},
{"id": "mathematik-algebra-regeln-006", "front": "Erste binomische Formel: $(a+b)^2$", "back": "$a^2+2ab+b^2$"},
{"id": "mathematik-algebra-regeln-007", "front": "Zweite binomische Formel: $(a-b)^2$", "back": "$a^2-2ab+b^2$"},
{"id": "mathematik-algebra-regeln-008", "front": "Dritte binomische Formel: $(a+b)(a-b)$", "back": "$a^2-b^2$"},
{"id": "mathematik-algebra-regeln-009", "front": "Potenzen mit gleicher Basis multiplizieren: $a^m\\\\cdot a^n$", "back": "$a^{m+n}$"},
{"id": "mathematik-algebra-regeln-010", "front": "Potenzen mit gleicher Basis dividieren: $a^m : a^n$", "back": "$a^{m-n}$"},
{"id": "mathematik-algebra-regeln-011", "front": "Potenz einer Potenz: $(a^m)^n$", "back": "$a^{m\\\\cdot n}$"},
{"id": "mathematik-algebra-regeln-012", "front": "Was ist $a^0$ (mit $a\\\\neq 0$)?", "back": "1"},
{"id": "mathematik-algebra-regeln-013", "front": "Was ist $a^{-n}$?", "back": "$\\\\dfrac{1}{a^n}$"},
{"id": "mathematik-algebra-regeln-014", "front": "Was gilt bei Äquivalenzumformungen von Gleichungen?", "back": "Auf beiden Seiten dasselbe tun (z. B. addieren oder durch dieselbe Zahl ungleich 0 teilen)"},
{"id": "mathematik-algebra-regeln-015", "front": "Was heisst Ausklammern?", "back": "Gemeinsamen Faktor vor die Klammer ziehen: $ab+ac=a(b+c)$"}
],
"quiz":[
{"id": "mathematik-algebra-regeln-q001", "type": "typing", "question": "Wie heisst die Regel $a(b+c)=ab+ac$? (ein Wort)", "answer": "Distributivgesetz"},
{"id": "mathematik-algebra-regeln-q002", "type": "typing", "question": "Was ist $a^0$ für $a\\\\neq 0$?", "answer": "1"},
{"id": "mathematik-algebra-regeln-q003", "type": "typing", "question": "Was ergibt Minus mal Minus: Plus oder Minus?", "answer": "Plus"},
{"id": "mathematik-algebra-regeln-q004", "type": "typing", "question": "Wie heisst die Regel $a+b=b+a$? (ein Wort)", "answer": "Kommutativgesetz"},
{"id": "mathematik-algebra-regeln-q005", "type": "choice", "question": "Was ist $(a+b)^2$?", "options": ["$a^2+b^2$", "$a^2+2ab+b^2$", "$a^2-2ab+b^2$", "$2a+2b$"], "correct": [1]},
{"id": "mathematik-algebra-regeln-q006", "type": "choice", "question": "Was ist $(a+b)(a-b)$?", "options": ["$a^2-b^2$", "$a^2+b^2$", "$a^2+2ab+b^2$", "$a^2-2ab-b^2$"], "correct": [0]},
{"id": "mathematik-algebra-regeln-q007", "type": "choice", "question": "Was ist $a^m\\\\cdot a^n$?", "options": ["$a^{m+n}$", "$a^{m\\\\cdot n}$", "$a^{m-n}$", "$(2a)^{m+n}$"], "correct": [0]},
{"id": "mathematik-algebra-regeln-q008", "type": "choice", "question": "Was ist $a^{-n}$?", "options": ["$\\\\dfrac{1}{a^n}$", "$-a^n$", "0", "$\\\\dfrac{n}{a}$"], "correct": [0]},
{"id": "mathematik-algebra-regeln-q009", "type": "choice", "question": "Welche Umformungen einer Gleichung sind erlaubt?", "options": ["Auf beiden Seiten dasselbe addieren", "Nur auf der linken Seite subtrahieren", "Beide Seiten durch dieselbe Zahl ungleich 0 teilen", "Beide Seiten durch 0 teilen"], "correct": [0, 2]},
{"id": "mathematik-algebra-regeln-q010", "type": "choice", "question": "Welche Terme sind gleich $a^6$?", "options": ["$(a^2)^3$", "$a^2\\\\cdot a^3$", "$a^3\\\\cdot a^3$", "$a^{12}:a^2$"], "correct": [0, 2]}
]
}
`}),t=Object.assign({}),n=Object.assign({});export{t as lessonFiles,n as lessonMedia,e as preinstalledFiles};