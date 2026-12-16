/* =====================================================================
   OOXML writers — XLSX, DOCX, PPTX generated from scratch (no libraries)
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, IO = APP.IO;
  const esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  };
  const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';

  function rels(list) {
    return XML_HEAD + '<Relationships xmlns="' + NS_PKG_REL + '">' +
      list.map(function (r) {
        return '<Relationship Id="' + r.id + '" Type="' + r.type + '" Target="' + r.target + '"/>';
      }).join('') + '</Relationships>';
  }

  /* ------------------------------------------------------------------ XLSX */
  function colName(i) {
    let s = '';
    i = i + 1;
    while (i > 0) {
      const m = (i - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      i = Math.floor((i - m) / 26);
    }
    return s;
  }
  function sheetXml(rows) {
    const body = rows.map(function (row, r) {
      const cells = row.map(function (v, c) {
        const ref = colName(c) + (r + 1);
        if (v == null || v === '') return '';
        if (typeof v === 'number' && isFinite(v)) {
          return '<c r="' + ref + '"><v>' + v + '</v></c>';
        }
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      }).join('');
      return '<row r="' + (r + 1) + '">' + cells + '</row>';
    }).join('');
    return XML_HEAD + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<cols><col min="1" max="12" width="24" customWidth="1"/></cols>' +
      '<sheetData>' + body + '</sheetData></worksheet>';
  }

  IO.xlsxSheets = function (sel) {
    const sheets = [];
    const itinerary = [['Trip', 'Day', 'Date', 'Start', 'End', 'Activity', 'Category', 'Location', 'Address', 'Estimated cost', 'Actual cost', 'Currency', 'Booking', 'Status', 'Notes']];
    sel.trips.forEach(function (t) {
      (t.days || []).forEach(function (d, i) {
        (d.activities || []).forEach(function (a) {
          itinerary.push([t.title, i + 1, a.startDate || d.date, a.startTime || '', a.endTime || '', a.title,
            APP.catMeta(a.category).l, a.location || '', a.address || '',
            a.estCost === '' ? '' : U.num(a.estCost), a.actCost === '' ? '' : U.num(a.actCost),
            a.currency || t.currency, a.booking || '', a.done ? 'Completed' : (a.paymentStatus || 'Planned'), a.notes || '']);
        });
      });
    });
    sheets.push({ name: 'Itinerary', rows: itinerary });

    const trav = [['Trip', 'Name', 'Type', 'Role', 'Age', 'Phone', 'Email', 'Emergency contact', 'Contribution', 'Notes']];
    sel.trips.forEach(function (t) {
      (t.travellers || []).forEach(function (p) {
        trav.push([t.title, p.name, p.type || '', p.role || '', p.age || '', p.phone || '', p.email || '', p.emergency || '',
          U.num(p.contribution) || '', p.notes || '']);
      });
    });
    sheets.push({ name: 'Travellers', rows: trav });

    const exp = [['Trip', 'Date', 'Time', 'Title', 'Category', 'Amount', 'Currency', 'Planned', 'Payment method', 'Paid by', 'Shared with', 'Notes']];
    sel.trips.forEach(function (t) {
      (t.expenses || []).forEach(function (e) {
        exp.push([t.title, e.date || '', e.time || '', e.title, e.category || '', U.num(e.amount), e.currency || t.currency,
          e.planned === '' || e.planned == null ? '' : U.num(e.planned), e.method || '', APP.travName(t, e.paidBy),
          (e.sharedWith || []).map(function (id) { return APP.travName(t, id); }).join(', '), e.notes || '']);
      });
    });
    sheets.push({ name: 'Expenses', rows: exp });

    const book = [['Trip', 'Type', 'Name / route', 'From', 'To', 'Start date', 'Start time', 'End date', 'End time', 'Reference', 'Seat', 'Terminal', 'Operator', 'Estimated', 'Actual', 'Currency', 'Status', 'Notes']];
    sel.trips.forEach(function (t) {
      (t.transport || []).forEach(function (x) {
        book.push([t.title, x.type || 'Transport', (x.from || '') + ' → ' + (x.to || ''), x.from || '', x.to || '',
          x.depDate || '', x.depTime || '', x.arrDate || '', x.arrTime || '', x.ref || '', x.seat || '', x.terminal || '',
          x.operator || '', x.estFare === '' ? '' : U.num(x.estFare), x.actFare === '' ? '' : U.num(x.actFare),
          t.currency, x.ref ? 'Booked' : 'Planned', x.notes || '']);
      });
      (t.stays || []).forEach(function (s) {
        book.push([t.title, 'Accommodation', s.name, s.address || '', '', s.inDate || '', s.inTime || '', s.outDate || '',
          s.outTime || '', s.ref || '', s.roomType || '', s.contact || '', s.website || '',
          s.estPrice === '' ? '' : U.num(s.estPrice), s.actPrice === '' ? '' : U.num(s.actPrice), t.currency,
          s.payStatus || '', s.instructions || '']);
      });
    });
    sheets.push({ name: 'Bookings', rows: book });

    const shop = [['Trip', 'Item', 'Shop', 'Quantity', 'Estimated price', 'Actual price', 'Currency', 'Status', 'Priority', 'For', 'Purchase date', 'Notes']];
    sel.trips.forEach(function (t) {
      (t.shopping || []).forEach(function (x) {
        shop.push([t.title, x.name, x.shop || '', U.num(x.qty) || 1, x.estPrice === '' ? '' : U.num(x.estPrice),
          x.actPrice === '' ? '' : U.num(x.actPrice), t.currency, x.status || '', x.priority || '', x.buyer || '', x.date || '', x.description || '']);
      });
    });
    sheets.push({ name: 'Shopping', rows: shop });

    const meals = [['Trip', 'Date', 'Time', 'Meal', 'Place', 'Cuisine', 'Location', 'Estimated', 'Actual', 'Currency', 'People', 'Reservation', 'Done']];
    sel.trips.forEach(function (t) {
      (t.meals || []).forEach(function (m) {
        meals.push([t.title, m.date || '', m.time || '', APP.mealMeta(m.meal).l, m.place || '', m.cuisine || '',
          m.location || '', m.estCost === '' ? '' : U.num(m.estCost), m.actCost === '' ? '' : U.num(m.actCost),
          t.currency, m.people || '', m.reservation || '', m.done ? 'Yes' : 'No']);
      });
    });
    sheets.push({ name: 'Meals', rows: meals });

    const pack = [['Trip', 'Item', 'Category', 'Quantity', 'Packed', 'Notes']];
    sel.trips.forEach(function (t) {
      (t.packing || []).forEach(function (x) {
        pack.push([t.title, x.name, x.category || '', U.num(x.qty) || 1, x.packed ? 'Yes' : 'No', x.notes || '']);
      });
    });
    sheets.push({ name: 'Packing', rows: pack });

    const notes = [['Trip', 'Title', 'Type', 'Date', 'Time', 'Reminder', 'Body']];
    sel.trips.forEach(function (t) {
      (t.notesList || []).forEach(function (n) {
        notes.push([t.title, n.title || '', n.type || '', n.date || '', n.time || '', n.reminder ? 'Yes' : 'No', n.body || '']);
      });
    });
    sheets.push({ name: 'Notes', rows: notes });
    return sheets.filter(function (s) { return s.rows.length > 1; });
  };

  IO.toXLSX = async function (sel) {
    const sheets = IO.xlsxSheets(sel);
    if (!sheets.length) throw new Error('Nothing selected to export.');
    const files = [];
    const ct = [XML_HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (s, i) {
        return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      }).join('') + '</Types>'];
    files.push({ name: '[Content_Types].xml', data: ct[0] });
    files.push({ name: '_rels/.rels', data: rels([{ id: 'rId1', type: NS_R + '/officeDocument', target: 'xl/workbook.xml' }]) });
    files.push({
      name: 'xl/workbook.xml',
      data: XML_HEAD + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + NS_R + '"><sheets>' +
        sheets.map(function (s, i) {
          return '<sheet name="' + esc(s.name.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
        }).join('') + '</sheets></workbook>'
    });
    files.push({
      name: 'xl/_rels/workbook.xml.rels',
      data: rels(sheets.map(function (s, i) {
        return { id: 'rId' + (i + 1), type: NS_R + '/worksheet', target: 'worksheets/sheet' + (i + 1) + '.xml' };
      }).concat([{ id: 'rId' + (sheets.length + 1), type: NS_R + '/styles', target: 'styles.xml' }]))
    });
    sheets.forEach(function (s, i) {
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sheetXml(s.rows) });
    });
    files.push({
      name: 'xl/styles.xml',
      data: XML_HEAD + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>' +
        '</styleSheet>'
    });
    return IO.zipWrite(files);
  };

  /* ------------------------------------------------------------------ DOCX */
  function docParagraph(text, opts) {
    opts = opts || {};
    const size = opts.size || 22;        // half-points
    const bold = opts.bold ? '<w:b/>' : '';
    const colour = opts.colour ? '<w:color w:val="' + opts.colour + '"/>' : '';
    const spacing = '<w:spacing w:before="' + (opts.before || 0) + '" w:after="' + (opts.after || 120) + '"/>';
    const align = opts.align ? '<w:jc w:val="' + opts.align + '"/>' : '';
    return '<w:p><w:pPr>' + spacing + align + '<w:rPr>' + bold + colour + '<w:sz w:val="' + size + '"/></w:rPr></w:pPr>' +
      '<w:r><w:rPr>' + bold + colour + '<w:sz w:val="' + size + '"/></w:rPr><w:t xml:space="preserve">' + esc(text) + '</w:t></w:r></w:p>';
  }
  function docTable(tb) {
    const border = '<w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) {
        return '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="DBE4EE"/>';
      }).join('') + '</w:tblBorders>';
    const cell = function (text, header) {
      return '<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>' +
        docParagraph(text, { size: 17, bold: !!header, colour: header ? '4A5C6E' : '23303E', after: 40 }) + '</w:tc>';
    };
    return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>' + border + '</w:tblPr>' +
      '<w:tr>' + tb.head.map(function (h) { return cell(h, true); }).join('') + '</w:tr>' +
      tb.rows.map(function (r) {
        return '<w:tr>' + r.map(function (c) { return cell(c, false); }).join('') + '</w:tr>';
      }).join('') + '</w:tbl>' + docParagraph('', { size: 8, after: 60 });
  }

  IO.toDOCX = async function (model, opts) {
    opts = opts || {};
    const body = [];
    body.push(docParagraph(model.title, { size: 40, bold: true, colour: '0F4A7A', after: 60 }));
    body.push(docParagraph(model.subtitle, { size: 20, colour: '5A6C7E', after: 240 }));
    model.sections.forEach(function (s) {
      body.push(docParagraph(s.heading, { size: 28, bold: true, colour: '0F4A7A', before: 240, after: 80 }));
      (s.paragraphs || []).forEach(function (p) {
        if (p) body.push(docParagraph(p, { size: 21, after: 100 }));
      });
      if (s.kv) {
        s.kv.forEach(function (r) {
          body.push('<w:p><w:pPr><w:spacing w:after="40"/></w:pPr>' +
            '<w:r><w:rPr><w:b/><w:sz w:val="19"/><w:color w:val="4A5C6E"/></w:rPr><w:t xml:space="preserve">' + esc(r[0]) + ': </w:t></w:r>' +
            '<w:r><w:rPr><w:sz w:val="19"/></w:rPr><w:t xml:space="preserve">' + esc(r[1]) + '</w:t></w:r></w:p>');
        });
      }
      (s.tables || []).forEach(function (tb) { if (tb.rows.length) body.push(docTable(tb)); });
    });
    if (opts.footerText || model.footer) {
      body.push(docParagraph((opts.footerText || model.footer) + ' · generated ' + model.generatedAt.toLocaleString('en-IN'),
        { size: 15, colour: '7B8A99', before: 240 }));
    }
    const sectPr = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"' +
      (opts.orientation === 'landscape' ? ' w:orient="landscape" w:w="16838" w:h="11906"' : '') + '/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>';
    const documentXml = XML_HEAD +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="' + NS_R + '">' +
      '<w:body>' + body.join('') + sectPr + '</w:body></w:document>';
    const files = [
      {
        name: '[Content_Types].xml',
        data: XML_HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
          '</Types>'
      },
      { name: '_rels/.rels', data: rels([{ id: 'rId1', type: NS_R + '/officeDocument', target: 'word/document.xml' }]) },
      { name: 'word/document.xml', data: documentXml }
    ];
    return IO.zipWrite(files);
  };

  /* ------------------------------------------------------------------ PPTX */
  const P_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="' + NS_R + '" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const SLIDE_W = 12192000, SLIDE_H = 6858000;

  function textBoxShape(id, name, x, y, cx, cy, paragraphs, opts) {
    opts = opts || {};
    const paras = paragraphs.map(function (p, i) {
      const runs = '<a:r><a:rPr lang="en-IN" sz="' + (opts.size || 1800) + '"' + (opts.bold ? ' b="1"' : '') +
        (opts.colour ? '><a:solidFill><a:srgbClr val="' + opts.colour + '"/></a:solidFill></a:rPr>' : '/>') +
        '<a:t>' + esc(p) + '</a:t></a:r>';
      const pPr = '<a:pPr' + (opts.bullet ? ' marL="285750" indent="-285750"><a:buFont typeface="Arial"/><a:buChar char="•"/></a:pPr>' : '/>');
      return '<a:p>' + pPr + runs + '</a:p>';
    }).join('');
    return '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + esc(name) + '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>' +
      '<p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>' +
      '<p:txBody><a:bodyPr wrap="square" lIns="91440" tIns="45720" rIns="91440" bIns="45720"><a:normAutofit/></a:bodyPr><a:lstStyle/>' + paras + '</p:txBody></p:sp>';
  }
  function accentBar(x, y, cx, cy, colour) {
    return '<p:sp><p:nvSpPr><p:cNvPr id="90" name="Accent"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>' +
      '<p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' +
      '<a:solidFill><a:srgbClr val="' + colour + '"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>';
  }
  function pictureShape(id, relId, x, y, cx, cy) {
    return '<p:pic><p:nvPicPr><p:cNvPr id="' + id + '" name="Photo"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>' +
      '<p:blipFill><a:blip r:embed="' + relId + '"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>' +
      '<p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>';
  }
  function slideXml(shapes) {
    return XML_HEAD + '<p:sld ' + P_NS + '><p:cSld><p:spTree>' +
      '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
      '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
      shapes.join('') + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
  }
  const THEME_XML = XML_HEAD + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Travel">' +
    '<a:themeElements><a:clrScheme name="Travel">' +
    '<a:dk1><a:srgbClr val="0E2233"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>' +
    '<a:dk2><a:srgbClr val="123A5E"/></a:dk2><a:lt2><a:srgbClr val="F2F6FB"/></a:lt2>' +
    '<a:accent1><a:srgbClr val="0F6FB8"/></a:accent1><a:accent2><a:srgbClr val="0F9E93"/></a:accent2>' +
    '<a:accent3><a:srgbClr val="F2A33C"/></a:accent3><a:accent4><a:srgbClr val="8E6CC9"/></a:accent4>' +
    '<a:accent5><a:srgbClr val="E2622B"/></a:accent5><a:accent6><a:srgbClr val="2F7D4F"/></a:accent6>' +
    '<a:hlink><a:srgbClr val="0F6FB8"/></a:hlink><a:folHlink><a:srgbClr val="7A7BD1"/></a:folHlink>' +
    '</a:clrScheme><a:fontScheme name="Travel"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>' +
    '<a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>' +
    '<a:fmtScheme name="Travel"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
    '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>' +
    '<a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
    '<a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>' +
    '<a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>' +
    '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle>' +
    '<a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>' +
    '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
    '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>' +
    '</a:fmtScheme></a:themeElements></a:theme>';

  IO.toPPTX = async function (model, opts) {
    opts = opts || {};
    const accent = (APP.prefs.accent || '#0f6fb8').replace('#', '').toUpperCase();
    const slides = [];
    let media = null;

    // title slide
    let titleShapes = [accentBar(0, 0, SLIDE_W, 140000, accent)];
    if (opts.cover && model.cover) {
      media = model.cover;
      titleShapes.push(pictureShape(10, 'rId2', 0, SLIDE_H - 2400000, SLIDE_W, 2400000));
      titleShapes.push(textBoxShape(11, 'Title', 838200, 1300000, 10400000, 1400000,
        [model.title], { size: 4000, bold: true, colour: '0F2B45' }));
      titleShapes.push(textBoxShape(12, 'Subtitle', 838200, 2700000, 10400000, 900000,
        [model.subtitle], { size: 1800, colour: '41566B' }));
    } else {
      titleShapes.push(accentBar(0, SLIDE_H - 600000, SLIDE_W, 600000, accent));
      titleShapes.push(textBoxShape(11, 'Title', 838200, 2200000, 10400000, 1600000,
        [model.title], { size: 4400, bold: true, colour: '0F2B45' }));
      titleShapes.push(textBoxShape(12, 'Subtitle', 838200, 3900000, 10400000, 900000,
        [model.subtitle], { size: 1800, colour: '41566B' }));
    }
    slides.push({ shapes: titleShapes, rels: media ? [{ id: 'rId2', type: NS_R + '/image', target: '../media/image1.jpeg' }] : [] });

    // content slides: split report sections into groups of up to 6 lines
    function bulletsSlide(heading, lines) {
      const shapes = [
        accentBar(0, 0, 180000, SLIDE_H, accent),
        textBoxShape(11, 'Heading', 700000, 420000, 10800000, 900000, [heading], { size: 2800, bold: true, colour: '0F2B45' }),
        textBoxShape(12, 'Body', 700000, 1400000, 10800000, 4900000, lines, { size: 1500, colour: '2B3B4C', bullet: true })
      ];
      slides.push({ shapes: shapes, rels: [] });
    }

    model.sections.forEach(function (s) {
      let lines = [];
      (s.paragraphs || []).forEach(function (p) { if (p) lines.push(p); });
      if (s.kv) s.kv.forEach(function (r) { lines.push(r[0] + ': ' + r[1]); });
      (s.tables || []).forEach(function (tb) {
        lines.push(tb.head.join(' · '));
        tb.rows.forEach(function (r) {
          const line = r.filter(function (c) { return c !== ''; }).join(' · ');
          if (line) lines.push(line);
        });
      });
      if (!lines.length) return;
      const chunks = [];
      for (let i = 0; i < lines.length; i += 6) chunks.push(lines.slice(i, i + 6));
      chunks.forEach(function (chunk, idx) {
        bulletsSlide(s.heading + (chunks.length > 1 ? ' (' + (idx + 1) + '/' + chunks.length + ')' : ''), chunk);
      });
    });

    const files = [];
    files.push({
      name: '[Content_Types].xml',
      data: XML_HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        (media ? '<Default Extension="jpeg" ContentType="image/jpeg"/>' : '') +
        '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
        '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>' +
        '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>' +
        slides.map(function (s, i) {
          return '<Override PartName="/ppt/slides/slide' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>';
        }).join('') +
        '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
        '<Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>' +
        '<Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>' +
        '<Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>' +
        '</Types>'
    });
    files.push({ name: '_rels/.rels', data: rels([{ id: 'rId1', type: NS_R + '/officeDocument', target: 'ppt/presentation.xml' }]) });
    files.push({
      name: 'ppt/presentation.xml',
      data: XML_HEAD + '<p:presentation ' + P_NS + '>' +
        '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
        '<p:sldIdLst>' + slides.map(function (s, i) {
          return '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 2) + '"/>';
        }).join('') + '</p:sldIdLst>' +
        '<p:sldSz cx="' + SLIDE_W + '" cy="' + SLIDE_H + '"/>' +
        '<p:notesSz cx="6858000" cy="9144000"/></p:presentation>'
    });
    const presRels = [{ id: 'rId1', type: NS_R + '/slideMaster', target: 'slideMasters/slideMaster1.xml' }]
      .concat(slides.map(function (s, i) {
        return { id: 'rId' + (i + 2), type: NS_R + '/slide', target: 'slides/slide' + (i + 1) + '.xml' };
      }))
      .concat([
        { id: 'rId' + (slides.length + 2), type: NS_R + '/theme', target: 'theme/theme1.xml' },
        { id: 'rId' + (slides.length + 3), type: NS_R + '/presProps', target: 'presProps.xml' },
        { id: 'rId' + (slides.length + 4), type: NS_R + '/viewProps', target: 'viewProps.xml' },
        { id: 'rId' + (slides.length + 5), type: NS_R + '/tableStyles', target: 'tableStyles.xml' }
      ]);
    files.push({ name: 'ppt/_rels/presentation.xml.rels', data: rels(presRels) });
    files.push({
      name: 'ppt/slideMasters/slideMaster1.xml',
      data: XML_HEAD + '<p:sldMaster ' + P_NS + '><p:cSld><p:spTree>' +
        '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
        '</p:spTree></p:cSld>' +
        '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
        '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>'
    });
    files.push({
      name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      data: rels([
        { id: 'rId1', type: NS_R + '/slideLayout', target: '../slideLayouts/slideLayout1.xml' },
        { id: 'rId2', type: NS_R + '/theme', target: '../theme/theme1.xml' }
      ])
    });
    files.push({
      name: 'ppt/slideLayouts/slideLayout1.xml',
      data: XML_HEAD + '<p:sldLayout ' + P_NS + ' type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>' +
        '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
        '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
        '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>'
    });
    files.push({
      name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
      data: rels([{ id: 'rId1', type: NS_R + '/slideMaster', target: '../slideMasters/slideMaster1.xml' }])
    });
    slides.forEach(function (s, i) {
      files.push({ name: 'ppt/slides/slide' + (i + 1) + '.xml', data: slideXml(s.shapes) });
      files.push({
        name: 'ppt/slides/_rels/slide' + (i + 1) + '.xml.rels',
        data: rels([{ id: 'rId1', type: NS_R + '/slideLayout', target: '../slideLayouts/slideLayout1.xml' }].concat(s.rels))
      });
    });
    files.push({ name: 'ppt/theme/theme1.xml', data: THEME_XML });
    files.push({ name: 'ppt/presProps.xml', data: XML_HEAD + '<p:presentationPr ' + P_NS + '/>' });
    files.push({ name: 'ppt/viewProps.xml', data: XML_HEAD + '<p:viewPr ' + P_NS + '/>' });
    files.push({ name: 'ppt/tableStyles.xml', data: XML_HEAD + '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>' });
    if (media) {
      const base64 = String(media).split(',')[1];
      const bin = atob(base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      files.push({ name: 'ppt/media/image1.jpeg', data: arr, store: true });
    }
    return IO.zipWrite(files);
  };

  /* ------------------------------------------------------- XLSX/CSV import */
  IO.readXLSX = async function (bytes) {
    const entries = await IO.zipRead(bytes);
    const map = {};
    entries.forEach(function (e) { map[e.name] = e.data; });
    const shared = [];
    if (map['xl/sharedStrings.xml']) {
      const xml = IO.text(map['xl/sharedStrings.xml']);
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      Array.prototype.forEach.call(doc.getElementsByTagName('si'), function (si) {
        shared.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join(''));
      });
    }
    const wb = map['xl/workbook.xml'] ? new DOMParser().parseFromString(IO.text(map['xl/workbook.xml']), 'application/xml') : null;
    const relsXml = map['xl/_rels/workbook.xml.rels'] ? new DOMParser().parseFromString(IO.text(map['xl/_rels/workbook.xml.rels']), 'application/xml') : null;
    const relMap = {};
    if (relsXml) {
      Array.prototype.forEach.call(relsXml.getElementsByTagName('Relationship'), function (r) {
        relMap[r.getAttribute('Id')] = r.getAttribute('Target');
      });
    }
    const sheets = [];
    if (wb) {
      Array.prototype.forEach.call(wb.getElementsByTagName('sheet'), function (sh) {
        const rid = sh.getAttribute('r:id') || sh.getAttributeNS(NS_R, 'id');
        let target = relMap[rid] || '';
        target = target.replace(/^\/?xl\//, '').replace(/^\//, '');
        const data = map['xl/' + target];
        if (!data) return;
        sheets.push({ name: sh.getAttribute('name'), rows: parseSheet(IO.text(data), shared) });
      });
    } else {
      Object.keys(map).filter(function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); })
        .sort().forEach(function (n, i) {
          sheets.push({ name: 'Sheet' + (i + 1), rows: parseSheet(IO.text(map[n]), shared) });
        });
    }
    return sheets;
  };
  function parseSheet(xml, shared) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const rows = [];
    Array.prototype.forEach.call(doc.getElementsByTagName('row'), function (row) {
      const cells = [];
      Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
        const ref = c.getAttribute('r') || '';
        const colIdx = colIndex(ref.replace(/\d+/g, ''));
        const t = c.getAttribute('t');
        let val = '';
        if (t === 'inlineStr') {
          val = Array.prototype.map.call(c.getElementsByTagName('t'), function (x) { return x.textContent; }).join('');
        } else {
          const v = c.getElementsByTagName('v')[0];
          val = v ? v.textContent : '';
          if (t === 's') val = shared[+val] || '';
        }
        cells[colIdx] = val;
      });
      rows.push(cells.map(function (c) { return c == null ? '' : c; }));
    });
    return rows;
  }
  function colIndex(letters) {
    let n = 0;
    for (let i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }
})();
