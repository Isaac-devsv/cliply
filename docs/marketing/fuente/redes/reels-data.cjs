// Guiones R01–R10 (del PDF "Reels orgánicos"), adaptados a motion graphics oscuros.
// say: lo que se locuta · sub: subtítulo si difiere · kw: palabras en lima · scene: qué se ve.
module.exports = [
  {
    id: "R01", slug: "que-es-el-clipping",
    segs: [
      { say: "¿Te imaginas que tu contenido aparezca en cientos de cuentas de TikTok a la vez?", kw: ["cientos"], scene: { t: "title", html: "¿Te imaginas tu contenido en <i>cientos</i> de cuentas?" } },
      { say: "Eso es el clipping. Creadores toman tu stream, tu podcast o tu canción…", kw: ["clipping."], scene: { t: "phones", label: "clipping" } },
      { say: "…lo cortan en clips cortos y los publican en sus propias cuentas.", kw: ["clips"], scene: { t: "cut", label: "clips <i>cortos</i>" } },
      { say: "Y tú pagas solo por las vistas reales, verificadas con la API oficial de TikTok.", kw: ["reales,"], scene: { t: "counter", to: 48210, label: "vistas verificadas", badge: "Verificado · API oficial de TikTok" } },
      { say: "Cliply. Clipping verificado, hecho en El Salvador.", kw: ["Cliply."], closing: true },
    ],
  },
  {
    id: "R02", slug: "pautar-cambio",
    segs: [
      { say: "Pautar cambió.", kw: ["cambió."], scene: { t: "title", html: "Pautar <i>cambió.</i>", size: 170 } },
      { say: "Ya no tienes que pagar por impresiones que nadie ve.", kw: ["impresiones"], scene: { t: "strike", word: "impresiones", at: "impresiones" } },
      { say: "Con Cliply, creadores publican clips de tu contenido y pagas por las vistas reales que generan.", kw: ["reales"], scene: { t: "meter", html: "vistas <i>reales</i>" } },
      { say: "Tu marca, tu música o tus mejores momentos pueden llegar mucho más lejos.", kw: ["lejos."], scene: { t: "icons3", items: [["tag", "tu marca"], ["music", "tu música"], ["spark", "tus mejores momentos"]] } },
      { say: "Crea tu campaña en Cliply.", kw: ["campaña"], closing: true },
    ],
  },
  {
    id: "R03", slug: "tu-presupuesto-trabaja",
    segs: [
      { say: "¿Y si tu presupuesto solo se gastara cuando alguien realmente ve tu contenido?", kw: ["realmente"], scene: { t: "title", html: "¿Y si tu presupuesto solo se gastara cuando alguien <i>realmente</i> lo ve?", icon: "eye", size: 104 } },
      { say: "En Cliply depositas tu presupuesto y queda en garantía mientras dura la campaña.", kw: ["garantía"], scene: { t: "card", icon: "lock", title: "Presupuesto en garantía", sub: "Protegido mientras dura la campaña" } },
      { say: "Se descuenta solo por vistas verificadas con la API oficial, y cada clip tiene un tope para que tú tengas el control.", kw: ["verificadas", "tope"], scene: { t: "drain" } },
      { say: "Y si sobra presupuesto al cerrar, te lo devolvemos.", kw: ["devolvemos."], scene: { t: "title", html: "Lo que sobra, <i>vuelve a ti.</i>", icon: "back", size: 124 } },
      { say: "Cliply. Paga solo por vistas verificadas.", kw: ["verificadas."], closing: true },
    ],
  },
  {
    id: "R04", slug: "tu-directo-exploto",
    segs: [
      { say: "Ese momento en que… tu directo explotó.", kw: ["explotó."], scene: { t: "reveal", a: "Ese momento en que…", b: "tu directo <i>explotó.</i>", at: "tu" } },
      { say: "Ese momento no tiene que quedarse en el directo.", kw: ["directo."], scene: { t: "split" } },
      { say: "Con Cliply, cliperos lo convierten en clips y lo llevan a cientos de cuentas de TikTok.", kw: ["cientos"], scene: { t: "phones", label: "cientos de cuentas" } },
      { say: "Tú solo pagas por las vistas reales.", kw: ["reales."], closing: true },
    ],
  },
  {
    id: "R05", slug: "guia-del-clipero-5-pasos",
    segs: [
      { say: "¿Editas videos? Así empiezas a cobrar por tus clips en Cliply.", kw: ["cobrar"], scene: { t: "title", html: "Clipero: tu guía de <i>arranque</i> en 5 pasos", size: 112, icon: "phone" } },
      { say: "Uno: solicita tu acceso a la beta. Te revisamos y te escribimos.", sub: "1: solicita tu acceso a la beta. Te revisamos y te escribimos.", kw: ["acceso"], scene: { t: "step", n: "01", title: "Solicita <i>acceso</i>", app: "form" } },
      { say: "Dos: conecta tu TikTok con el login oficial. Nunca te pedimos tu contraseña.", sub: "2: conecta tu TikTok con el login oficial. Nunca te pedimos tu contraseña.", kw: ["oficial."], scene: { t: "step", n: "02", title: "Conecta tu <i>TikTok</i>", app: "login" } },
      { say: "Tres: elige una campaña que te guste y descarga el material.", sub: "3: elige una campaña que te guste y descarga el material.", kw: ["campaña"], scene: { t: "step", n: "03", title: "Elige una <i>campaña</i>", app: "list" } },
      { say: "Cuatro: crea tu clip, publícalo en tu TikTok con la etiqueta de contenido pagado y envíalo.", sub: "4: crea tu clip, publícalo en tu TikTok con la etiqueta de contenido pagado y envíalo.", kw: ["pagado"], scene: { t: "step", n: "04", title: "Crea y <i>publica</i>", app: "toggle" } },
      { say: "Cinco: cobra por las vistas verificadas. El setenta y cinco por ciento es tuyo.", sub: "5: cobra por las vistas verificadas. El 75 % es tuyo.", kw: ["75"], scene: { t: "step", n: "05", title: "<i>Cobra</i>", app: "wallet" } },
    ],
  },
  {
    id: "R06", slug: "3-ganchos-que-retienen",
    segs: [
      { say: "Si tus clips no pasan de los tres segundos, usa estos tres ganchos.", sub: "Si tus clips no pasan de los 3 segundos, usa estos 3 ganchos.", kw: ["ganchos."], scene: { t: "title", html: "3 <i>ganchos</i>", size: 230, chip: "que retienen" } },
      { say: "Uno: empieza por el momento más fuerte, no por el contexto. El contexto va después.", sub: "1: empieza por el momento más fuerte, no por el contexto. El contexto va después.", kw: ["fuerte,"], scene: { t: "hook", n: "1", title: "Empieza por el <i>clímax</i>" } },
      { say: "Dos: pon una pregunta en pantalla que el clip responda. ¿Qué le dijo al final?", sub: "2: pon una pregunta en pantalla que el clip responda. «¿Qué le dijo al final?»", kw: ["pregunta"], scene: { t: "hook", n: "2", title: "Pregunta en <i>pantalla</i>", q: "¿Qué le dijo al final?" } },
      { say: "Tres: corta cada silencio. En TikTok, medio segundo vacío es un deslizamiento.", sub: "3: corta cada silencio. En TikTok, medio segundo vacío es un deslizamiento.", kw: ["silencio."], scene: { t: "hook", n: "3", title: "Corta los <i>silencios</i>", wave: true } },
      { say: "Y si quieres cobrar por esas vistas, solicita tu acceso a Cliply.", kw: ["cobrar"], closing: true },
    ],
  },
  {
    id: "R07", slug: "como-verificamos-cada-vista",
    segs: [
      { say: "¿Cómo sabe Cliply que las vistas son reales?", kw: ["reales?"], scene: { t: "title", html: "¿Cómo sabemos que tus vistas son <i>reales?</i>", size: 120 } },
      { say: "Las leemos directamente de la API oficial de TikTok, con permiso del clipero. Nada de estimaciones.", kw: ["oficial"], scene: { t: "flow" } },
      { say: "Cada clip lo revisa una inteligencia artificial y lo aprueba una persona antes de pagar.", kw: ["persona"], scene: { t: "review" } },
      { say: "Y las ganancias se retienen siete días para detectar vistas falsas.", sub: "Y las ganancias se retienen 7 días para detectar vistas falsas.", kw: ["7"], scene: { t: "big", n: "7", label: "días de <i>retención</i>" } },
      { say: "Cada centavo queda registrado. Cuentas claras.", kw: ["claras."], scene: { t: "ledger" } },
    ],
  },
  {
    id: "R08", slug: "mito-vs-realidad",
    segs: [
      { say: "Tres mitos del clipping que te están frenando.", sub: "3 mitos del clipping que te están frenando.", kw: ["mitos"], scene: { t: "mitos" } },
      { say: "Mito: necesitas miles de seguidores. Realidad: cada campaña define su propio mínimo de seguidores.", kw: ["mínimo"], scene: { t: "myth", m: "«Necesito miles de seguidores»", r: "Cada campaña define su propio mínimo." } },
      { say: "Mito: es robar contenido. Realidad: el anunciante te da el material y te paga por usarlo.", kw: ["paga"], scene: { t: "myth", m: "«Es robar contenido»", r: "El anunciante te da el material y te paga por usarlo." } },
      { say: "Mito: nunca te pagan. Realidad: en Cliply ves tus vistas y tu saldo en tiempo real, y retiras desde veinte dólares.", sub: "Mito: nunca te pagan. Realidad: en Cliply ves tus vistas y tu saldo en tiempo real, y retiras desde $20.", kw: ["$20."], scene: { t: "myth", m: "«Nunca te pagan»", r: "Ves tu saldo en tiempo real y retiras desde $20." } },
      { say: "¿Qué otro mito has escuchado?", kw: ["mito"], closing: true },
    ],
  },
  {
    id: "R09", slug: "campanas-confidenciales",
    segs: [
      { say: "¿Tienes un lanzamiento que nadie puede ver antes de tiempo?", kw: ["nadie"], scene: { t: "lock" } },
      { say: "En Cliply puedes lanzar una campaña confidencial. Los cliperos solo ven una descripción general.", kw: ["confidencial."], scene: { t: "blur" } },
      { say: "Ellos se postulan, y tú decides a quién admites. Solo los admitidos ven el brief completo.", kw: ["decides"], scene: { t: "apply" } },
      { say: "Tu sorpresa, protegida hasta el día del lanzamiento.", kw: ["protegida"], scene: { t: "lock", open: true } },
    ],
  },
  {
    id: "R10", slug: "beta-privada",
    dark: true,
    segs: [
      { say: "Algo nuevo está naciendo en El Salvador.", kw: ["nuevo"], scene: { t: "neon" } },
      { say: "Una plataforma que conecta a quienes crean contenido con quienes lo convierten en clips.", kw: ["conecta"], scene: { t: "words", html: "Clipping <i>verificado</i>", words: ["streamers", "podcasters", "artistas", "marcas", "cliperos"] } },
      { say: "La beta privada de Cliply ya está abierta.", kw: ["abierta."], scene: { t: "title", html: "La beta está abierta. <i>Súmate.</i>", size: 140 } },
      { say: "Solicita tu acceso. Nosotros te contactamos.", kw: ["acceso."], closing: true },
    ],
  },
];
