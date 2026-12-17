/* Partner flyers: the copy for every flyer (English and Spanish) and the drawing.
   Each flyer is drawn on a canvas so it can carry the partner's own details, logo and a QR code to their link.
   Look: navy and royal blue, big bold title, a photo, check marks, and a contact bar along the bottom. */
var TBFFlyer = (function () {
  /* layout: hero (the main brand flyer), guide (several programs on one page), or product (everything else).
     cat: f = featured, g = partner program, p = products, i = industries. Facts come from our funding requirements page. */
  var LIST = [
    { id: 'path', cat: 'f', layout: 'hero', photo: 'owner', photo2: 'pair',
      en: { title: 'A Clearer Path to Business Funding', pre: 'A clearer path to', big: 'Business Funding', tag: 'Real advisors, over 40 funding programs, and options you can compare.', pts: ['SBA Loans', 'Lines of Credit', 'Equipment Financing', 'Startup Financing'] },
      es: { title: 'Un camino más claro hacia el financiamiento', pre: 'Un camino más claro al', big: 'Financiamiento', tag: 'Asesores reales, más de 40 programas de financiamiento y opciones para comparar.', pts: ['Préstamos SBA', 'Líneas de crédito', 'Financiamiento de equipos', 'Fondos para negocios nuevos'] } },
    { id: 'guide', cat: 'f', layout: 'guide',
      en: { title: 'Funding Guide', tag: 'A practical guide to financing options for your business: how they work and when to use them.',
        rows: [['Credit Card Stacking', 'No documents. Use it when you have strong personal credit and a young business.'], ['Working Capital', 'Use it for payroll, rent, supplies or a slow month.'], ['Line of Credit', 'Keep money on hand and only pay for what you draw.'], ['Term Loan', 'Spread a big one-time cost over 1 to 5 years.'], ['SBA Loan', 'Longer terms and low rates, if you can wait 4 to 8 weeks.'], ['Equipment Financing', 'Buy or lease machines, vehicles and technology.'], ['Invoice Factoring', 'Get paid now on invoices your customers owe you.'], ['Commercial Real Estate', 'Buy or refinance the property your business uses.']] },
      es: { title: 'Guía de financiamiento', tag: 'Una guía práctica de las opciones de financiamiento para su negocio: cómo funcionan y cuándo usarlas.',
        rows: [['Combinación de tarjetas', 'Sin documentos. Úsela si tiene buen crédito personal y un negocio joven.'], ['Capital de trabajo', 'Para nómina, alquiler, suministros o un mes lento.'], ['Línea de crédito', 'Tenga fondos disponibles y pague solo lo que usa.'], ['Préstamo a plazo', 'Pague un gasto grande en 1 a 5 años.'], ['Préstamo SBA', 'Plazos largos y tasas bajas, si puede esperar de 4 a 8 semanas.'], ['Financiamiento de equipos', 'Compre o arriende máquinas, vehículos y tecnología.'], ['Factoraje de facturas', 'Cobre hoy las facturas que sus clientes le deben.'], ['Bienes raíces comerciales', 'Compre o refinancie la propiedad de su negocio.']] } },
    { id: 'brochure', cat: 'g', photo: 'josh', photoWhite: 'handshake',
      en: { title: 'Become a Referral Partner', kick: 'Partner program', tag: 'Know business owners? Refer them to our team and earn a commission when they get funded.', pts: ['Free to join', 'Track every client in your portal', 'Our team does the heavy lifting'] },
      es: { title: 'Conviértase en socio referidor', kick: 'Programa de socios', tag: '¿Conoce dueños de negocios? Refiéralos a nuestro equipo y gane una comisión cuando reciban fondos.', pts: ['Sin costo para unirse', 'Siga cada cliente en su portal', 'Nuestro equipo hace el trabajo'] } },

    { id: 'ar', cat: 'p', photo: 'pair',
      en: { title: 'Accounts Receivable Financing', tag: 'Get cash now for invoices your customers haven’t paid yet.', pts: ['Advance up to 80% of your invoices', 'No revenue minimum', 'Poor credit accepted'] },
      es: { title: 'Financiamiento de cuentas por cobrar', tag: 'Obtenga efectivo hoy por las facturas que sus clientes aún no han pagado.', pts: ['Anticipo de hasta el 80% de sus facturas', 'Sin ingresos mínimos', 'Se acepta crédito bajo'] } },
    { id: 'bridge', cat: 'p', photo: 'building',
      en: { title: 'Bridge Loan', tag: 'Short-term money to cover a gap until longer-term funding or a sale comes through.', pts: ['Move on time-sensitive deals', 'Cover the gap before a sale or refinance', 'Real advisors walk you through it'] },
      es: { title: 'Préstamo puente', tag: 'Dinero a corto plazo para cubrir una brecha hasta recibir financiamiento a largo plazo o cerrar una venta.', pts: ['Aproveche oportunidades con fecha límite', 'Cubra la brecha antes de vender o refinanciar', 'Asesores reales lo acompañan'] } },
    { id: 'credit', cat: 'p', photo: 'desk',
      en: { title: 'Business Credit', tag: 'Flexible credit solutions to support your cash flow and day-to-day operations.', pts: ['Lines of credit up to $750,000', 'Credit card stacking: $10,000 to $150,000', 'No-doc options based on your credit'] },
      es: { title: 'Crédito empresarial', tag: 'Soluciones de crédito flexibles para su flujo de efectivo y sus operaciones diarias.', pts: ['Líneas de crédito de hasta $750,000', 'Combinación de tarjetas: $10,000 a $150,000', 'Opciones sin documentos según su crédito'] } },
    { id: 'loc', cat: 'p', photo: 'desk',
      en: { title: 'Business Line of Credit', tag: 'A revolving limit you draw from when you need it.', pts: ['Up to $750,000', 'Only pay interest on what you draw', 'Use it again as you repay'] },
      es: { title: 'Línea de crédito empresarial', tag: 'Un límite renovable que usa cuando lo necesita.', pts: ['Hasta $750,000', 'Pague interés solo por lo que usa', 'Vuelva a usarla a medida que paga'] } },
    { id: 'cannabis', cat: 'p', photo: 'greenhouse',
      en: { title: 'Cannabis Financing', tag: 'Funding options for licensed cannabis businesses, where banks often say no.', pts: ['For licensed operators', 'Options when banks say no', 'Several programs to compare'] },
      es: { title: 'Financiamiento para cannabis', tag: 'Opciones de financiamiento para negocios de cannabis con licencia, donde los bancos suelen decir que no.', pts: ['Para operadores con licencia', 'Opciones cuando el banco dice que no', 'Varios programas para comparar'] } },
    { id: 'cre', cat: 'p', photo: 'building',
      en: { title: 'Commercial Real Estate Financing', tag: 'Buy or refinance offices, retail space, warehouses and other business property.', pts: ['$50,000 to $10 million', 'Terms from 12 months to 30 years', 'Purchase or refinance'] },
      es: { title: 'Financiamiento de bienes raíces comerciales', tag: 'Compre o refinancie oficinas, locales, almacenes y otras propiedades comerciales.', pts: ['$50,000 a $10 millones', 'Plazos de 12 meses a 30 años', 'Compra o refinanciamiento'] } },
    { id: 'stack', cat: 'p', photo: 'cards',
      en: { title: 'Credit Card Stacking', tag: 'Turn strong personal credit into $10,000 to $150,000 to use in your business.', pts: ['No bank statements or tax returns', 'Pre-approval is a soft credit pull', 'Works for brand-new businesses'] },
      es: { title: 'Combinación de tarjetas de crédito', tag: 'Convierta su buen crédito personal en $10,000 a $150,000 para su negocio.', pts: ['Sin estados de cuenta ni declaraciones', 'La preaprobación es una consulta suave', 'Funciona para negocios nuevos'] } },
    { id: 'equip', cat: 'p', photo: 'warehouse',
      en: { title: 'Equipment Financing', tag: 'Get the equipment your business needs to operate, grow and stay competitive.', pts: ['Up to $5 million', 'Machines, vehicles and technology', 'Loan or lease options'] },
      es: { title: 'Financiamiento de equipos', tag: 'Obtenga el equipo que su negocio necesita para operar, crecer y competir.', pts: ['Hasta $5 millones', 'Máquinas, vehículos y tecnología', 'Opciones de préstamo o arrendamiento'] } },
    { id: 'flip', cat: 'p', photo: 'house',
      en: { title: 'Fix and Flip Financing', tag: 'Short-term financing to buy, renovate and resell a property.', pts: ['$50,000 to $10 million', 'For new and experienced investors', 'Rates from 7.99%'] },
      es: { title: 'Financiamiento para comprar y renovar', tag: 'Financiamiento a corto plazo para comprar, renovar y revender una propiedad.', pts: ['$50,000 a $10 millones', 'Para inversionistas nuevos y con experiencia', 'Tasas desde 7.99%'] } },
    { id: 'franchise', cat: 'p', photo: 'storefront',
      en: { title: 'Franchise Financing', tag: 'Funding to buy or run a franchise, including fees, equipment and working capital.', pts: ['Franchise fees', 'Equipment and build-out', 'Working capital to open the doors'] },
      es: { title: 'Financiamiento de franquicias', tag: 'Fondos para comprar u operar una franquicia, incluidos cuotas, equipos y capital de trabajo.', pts: ['Cuotas de franquicia', 'Equipos y adecuaciones', 'Capital de trabajo para abrir'] } },
    { id: 'po', cat: 'p', photo: 'warehouse',
      en: { title: 'Purchase Order Financing', tag: 'Fill big customer orders without draining your cash.', pts: ['Up to 95% of the order', 'Paid directly to your supplier', 'No credit minimum'] },
      es: { title: 'Financiamiento de órdenes de compra', tag: 'Cumpla pedidos grandes sin agotar su efectivo.', pts: ['Hasta el 95% del pedido', 'Se paga directo a su proveedor', 'Sin puntaje mínimo'] } },
    { id: 'rip', cat: 'p', photo: 'house',
      en: { title: 'Residential Investment Property Funding', tag: 'Financing for rental and investment homes.', pts: ['$50,000 to $10 million', 'Rentals and investment homes', 'Rates from 7.99%'] },
      es: { title: 'Financiamiento de propiedades de inversión', tag: 'Financiamiento para viviendas de alquiler e inversión.', pts: ['$50,000 a $10 millones', 'Viviendas de alquiler e inversión', 'Tasas desde 7.99%'] } },
    { id: 'sba', cat: 'p', photo: 'storefront',
      en: { title: 'SBA Loans', tag: 'Government-backed financing to help your business grow.', pts: ['Up to $5 million', '10 to 25 year terms', 'Rates from Prime + 1%'] },
      es: { title: 'Préstamos SBA', tag: 'Financiamiento respaldado por el gobierno para hacer crecer su negocio.', pts: ['Hasta $5 millones', 'Plazos de 10 a 25 años', 'Tasas desde Prime + 1%'] } },
    { id: 'small', cat: 'p', photo: 'owner',
      en: { title: 'Small Business Loans', tag: 'Funding for new and established businesses, matched to what you need it for.', pts: ['Working capital, credit lines and loans', 'No-doc options based on your credit', 'Real advisors and options to compare'] },
      es: { title: 'Préstamos para pequeñas empresas', tag: 'Fondos para negocios nuevos y establecidos, según lo que necesite.', pts: ['Capital de trabajo, líneas y préstamos', 'Opciones sin documentos según su crédito', 'Asesores reales y opciones para comparar'] } },
    { id: 'term', cat: 'p', photo: 'pair',
      en: { title: 'Term Loans', tag: 'A lump sum repaid in fixed payments over a set period.', pts: ['Up to $10 million', '1 to 5 year terms', 'Monthly payments available'] },
      es: { title: 'Préstamos a plazo', tag: 'Una suma única que se paga con cuotas fijas durante un período determinado.', pts: ['Hasta $10 millones', 'Plazos de 1 a 5 años', 'Pagos mensuales disponibles'] } },
    { id: 'wc', cat: 'p', photo: 'retail',
      en: { title: 'Working Capital Loans', tag: 'Short-term funding for payroll, rent, supplies and other everyday costs.', pts: ['$10,000 to $10 million', '6 to 36 month terms', 'Based on your monthly revenue'] },
      es: { title: 'Préstamos de capital de trabajo', tag: 'Fondos a corto plazo para nómina, alquiler, suministros y otros gastos diarios.', pts: ['$10,000 a $10 millones', 'Plazos de 6 a 36 meses', 'Según sus ingresos mensuales'] } },

    { id: 'trucking', cat: 'i', photo: 'truck',
      en: { title: 'Funding for Trucking', tag: 'Keep your trucks moving while you wait on freight payments.', pts: ['Trucks and trailers', 'Repairs and fuel', 'Payroll between freight payments'] },
      es: { title: 'Fondos para transporte', tag: 'Mantenga sus camiones en marcha mientras espera el pago de los fletes.', pts: ['Camiones y remolques', 'Reparaciones y combustible', 'Nómina entre pagos de fletes'] } },
    { id: 'retail', cat: 'i', photo: 'retail',
      en: { title: 'Funding for Retail', tag: 'Stock up for busy seasons, update your store or smooth out slow months.', pts: ['Inventory for busy seasons', 'Store updates and equipment', 'Cash flow in slow months'] },
      es: { title: 'Fondos para comercios', tag: 'Abastézcase para las temporadas altas, renueve su tienda o equilibre los meses lentos.', pts: ['Inventario para temporadas altas', 'Mejoras y equipos para la tienda', 'Efectivo en los meses lentos'] } },
    { id: 'restaurant', cat: 'i', photo: 'kitchen',
      en: { title: 'Funding for Restaurants', tag: 'Kitchen equipment, renovations, staffing and day-to-day cash flow.', pts: ['Kitchen equipment', 'Renovations and new locations', 'Payroll and daily cash flow'] },
      es: { title: 'Fondos para restaurantes', tag: 'Equipos de cocina, renovaciones, personal y flujo de efectivo diario.', pts: ['Equipos de cocina', 'Renovaciones y nuevas sedes', 'Nómina y efectivo diario'] } },
    { id: 'health', cat: 'i', photo: 'clinic',
      en: { title: 'Funding for Healthcare', tag: 'Medical equipment, new locations and cash flow while claims get paid.', pts: ['Medical equipment', 'New locations', 'Cash flow while claims get paid'] },
      es: { title: 'Fondos para el sector salud', tag: 'Equipos médicos, nuevas sedes y flujo de efectivo mientras se pagan los reclamos.', pts: ['Equipos médicos', 'Nuevas sedes', 'Efectivo mientras se pagan los reclamos'] } },
    { id: 'contract', cat: 'i', photo: 'contractor',
      en: { title: 'Funding for General Contractors', tag: 'Materials, crews and equipment between project payments.', pts: ['Materials and equipment', 'Crew payroll between draws', 'Take on bigger jobs'] },
      es: { title: 'Fondos para contratistas', tag: 'Materiales, personal y equipos entre los pagos de cada proyecto.', pts: ['Materiales y equipos', 'Nómina del equipo entre pagos', 'Acepte proyectos más grandes'] } },
    { id: 'auto', cat: 'i', photo: 'auto',
      en: { title: 'Funding for Auto Repair', tag: 'Lifts, tools, parts and shop upgrades.', pts: ['Lifts and diagnostic tools', 'Parts and inventory', 'Shop upgrades and expansion'] },
      es: { title: 'Fondos para talleres mecánicos', tag: 'Elevadores, herramientas, repuestos y mejoras para el taller.', pts: ['Elevadores y herramientas de diagnóstico', 'Repuestos e inventario', 'Mejoras y ampliación del taller'] } }
  ];
  var PHOTO_FILES = { owner: 'img/flyer/owner.jpg', pair: 'img/flyer/pair.jpg', warehouse: 'img/flyer/warehouse.jpg', storefront: 'img/flyer/storefront.jpg', desk: 'img/flyer/desk.jpg', building: 'img/flyer/building.jpg', house: 'img/flyer/house.jpg', truck: 'img/flyer/truck.jpg', kitchen: 'img/flyer/kitchen.jpg', clinic: 'img/flyer/clinic.jpg', contractor: 'img/flyer/contractor.jpg', auto: 'img/flyer/auto.jpg', retail: 'img/flyer/retail.jpg', greenhouse: 'img/flyer/greenhouse.jpg', cards: 'img/flyer/cards.jpg', josh: 'img/deal.jpg', handshake: 'img/stock-meeting.jpg' };
  var photos = {};
  function load() {
    return Promise.all(Object.keys(PHOTO_FILES).map(function (k) {
      if (photos[k]) return photos[k].ready;
      var im = new Image(); photos[k] = { img: im };
      photos[k].ready = new Promise(function (ok) { im.onload = ok; im.onerror = ok; });
      im.src = PHOTO_FILES[k]; return photos[k].ready;
    }));
  }

  var NAVY = '#0B1F4B', ROYAL = '#1D4ED8', BRIGHT = '#2F6BFF', INK = '#0B1220', SOFT = '#DCE6FF', FONT = 'Inter, Arial, sans-serif';
  var W = 1080, H = 1350;
  var TXT = {
    en: { kick: 'Business funding', scan: 'Scan to get started', start: 'Get started:', hours: 'Mon–Fri, 10am–5pm EST' },
    es: { kick: 'Financiamiento empresarial', scan: 'Escanee para empezar', start: 'Empiece aquí:', hours: 'Lun–Vie, 10am–5pm EST' }
  };

  function lines(c, text, max) { var out = [], line = ''; String(text).split(' ').forEach(function (w) { var t = line ? line + ' ' + w : w; if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
  // The biggest size (down to min) at which the text fits in maxLines.
  function fit(c, text, weight, size, min, max, maxLines) { var s = size, l; do { c.font = weight + ' ' + s + 'px ' + FONT; l = lines(c, text, max); if (l.length <= maxLines) break; s -= 4; } while (s > min); return { size: s, lines: l.slice(0, maxLines) }; }
  /* Where the face (or the subject) is in each photo, as a share of its height, so crops keep it in view. */
  var FACE = { auto: .24, clinic: .22, contractor: .2, kitchen: .17, owner: .27, pair: .22, retail: .25, josh: .36, cards: .62 };
  function cover(c, img, x, y, w, h, focusY, face) {
    if (!img || !img.naturalWidth) { c.fillStyle = '#C9D6F5'; c.fillRect(x, y, w, h); return; }
    var r = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / r, sh = h / r, sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) * (focusY == null ? .5 : focusY);
    // With a known face, put it a little below the middle of the window (the curve above covers the top edge).
    if (face != null) sy = Math.max(0, Math.min(img.naturalHeight - sh, face * img.naturalHeight - .58 * sh));
    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function check(c, x, y, r) { c.fillStyle = BRIGHT; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = r * .28; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - r * .45, y + r * .02); c.lineTo(x - r * .1, y + r * .38); c.lineTo(x + r * .5, y - r * .35); c.stroke(); }
  function upper(t, lang) { return String(t).toLocaleUpperCase(lang === 'es' ? 'es' : 'en'); }
  function logoFit(c, img, x, y, maxW, maxH) { if (!img || !img.width) return 0; var r = Math.min(maxW / img.width, maxH / img.height), w = img.width * r, h = img.height * r; c.drawImage(img, x, y + (maxH - h) / 2, w, h); return w; }
  // Our logo, the partner's, or both, on a white chip so they read on any background.
  function brandChip(c, o, x, y, h) {
    var parts = [];
    if (o.brand !== 'white' && o.logo) parts.push(o.logo);
    if (o.brand !== 'tbf' && o.partnerLogo) parts.push(o.partnerLogo);
    var pad = 22, inner = h - pad * 2, widths = parts.map(function (im) { return Math.min(260, im.width * inner / im.height); });
    var label = !parts.length ? (o.company || o.name || '') : '';
    if (label) { c.font = '800 34px ' + FONT; widths = [Math.min(420, c.measureText(label).width)]; }
    if (!widths.length) return;
    var w = widths.reduce(function (a, b) { return a + b; }, 0) + pad * 2 + (widths.length - 1) * 28;
    c.save(); c.shadowColor = 'rgba(11,31,75,.18)'; c.shadowBlur = 18; c.fillStyle = '#fff'; rrect(c, x, y, w, h, 18); c.fill(); c.restore();
    if (label) { c.fillStyle = NAVY; c.textBaseline = 'middle'; c.fillText(label, x + pad, y + h / 2, 420); c.textBaseline = 'alphabetic'; return; }
    var cx = x + pad; parts.forEach(function (im, i) { logoFit(c, im, cx, y + pad, widths[i], inner); cx += widths[i] + 28; });
  }
  function qr(c, url, x, y, size) {
    if (typeof qrcode !== 'function' || !url) return false;
    var q = qrcode(0, 'M'); q.addData(url); q.make();
    var n = q.getModuleCount(), quiet = 2, cell = size / (n + quiet * 2);
    c.fillStyle = '#fff'; rrect(c, x - 8, y - 8, size + 16, size + 16, 14); c.fill();
    c.fillStyle = NAVY;
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(Math.floor(x + (k + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
    return true;
  }
  function globe(c, x, y, r) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.beginPath(); c.ellipse(x, y, r * .45, r, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.stroke(); }
  function phoneIcon(c, x, y, r) { c.strokeStyle = '#fff'; c.lineWidth = 3; rrect(c, x - r * .55, y - r, r * 1.1, r * 2, 6); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y + r * .7, 2.5, 0, 7); c.fill(); }

  // Navy contact bar along the bottom, like the brand flyers.
  function footer(c, o, t) {
    var y = H - 116; c.fillStyle = NAVY; c.fillRect(0, y, W, 116); c.fillStyle = BRIGHT; c.fillRect(0, y, W, 8);
    var left = o.brand === 'tbf' ? 'thebusinessfunders.com' : (o.brand === 'white' ? (o.company || o.name) : (o.name || o.company)) || '';
    var right = o.brand === 'tbf' ? o.tbfPhone : o.phone;
    c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = '700 32px ' + FONT;
    var lw = c.measureText(left).width, rw = c.measureText(right).width, gap = 90, total = 50 + lw + gap + 50 + rw, x = Math.max(50, (W - total) / 2), cy = y + 50;
    if (left) { globe(c, x + 18, cy, 17); c.fillText(left, x + 50, cy, 520); }
    var dx = x + 50 + Math.min(lw, 520) + gap / 2; c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(dx, cy - 22, 2, 44);
    var px = dx + gap / 2; phoneIcon(c, px + 14, cy, 17); c.fillStyle = '#fff'; c.fillText(right, px + 46, cy);
    c.font = '500 22px ' + FONT; c.fillStyle = SOFT; c.textAlign = 'center';
    c.fillText(o.brand === 'tbf' ? t.hours : (o.email || ''), W / 2, y + 92, W - 100); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }
  // QR code to the partner's own link, with the link written out for anyone who can't scan.
  function scanBlock(c, o, t, x, y, size) {
    if (!qr(c, o.url, x, y, size)) return;
    c.fillStyle = NAVY; c.font = '700 22px ' + FONT; c.textAlign = 'center'; c.fillText(t.scan, x + size / 2, y + size + 40); c.textAlign = 'left';
  }
  function linkLine(c, o, t, x, y, max) { c.fillStyle = '#5B6478'; c.font = '500 21px ' + FONT; c.fillText(t.start + ' ' + o.url.replace(/^https?:\/\//, ''), x, y, max); }

  function drawProduct(c, f, d, o, t, lang) {
    // Navy panel sized to the text, a curved edge and blue swoosh, then the photo, then the list and QR code.
    var T, G, y;
    function text(paint) {
      c.font = '800 26px ' + FONT; if ('letterSpacing' in c) c.letterSpacing = '4px'; if (paint) { c.fillStyle = '#93B4FF'; c.fillText(upper(d.kick || t.kick, lang), 64, 206); } if ('letterSpacing' in c) c.letterSpacing = '0px';
      T = fit(c, upper(d.title, lang), '900', 96, 56, W - 128, 3); y = 206 + T.size * 1.04;
      c.font = '900 ' + T.size + 'px ' + FONT; T.lines.forEach(function (l) { if (paint) { c.fillStyle = '#fff'; c.fillText(l, 62, y); } y += T.size * 1.02; });
      y += 26 - T.size * 1.02; if (paint) { c.fillStyle = BRIGHT; c.fillRect(64, y, 130, 10); }
      G = fit(c, d.tag, '500', 32, 25, W - 140, 2); y += 22 + G.size;
      G.lines.forEach(function (l) { if (paint) { c.fillStyle = SOFT; c.fillText(l, 64, y); } y += G.size * 1.3; });
      return y - G.size * 1.3;
    }
    var bottom = Math.max(540, text(false) + 44);
    var pk = o.brand === 'white' && f.photoWhite ? f.photoWhite : f.photo;
    cover(c, photos[pk] && photos[pk].img, 0, bottom - 40, W, 1000 - (bottom - 40), .5, FACE[pk]);
    c.fillStyle = BRIGHT; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, bottom + 14); c.quadraticCurveTo(W * .5, bottom + 150, 0, bottom + 34); c.closePath(); c.fill();
    c.fillStyle = NAVY; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, bottom - 12); c.quadraticCurveTo(W * .5, bottom + 118, 0, bottom); c.closePath(); c.fill();
    c.fillStyle = 'rgba(47,107,255,.22)'; c.beginPath(); c.moveTo(W * .62, 0); c.lineTo(W, 0); c.lineTo(W, 300); c.closePath(); c.fill();
    brandChip(c, o, 60, 48, 96);
    text(true);
    // What it's good for, with the QR code to the right.
    var qs = 128; c.font = '700 32px ' + FONT;
    d.pts.slice(0, 3).forEach(function (p, i) { var yy = 1062 + i * 52; check(c, 82, yy - 11, 19); c.fillStyle = INK; c.font = '700 32px ' + FONT; c.fillText(p, 118, yy, W - 118 - qs - 100); });
    scanBlock(c, o, t, W - qs - 66, 1022, qs);
  }

  function drawHero(c, f, d, o, t, lang) {
    // Owner photo top right, fading into white on the left.
    cover(c, photos[f.photo] && photos[f.photo].img, 420, 0, 660, 600, .25);
    var g = c.createLinearGradient(420, 0, 640, 0); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(420, 0, 222, 600);
    brandChip(c, o, 50, 46, 104);
    // Blue banner with the headline.
    c.fillStyle = NAVY; c.beginPath(); c.moveTo(0, 352); c.lineTo(860, 352); c.lineTo(800, 600); c.lineTo(0, 600); c.closePath(); c.fill();
    c.fillStyle = ROYAL; c.beginPath(); c.moveTo(0, 372); c.lineTo(820, 372); c.lineTo(768, 584); c.lineTo(0, 584); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.font = '800 40px ' + FONT; c.fillText(upper(d.pre, lang), 48, 440, 720);
    var B = fit(c, upper(d.big, lang), '900', 104, 60, 720, 1); c.fillText(B.lines[0], 46, 440 + 18 + B.size * .92, 720);
    // Second photo with the list beside it.
    c.save(); rrect(c, 48, 640, 470, 330, 26); c.clip(); cover(c, photos[f.photo2] && photos[f.photo2].img, 48, 640, 470, 330, .4); c.restore();
    c.strokeStyle = BRIGHT; c.lineWidth = 8; rrect(c, 48, 640, 470, 330, 26); c.stroke();
    var ps = Math.min.apply(null, d.pts.map(function (p) { return fit(c, p, '800', 36, 26, W - 618 - 40, 1).size; }));
    c.font = '800 ' + ps + 'px ' + FONT; d.pts.forEach(function (p, i) { var yy = 700 + i * 78; check(c, 580, yy - 12, 22); c.fillStyle = NAVY; c.fillText(p, 618, yy, W - 618 - 40); });
    var G = fit(c, d.tag, '600', 32, 24, W - 96 - 190, 3), y = 1040; c.fillStyle = INK;
    G.lines.forEach(function (l) { c.fillText(l, 48, y); y += G.size * 1.3; });
    linkLine(c, o, t, 48, 1196, W - 96 - 190);
    scanBlock(c, o, t, W - 150 - 50, 1010, 150);
  }

  function drawGuide(c, f, d, o, t, lang) {
    c.fillStyle = NAVY; c.fillRect(0, 0, W, 372); c.fillStyle = 'rgba(47,107,255,.22)'; c.beginPath(); c.moveTo(W * .55, 0); c.lineTo(W, 0); c.lineTo(W, 372); c.lineTo(W * .78, 372); c.closePath(); c.fill();
    c.fillStyle = BRIGHT; c.fillRect(0, 372, W, 10);
    brandChip(c, o, 60, 40, 88);
    c.fillStyle = '#fff'; c.font = '900 92px ' + FONT; c.fillText(upper(d.title, lang), 60, 228, W - 120);
    var G = fit(c, d.tag, '500', 30, 24, W - 120, 2), y = 280; c.fillStyle = SOFT; G.lines.forEach(function (l) { c.fillText(l, 60, y); y += G.size * 1.3; });
    y = 430; d.rows.forEach(function (r, i) {
      if (i % 2 === 0) { c.fillStyle = '#F1F5FF'; c.fillRect(40, y - 40, W - 80, 86); }
      check(c, 80, y - 8, 17); c.fillStyle = NAVY; c.font = '800 28px ' + FONT; c.fillText(r[0], 112, y, W - 200);
      c.fillStyle = '#374151'; c.font = '500 23px ' + FONT; c.fillText(r[1], 112, y + 32, W - 170); y += 86;
    });
    linkLine(c, o, t, 48, 1196, W - 96 - 150);
    c.fillStyle = NAVY; c.font = '800 30px ' + FONT; c.fillText(t.scan, 48, 1150);
    qr(c, o.url, W - 130 - 50, 1078, 130);
  }

  /* o: { brand: 'tbf' | 'co' | 'white', logo, partnerLogo, name, company, phone, email, url, tbfPhone, type?: 'image/jpeg' } */
  function draw(id, lang, o) {
    var f = LIST.filter(function (x) { return x.id === id; })[0]; if (!f) return '';
    var d = f[lang === 'es' ? 'es' : 'en'], t = TXT[lang === 'es' ? 'es' : 'en'];
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
    (f.layout === 'hero' ? drawHero : f.layout === 'guide' ? drawGuide : drawProduct)(c, f, d, o, t, lang);
    footer(c, o, t);
    return cv.toDataURL(o.type || 'image/png', o.quality || 0.92);
  }
  return { list: LIST, load: load, draw: draw };
})();
