/**
 * certificates.js — Profile-based Course Completion & Personalized Certificate Engine
 * Generates, previews, prints, and exports real PDF 1.4 certificates locally with zero external libraries.
 */
'use strict';

(function (global) {
  function readCertificates() {
    const list = read('certificates', []);
    return Array.isArray(list) ? list.filter(c => c && typeof c === 'object' && typeof c.courseKey === 'string') : [];
  }

  function writeCertificates(list) {
    write('certificates', Array.isArray(list) ? list : []);
  }

  function getCertificateRecipientName() {
    const customName = String(read('learnerFullName', '') || '').trim();
    if (customName) return customName;
    const profileName = String(global.EAMProfiles?.getActiveProfile()?.name || '').trim();
    return profileName;
  }

  function slugCode(text) {
    return String(text || 'EAM')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 6) || 'CERT';
  }

  function generateCertificateNumber(courseKey, existingCerts) {
    const year = new Date().getFullYear();
    const code = slugCode(courseKey.replace(/^(module:|curriculum:)/, ''));
    const existingIds = new Set((existingCerts || []).map(c => c.id));
    for (let attempt = 0; attempt < 20; attempt++) {
      let randHex = '';
      if (global.crypto?.getRandomValues) {
        const bytes = new Uint8Array(3);
        global.crypto.getRandomValues(bytes);
        randHex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      } else {
        randHex = Math.floor(Math.random() * 0xFFFFFF).toString(16).padStart(6, '0').toUpperCase();
      }
      const candidate = `EAM-${year}-${code}-${randHex}`;
      if (!existingIds.has(candidate)) return candidate;
    }
    return `EAM-${year}-${code}-${Date.now().toString(36).toUpperCase()}`;
  }

  function getCertificateTracks() {
    const tracks = [];
    for (const [mod, ls] of Object.entries(groups || {})) {
      const mQuizzes = (quizzes || []).filter(q => q.module === mod);
      tracks.push({
        key: 'module:' + mod,
        title: mod,
        category: 'Curriculum Module',
        href: 'module/' + U(mod),
        evaluate() {
          const lessonsDone = ls.filter(l => done.includes(l.id)).length;
          const lessonsTotal = ls.length;
          const quizzesPassed = mQuizzes.filter(q => quizState[q.id] === true).length;
          const quizzesTotal = mQuizzes.length;
          const eligible = lessonsTotal > 0 && lessonsDone === lessonsTotal && quizzesPassed === quizzesTotal;
          const pct = Math.round(((lessonsDone + quizzesPassed) / Math.max(1, lessonsTotal + quizzesTotal)) * 100);
          return {
            eligible,
            pct,
            lessonsDone,
            lessonsTotal,
            quizzesPassed,
            quizzesTotal,
            criteriaText: 'Complete all ' + lessonsTotal + ' lessons & pass all ' + quizzesTotal + ' quizzes',
            remaining: (lessonsTotal-lessonsDone)+' lessons and '+(quizzesTotal-quizzesPassed)+' quizzes left',
            statusText: lessonsDone + '/' + lessonsTotal + ' lessons · ' + quizzesPassed + '/' + quizzesTotal + ' quizzes passed'
          };
        }
      });
    }

    const tut = global.SQL_TUTORIAL;
    if (tut?.chapters?.length) {
      for (const [key,title,items,criteriaText] of [
        ['sql-guided','SQL Guided Skills',tutorialGuides.filter(g=>!g.reference),'Pass every assessed lesson. Specialist references are optional.'],
        ['sql-projects','EAM SQL Projects',tutorialProjects,'Earn 3/3 on every project, including the changed dataset.']
      ]) {
        tracks.push({key,title,category:'SQL Mastery Track',href:'sql-tutorial',evaluate() {
          const total = items.length;
          const completed = items.filter(g=>guideState(g.id).passed===true).length;
          return {eligible:total>0 && completed===total, pct:Math.floor(100*completed/Math.max(total,1)),
            lessonsDone:completed, lessonsTotal:total, quizzesPassed:completed, quizzesTotal:total,
            criteriaText, remaining:(total-completed)+' checks left',statusText:completed+'/'+total+' checks passed'};
        }});
      }
      tracks.push({
        key: 'sql-tutorial',
        title: 'SQL Tutorial',
        category: 'SQL Mastery Track',
        href: 'sql-tutorial',
        evaluate() {
          const tutDone = new Set(read('sqlTutorialDone', []));
          const total = tut.chapters.length;
          const completed = tut.chapters.filter(c => tutDone.has(c.id)).length;
          const eligible = total > 0 && completed === total;
          return {
            eligible,
            pct: Math.round((completed / Math.max(1, total)) * 100),
            lessonsDone: completed,
            lessonsTotal: total,
            quizzesPassed: completed,
            quizzesTotal: total,
            criteriaText: 'Complete all ' + total + ' interactive SQL chapters',
            remaining: (total-completed)+' chapters left',
            statusText: completed + '/' + total + ' chapters completed'
          };
        }
      });
    }

    if (Array.isArray(lessons) && lessons.length) {
      tracks.push({
        key: 'curriculum:master',
        title: 'EAM Academy Complete Curriculum',
        category: 'Master Program',
        href: 'learn',
        evaluate() {
          const total = lessons.length;
          const lessonsDone = lessons.filter(l => done.includes(l.id)).length;
          const qTotal = (quizzes || []).length;
          const qReq = Math.ceil(qTotal * 0.8);
          const qPassed = (quizzes || []).filter(q => quizState[q.id] === true).length;
          const eligible = total > 0 && lessonsDone === total && qPassed >= qReq;
          const pct = Math.round(((lessonsDone + Math.min(qPassed, qReq)) / Math.max(1, total + qReq)) * 100);
          return {
            eligible,
            pct,
            lessonsDone,
            lessonsTotal: total,
            quizzesPassed: qPassed,
            quizzesTotal: qTotal,
            criteriaText: 'Complete all ' + total + ' lessons & pass at least ' + qReq + '/' + qTotal + ' quizzes (80%)',
            remaining: (total-lessonsDone)+' lessons and '+Math.max(0,qReq-qPassed)+' quizzes left',
            statusText: lessonsDone + '/' + total + ' lessons · ' + qPassed + '/' + qTotal + ' quizzes passed'
          };
        }
      });
    }
    return tracks;
  }

  function findCertificate(courseKey) {
    return readCertificates().find(c => c.courseKey === courseKey) || null;
  }

  function findCertificateById(certId) {
    return readCertificates().find(c => c.id === certId) || null;
  }

  function formatCompletionDate(iso) {
    try {
      return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));
    } catch {
      return String(iso || '').slice(0, 10);
    }
  }

  function issueCertificateForTrack(track, overrideName = '') {
    const existing = findCertificate(track.key);
    if (existing) return { certificate: existing, created: false, duplicate: true };
    const evalResult = track.evaluate();
    if (!evalResult.eligible) return { certificate: null, created: false, ineligible: true };
    const recipient = String(overrideName || getCertificateRecipientName() || '').trim();
    if (!recipient) return { certificate: null, created: false, needsName: true, track };

    const certs = readCertificates();
    const nowIso = new Date().toISOString();
    const cert = {
      id: generateCertificateNumber(track.key, certs),
      courseKey: track.key,
      courseTitle: track.title,
      category: track.category,
      recipientName: recipient,
      issuedAt: nowIso,
      completionDate: formatCompletionDate(nowIso),
      criteriaMet: evalResult.statusText,
      profileId: global.EAMProfiles?.getActiveProfileId() || 'local'
    };
    writeCertificates([...certs, cert]);
    return { certificate: cert, created: true };
  }

  function openMissingNameModal(pendingTracks, origin) {
    if (document.querySelector('dialog[open]')) return;
    const names = pendingTracks.map(t => t.title).join(', ');
    const body = `<p>Congratulations! You met all completion requirements for <strong>${E(names)}</strong>.</p>`
      + `<p class="muted">Your profile does not currently have a display name saved. Enter your full name as it should appear on your Certificate of Completion:</p>`
      + `<form id="certNameForm" class="mt-sm"><label for="certRecipientInput"><strong>Full Name</strong></label>`
      + `<div class="row mt-sm"><input id="certRecipientInput" type="text" required minlength="2" maxlength="100" placeholder="Enter your full name" style="flex:1;min-width:200px;"><button type="submit" class="primary">Issue Certificate</button></div>`
      + `<p id="certNameErr" class="warning mt-sm" aria-live="polite"></p></form>`;
    const dlg = learningDialog('Complete Your Profile Name', body, origin || document.activeElement, 'cert-name-dialog');
    const input = dlg.querySelector('#certRecipientInput');
    input?.focus();
    dlg.querySelector('#certNameForm').onsubmit = ev => {
      ev.preventDefault();
      const fullName = input.value.trim();
      if (fullName.length < 2) {
        dlg.querySelector('#certNameErr').textContent = 'Please enter your full name (at least 2 characters).';
        return;
      }
      write('learnerFullName', fullName);
      dlg.close();
      checkAndIssueCertificates({ notify: true });
      if (location.hash.startsWith('#progress') || location.hash.startsWith('#module')) route();
    };
  }

  function certificateSheetHtml(cert, forPrint = false) {
    return `<div class="certificate-sheet${forPrint ? ' is-print' : ''}" role="region" aria-label="Certificate of Completion for ${E(cert.courseTitle)}">`
      + `<div class="cert-frame">`
      + `<div class="cert-kicker">EAM ACADEMY · ENTERPRISE ASSET MANAGEMENT</div>`
      + `<h3 class="cert-heading">Certificate of Completion</h3>`
      + `<p class="cert-lead">This certifies that</p>`
      + `<div class="cert-recipient">${E(cert.recipientName)}</div>`
      + `<p class="cert-lead">has successfully completed all required coursework and assessments for</p>`
      + `<div class="cert-course">${E(cert.courseTitle)}</div>`
      + `<p class="cert-criteria">${E(cert.category)} · ${E(cert.criteriaMet)}</p>`
      + `<div class="cert-meta-row">`
      + `<div class="cert-meta-item"><small>Completion Date</small><strong>${E(cert.completionDate)}</strong></div>`
      + `<div class="cert-seal" aria-hidden="true"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="5.5"/><path d="M8.5 13.5 7 21l5-2.5L17 21l-1.5-7.5"/><path d="m9.8 8.5 1.5 1.5 3-3"/></svg></div>`
      + `<div class="cert-meta-item"><small>Certificate No.</small><strong class="tabular">${E(cert.id)}</strong></div>`
      + `</div></div></div>`;
  }

  function openCertificatePreview(certId, origin) {
    const cert = findCertificateById(certId);
    if (!cert) return;
    if (document.querySelector('dialog[open]')) document.querySelectorAll('dialog[open]').forEach(d => d.close());
    const body = `<p class="muted mb-sm">Issued to <strong>${E(cert.recipientName)}</strong> · ${E(cert.completionDate)}</p>`
      + certificateSheetHtml(cert, false)
      + `<div class="row between mt-md"><div class="row"><button type="button" class="primary" data-cert-pdf="${E(cert.id)}">Download PDF</button><button type="button" data-cert-print="${E(cert.id)}">Print Certificate</button></div>${A('progress', 'View all Certificates', 'button')}</div>`;
    learningDialog('Certificate Preview', body, origin || document.activeElement, 'cert-dialog');
  }

  function openCongratulationsModal(newlyIssued, origin) {
    if (!newlyIssued.length || document.querySelector('dialog[open]')) return;
    const primary = newlyIssued[0];
    const extraCount = newlyIssued.length - 1;
    const body = `<div class="note ok mb-sm">${ICON_CHECK}<span><strong>Congratulations, ${E(primary.recipientName)}!</strong> You earned your Certificate of Completion for <strong>${E(primary.courseTitle)}</strong>${extraCount ? ` (and ${extraCount} additional certificate${extraCount > 1 ? 's' : ''})` : ''}. Saved to your profile under Certificates.</span></div>`
      + certificateSheetHtml(primary, false)
      + `<div class="row between mt-md"><div class="row"><button type="button" class="primary" data-cert-pdf="${E(primary.id)}">Download PDF</button><button type="button" data-cert-print="${E(primary.id)}">Print Certificate</button></div>${A('progress', 'Open Certificates &amp; Achievements', 'button')}</div>`;
    learningDialog('Course Completed!', body, origin || document.activeElement, 'cert-dialog');
  }

  function checkAndIssueCertificates(opts = {}) {
    const { notify = false, origin = null } = opts;
    const tracks = getCertificateTracks();
    const existingKeys = new Set(readCertificates().map(c => c.courseKey));
    const eligibleUnissued = tracks.filter(t => !existingKeys.has(t.key) && t.evaluate().eligible);
    if (!eligibleUnissued.length) return [];

    const recipient = getCertificateRecipientName();
    if (!recipient) {
      if (notify) openMissingNameModal(eligibleUnissued, origin);
      return [];
    }

    const issued = [];
    for (const track of eligibleUnissued) {
      const res = issueCertificateForTrack(track, recipient);
      if (res.created && res.certificate) issued.push(res.certificate);
    }
    if (notify && issued.length) openCongratulationsModal(issued, origin);
    return issued;
  }

  function printCertificate(certId) {
    const cert = findCertificateById(certId);
    if (!cert) return;
    let host = $('certPrintHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'certPrintHost';
      host.setAttribute('aria-hidden', 'true');
      document.body.append(host);
    }
    host.innerHTML = certificateSheetHtml(cert, true);
    document.body.classList.add('printing-certificate');
    const cleanup = () => {
      document.body.classList.remove('printing-certificate');
      host.innerHTML = '';
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1500);
  }

  function pdfSafeText(str) {
    return String(str ?? '')
      .replace(/[—–]/g, '-')
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .normalize('NFKD')
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function buildCertificatePdfBytes(cert) {
    // A4 Landscape: 842 x 595 points
    const W = 842;
    const centerText = (text, font, size, y, r, g, b) => {
      const safe = pdfSafeText(text);
      const estWidth = safe.length * size * 0.50;
      const x = Math.max(54, Math.round((W - estWidth) / 2));
      return `BT /${font} ${size} Tf ${r} ${g} ${b} rg ${x} ${y} Td (${safe}) Tj ET\n`;
    };
    const leftText = (text, font, size, x, y, r, g, b) =>
      `BT /${font} ${size} Tf ${r} ${g} ${b} rg ${x} ${y} Td (${pdfSafeText(text)}) Tj ET\n`;

    const wrapCourse = (title) => {
      if (title.length <= 52) return [title];
      const words = title.split(' ');
      const mid = Math.ceil(words.length / 2);
      return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    };
    const courseLines = wrapCourse(cert.courseTitle);

    let stream = '';
    // Cream/white background card & double decorative border
    stream += '0.996 0.996 0.992 rg 0 0 842 595 re f\n';
    stream += '0.043 0.416 0.392 RG 2.5 w 28 28 786 539 re S\n';
    stream += '0.722 0.780 0.769 RG 0.8 w 38 38 766 519 re S\n';
    // Top subtle accent bar
    stream += '0.043 0.416 0.392 rg 38 543 766 14 re f\n';

    stream += centerText('EAM ACADEMY  -  ENTERPRISE ASSET MANAGEMENT', 'F2', 11, 502, 0.043, 0.416, 0.392);
    stream += centerText('Certificate of Completion', 'F2', 32, 448, 0.078, 0.180, 0.259);
    stream += centerText('This certifies that', 'F1', 14, 398, 0.32, 0.38, 0.43);
    stream += centerText(cert.recipientName, 'F2', 28, 344, 0.043, 0.416, 0.392);
    // Name underline
    stream += '0.722 0.780 0.769 RG 1 w 221 330 m 621 330 l S\n';
    stream += centerText('has successfully completed all required coursework and assessments for', 'F1', 14, 294, 0.32, 0.38, 0.43);

    if (courseLines.length === 1) {
      stream += centerText(courseLines[0], 'F2', 22, 248, 0.078, 0.180, 0.259);
    } else {
      stream += centerText(courseLines[0], 'F2', 20, 256, 0.078, 0.180, 0.259);
      stream += centerText(courseLines[1], 'F2', 20, 232, 0.078, 0.180, 0.259);
    }
    stream += centerText(cert.category + '  |  ' + cert.criteriaMet, 'F1', 11, 198, 0.35, 0.42, 0.46);

    // Signature / verification footer line
    stream += '0.722 0.780 0.769 RG 0.8 w 88 134 m 338 134 l S\n';
    stream += '0.722 0.780 0.769 RG 0.8 w 504 134 m 754 134 l S\n';
    stream += leftText(cert.completionDate, 'F2', 12, 88, 144, 0.078, 0.180, 0.259);
    stream += leftText('COMPLETION DATE', 'F1', 9, 88, 118, 0.38, 0.45, 0.49);
    stream += leftText(cert.id, 'F2', 12, 504, 144, 0.078, 0.180, 0.259);
    stream += leftText('CERTIFICATE NUMBER', 'F1', 9, 504, 118, 0.38, 0.45, 0.49);
    stream += centerText('Verified local completion record generated by EAM Academy', 'F1', 9, 64, 0.45, 0.50, 0.54);

    const enc = new TextEncoder();
    const streamLen = enc.encode(stream).length;
    const objects = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
      `6 0 obj\n<< /Length ${streamLen} >>\nstream\n${stream}endstream\nendobj\n`
    ];

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (const obj of objects) {
      offsets.push(enc.encode(pdf).length);
      pdf += obj;
    }
    const xrefPos = enc.encode(pdf).length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
    return enc.encode(pdf);
  }

  function downloadCertificatePdf(certId) {
    const cert = findCertificateById(certId);
    if (!cert) return;
    const bytes = buildCertificatePdfBytes(cert);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = cert.courseTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    a.href = url;
    a.download = `EAM-Academy-Certificate-${safeName || 'course'}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function renderCertificatesSection() {
    const tracks = getCertificateTracks();
    const earned = readCertificates();
    const earnedMap = new Map(earned.map(c => [c.courseKey, c]));
    const recipient = getCertificateRecipientName();

    const earnedCards = earned.length
      ? '<div class="cert-earned-grid">' + earned.map(cert =>
        `<article class="panel cert-card"><div class="row between mb-sm"><span class="pill ok">${ICON_CHECK}<span>Earned</span></span><small class="tabular muted">${E(cert.id)}</small></div>`
        + `<h3>${E(cert.courseTitle)}</h3><p class="muted mb-sm">Awarded to <strong>${E(cert.recipientName)}</strong> · ${E(cert.completionDate)}</p>`
        + `<small class="muted">${E(cert.criteriaMet)}</small>`
        + `<div class="row mt-sm"><button type="button" class="primary" data-cert-preview="${E(cert.id)}">Preview</button><button type="button" data-cert-pdf="${E(cert.id)}">Download PDF</button><button type="button" data-cert-print="${E(cert.id)}">Print</button></div></article>`
      ).join('') + '</div>'
      : '<p class="muted">Complete a curriculum module (100% of lessons and quizzes) or the 32-chapter SQL Tutorial to earn your first Certificate of Completion.</p>';

    const pendingTracks = tracks.filter(t => !earnedMap.has(t.key));
    const pendingHtml = pendingTracks.length
      ? `<details class="mt-md"><summary>Track eligibility &amp; certificate progress (${pendingTracks.length} remaining)</summary><div class="cert-progress-list mt-sm">${pendingTracks.map(t => {
        const st = t.evaluate();
        return `<div class="list-item"><div class="row between">${A(t.href, t.title)}<small class="tabular">${st.pct}% · ${E(st.statusText)}</small></div>${progress(st.pct, 100)}<div class="row between mt-sm"><small class="muted">Criteria: ${E(st.criteriaText)} · ${E(st.eligible ? "Ready to claim" : st.remaining)}</small>${st.eligible ? `<button type="button" class="primary" data-cert-claim="${E(t.key)}">${recipient ? 'Issue Certificate' : 'Enter Name &amp; Claim'}</button>` : ''}</div></div>`;
      }).join('')}</div></details>`
      : '';

    return `<section class="section" id="certificatesSection"><h2>Certificates &amp; Achievements (${earned.length})</h2>${earnedCards}${pendingHtml}</section>`;
  }

  document.addEventListener('click', e => {
    const previewBtn = e.target.closest('[data-cert-preview]');
    if (previewBtn) { openCertificatePreview(previewBtn.dataset.certPreview, previewBtn); return; }
    const pdfBtn = e.target.closest('[data-cert-pdf]');
    if (pdfBtn) { downloadCertificatePdf(pdfBtn.dataset.certPdf); return; }
    const printBtn = e.target.closest('[data-cert-print]');
    if (printBtn) { printCertificate(printBtn.dataset.certPrint); return; }
    const claimBtn = e.target.closest('[data-cert-claim]');
    if (claimBtn) {
      const track = getCertificateTracks().find(t => t.key === claimBtn.dataset.certClaim);
      if (!track) return;
      const recipient = getCertificateRecipientName();
      if (!recipient) { openMissingNameModal([track], claimBtn); return; }
      const res = issueCertificateForTrack(track, recipient);
      if (res.certificate) {
        if (res.created) openCongratulationsModal([res.certificate], claimBtn);
        else openCertificatePreview(res.certificate.id, claimBtn);
        if (location.hash.startsWith('#progress') || location.hash.startsWith('#module')) route();
      }
    }
  });

  global.EAMCertificates = {
    readCertificates,
    writeCertificates,
    getCertificateRecipientName,
    getCertificateTracks,
    findCertificate,
    findCertificateById,
    issueCertificateForTrack,
    checkAndIssueCertificates,
    openCertificatePreview,
    printCertificate,
    downloadCertificatePdf,
    buildCertificatePdfBytes,
    renderCertificatesSection,
    openMissingNameModal
  };
})(window);
