import json, re, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from docx import Document
from docx.shared import Pt, RGBColor, Inches, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

SP = sys.argv[1]; OUT = SP + '/outlook/'
rows = json.load(open(SP + '/rows.json'))
BASE = 'https://trinityssite.vercel.app/bmc26/'
GREEN, DEEP, GOLD = '14843C', '0B4F24', 'B8862E'
small = {'of','and','for','the','to','in','on','&'}
def tc(s):
    if s != s.upper(): return s
    w = s.lower().split(' ')
    return ' '.join(x if (i and x in small) else (x.upper() if x in ('opex','ict','cx') else '-'.join(p[:1].upper()+p[1:] for p in x.split('-'))) for i, x in enumerate(w))

# 1. Recipient list
wb = Workbook(); ws = wb.active; ws.title = 'Committee'
H = ['FirstName', 'FullName', 'JobTitle', 'Department', 'Email', 'InvitationLink']
def sheet(ws, data):
    ws.append(H)
    for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor=GREEN); c.alignment = Alignment(vertical='center')
    for r in data: ws.append(r)
    for col, w in zip('ABCDEF', [14, 30, 44, 42, 36, 48]): ws.column_dimensions[col].width = w
    ws.freeze_panes = 'A2'
sheet(ws, [[r['n'].split(' ')[0], r['n'], tc(r['t']), r['d'], r['e'], BASE + r['k']] for r in rows])
t = wb.create_sheet('Test'); sheet(t, [['Bernard', 'Bernard', 'Event Lead', 'Trinity Mark Solutions', 'TYPE-YOUR-EMAIL-HERE', BASE + 'wXLsbaau5j']])
t['E2'].fill = PatternFill('solid', fgColor='FFF2B3')
wb.save(OUT + '1-CRDB-BMC-2026-Committee-Recipients.xlsx')

# 2. Email template (Word mail merge → Outlook)
def field(par, name, bold=False, color=None, size=None):
    r = par.add_run('«%s»' % name)
    f = OxmlElement('w:fldSimple'); f.set(qn('w:instr'), ' MERGEFIELD %s ' % name)
    r._r.getparent().replace(r._r, f); f.append(r._r)
    if bold: r.bold = True
    if color: r.font.color.rgb = RGBColor.from_string(color)
    if size: r.font.size = Pt(size)
    return r
def fc(par, kind):
    r = par.add_run(); e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), kind); r._r.append(e); return r
def instr(par, text):
    r = par.add_run(); e = OxmlElement('w:instrText'); e.set(qn('xml:space'), 'preserve'); e.text = text; r._r.append(e); return r
def link_field(par, label):
    # { HYPERLINK "{ MERGEFIELD InvitationLink }" } showing the label: each guest gets their own link.
    fc(par, 'begin'); instr(par, ' HYPERLINK "'); fc(par, 'begin'); instr(par, ' MERGEFIELD InvitationLink '); fc(par, 'separate')
    fc(par, 'end'); instr(par, '" '); fc(par, 'separate')
    r = par.add_run(label); r.bold = True; r.font.color.rgb = RGBColor(255, 255, 255); r.font.size = Pt(13); fc(par, 'end')
def shade(cell, hexc):
    tcPr = cell._tc.get_or_add_tcPr(); s = OxmlElement('w:shd'); s.set(qn('w:val'), 'clear'); s.set(qn('w:color'), 'auto'); s.set(qn('w:fill'), hexc); tcPr.append(s)
def no_borders(table):
    tblPr = table._tbl.tblPr; b = OxmlElement('w:tblBorders')
    for side in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + side); e.set(qn('w:val'), 'nil'); b.append(e)
    tblPr.append(b)

d = Document()
sec = d.sections[0]; sec.left_margin = sec.right_margin = Cm(1.8); sec.top_margin = sec.bottom_margin = Cm(1.5)
st = d.styles['Normal']; st.font.name = 'Calibri'; st.font.size = Pt(11.5); st.font.color.rgb = RGBColor(0x13, 0x26, 0x1A)
d.add_picture(SP + '/gif/swing.gif', width=Inches(6.4)); d.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
p = d.add_paragraph(); p.paragraph_format.space_before = Pt(14)
r = p.add_run('Dear '); field(p, 'FullName', bold=True); p.add_run(',')
p = d.add_paragraph(); r = p.add_run(); field(p, 'JobTitle', color=GREEN, size=10); p.paragraph_format.space_after = Pt(10)
d.add_paragraph('CRDB Bank is delighted to invite you to the Branch Managers Conference 2026, as a member of the organising committee. '
                'Please confirm your attendance using your personal link below. Your entry passes appear immediately on your phone, ready to show at the entrance.')
tb = d.add_table(rows=3, cols=2); no_borders(tb); tb.autofit = False
for col, w in zip(tb.columns, (Inches(1.5), Inches(4.9))): col.width = w
for i, (k, v) in enumerate([('Conference', 'Thursday 10 – Friday 11 December 2026 · Main Hall, Mt Meru Hotel, Arusha'),
                             ('Cocktail Party', 'Friday 11 December 2026 · The Hub, Arusha'),
                             ('Theme', 'CRDB NI MIMI · One Team · One Ambition · One Future')]):
    a, b = tb.rows[i].cells; shade(a, 'F7F3E8'); shade(b, 'F7F3E8')
    ra = a.paragraphs[0].add_run(k); ra.bold = True; ra.font.color.rgb = RGBColor.from_string(GREEN); ra.font.size = Pt(10.5)
    b.paragraphs[0].add_run(v).font.size = Pt(10.5)
    a.width = Inches(1.5); b.width = Inches(4.9)
d.add_paragraph()
bt = d.add_table(rows=1, cols=1); no_borders(bt); c = bt.rows[0].cells[0]; shade(c, GREEN)
bp = c.paragraphs[0]; bp.alignment = WD_ALIGN_PARAGRAPH.CENTER; bp.paragraph_format.space_before = Pt(8); bp.paragraph_format.space_after = Pt(8)
link_field(bp, 'CONFIRM MY ATTENDANCE  ›')
p = d.add_paragraph(); p.paragraph_format.space_before = Pt(8)
r = p.add_run('If the button does not open, copy this link into your browser: '); r.font.size = Pt(9.5); r.font.color.rgb = RGBColor(0x5C, 0x6B, 0x60)
field(p, 'InvitationLink', size=9.5, color=GREEN)
p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_before = Pt(14)
r = p.add_run('YOUR PASS WILL LOOK LIKE THIS'); r.bold = True; r.font.size = Pt(9.5); r.font.color.rgb = RGBColor.from_string(GREEN)
d.add_picture(SP + '/gif/pass-preview.jpg', width=Inches(2.9)); d.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
p = d.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('Your own name, title and QR code appear once you confirm.'); r.font.size = Pt(9); r.font.color.rgb = RGBColor(0x5C, 0x6B, 0x60)
p = d.add_paragraph(); p.paragraph_format.space_before = Pt(6)
r = p.add_run('This link is personal to you; please do not forward it. On the day, show your pass (or the saved image) at the entrance to be scanned in.'); r.font.size = Pt(10)
p = d.add_paragraph(); p.paragraph_format.space_before = Pt(12)
p.add_run('Warm regards,\n'); r = p.add_run('CRDB Bank · Events Team'); r.bold = True; r.font.color.rgb = RGBColor.from_string(DEEP)
p = d.add_paragraph(); p.paragraph_format.space_before = Pt(18)
r = p.add_run('CRDB NI MIMI  ·  Event experience by Trinity Mark Solutions'); r.font.size = Pt(8.5); r.font.color.rgb = RGBColor(0x8A, 0x93, 0x8C)
p = d.add_paragraph(); r = p.add_run('Technology by '); r.font.size = Pt(8); r.font.color.rgb = RGBColor(0x8A, 0x93, 0x8C)
fc(p, 'begin'); instr(p, ' HYPERLINK "https://bermitechs.com" '); fc(p, 'separate'); r = p.add_run('Bermi Techs'); r.font.size = Pt(8); r.font.color.rgb = RGBColor(0x8A, 0x93, 0x8C); fc(p, 'end')
d.save(OUT + '2-CRDB-BMC-2026-Invitation-Email.docx')

# 3. Steps
g = Document(); s = g.styles['Normal']; s.font.name = 'Calibri'; s.font.size = Pt(11)
h = g.add_heading('Sending the CRDB BMC 2026 invitation from Outlook', 1)
g.add_paragraph('Mail merge from Word sends one personal email per person through your Outlook, each with that person\'s name, job title and own invitation link. You need Word and Outlook (classic) installed on the same computer, with Outlook signed in to the mailbox you send from. The new Outlook and Outlook on the web cannot do mail merge.')
g.add_heading('Files', 2)
for t in ['1-CRDB-BMC-2026-Committee-Recipients.xlsx: the 29 committee members (sheet "Committee") and a one-row "Test" sheet.',
          '2-CRDB-BMC-2026-Invitation-Email.docx: the designed email with the merge fields already in place.']:
    g.add_paragraph(t, style='List Bullet')
g.add_heading('First: send a test to yourself', 2)
for t in ['Open 1-…Recipients.xlsx, go to the "Test" sheet, type your own email in the yellow cell, save and close Excel.',
          'Open 2-…Invitation-Email.docx in Word. If Word asks "Opening this document will run the following SQL command", click No.',
          'Mailings → Select Recipients → Use an Existing List → choose 1-…Recipients.xlsx → pick the "Test$" sheet → OK.',
          'Mailings → Preview Results: your name and link appear. Click the green button in the preview to check it opens your invitation.',
          'Mailings → Finish & Merge → Send Email Messages. To: Email. Subject line: Invitation · CRDB Branch Managers Conference 2026 · 10–11 December, Arusha. Mail format: HTML. Send records: All. OK.',
          'Check the email in your inbox on your phone and computer: picture, button and link.']:
    g.add_paragraph(t, style='List Number')
g.add_heading('Then: send to the committee', 2)
for t in ['In the same Word document: Mailings → Select Recipients → Use an Existing List → the same Excel file → pick the "Committee$" sheet.',
          'Mailings → Preview Results and click the arrows to check a few people (name, title, link).',
          'Mailings → Finish & Merge → Send Email Messages → To: Email, the same subject, HTML, All → OK. Outlook sends 29 emails (watch the Outbox empty).',
          'Tell Trinity Mark when it is done, so the emails are marked as sent in TMS Event Control.']:
    g.add_paragraph(t, style='List Number')
g.add_heading('Good to know', 2)
for t in ['Each link opens that person\'s own invitation. When they confirm, their two passes (Conference, Cocktail) appear at once, with their job title.',
          'Do not edit the grey «fields» in the Word document; you can change any other wording.',
          'On a Mac: Word for Mac → Mailings works the same way, with Outlook for Mac as the default mail app.',
          'If Outlook asks to allow another program to send email, choose Allow.']:
    g.add_paragraph(t, style='List Bullet')
g.save(OUT + '3-How-to-send-from-Outlook.docx')
print('done')
