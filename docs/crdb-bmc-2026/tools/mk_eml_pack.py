# Builds the per-group Outlook .eml pack. Usage: python3 mk_eml_pack.py <workdir> <your-test-email> [extra-emails...]
# <workdir> needs: zip2/tok.json {email:[token,name]}, all/guests.json (Excel export with "group","job"), eml_body.html, zip2/sw_opt.gif, zip2/pass-s.jpg
import json, re, html, zipfile, os, shutil, sys
from email.message import EmailMessage
SP = sys.argv[1]; Z = SP + '/zip2/'; OUT = Z + 'pack/'
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
tok = json.load(open(Z + 'tok.json'))
g = json.load(open(SP + '/all/guests.json'))
def norm(e):
    e = e.lower().replace('@crdbbank@', '@crdbbank.')
    return re.sub(r'crdbb+abk|crdbbbank', 'crdbbank', e)
BASE = 'https://trinityssite.vercel.app/bmc26/'
gif = open(Z + 'sw_opt.gif', 'rb').read(); jpg = open(Z + 'pass-s.jpg', 'rb').read()
TPL = open(SP + '/eml_body.html').read().replace(', as a member of the organising committee.', '{{ROLE}}.')
SMALL = {'and', 'of', '&', 'the'}
def tc(s):
    s = (s or '').strip()
    if not s: return ''
    out = []
    for i, w in enumerate(re.split(r'\s+', s.lower())):
        u = w.upper()
        if u in ('HR','ICT','IT','CEO','MD','GM','ZM','ZBM','ZQA','HRBP','HOD','SME','DRC','KCBL','QA','BI','AML','PR','CRDB','II','III','HQ','ATM','SACCO','SACCOS','ZBMS','HODS','ZMS','HRBPS','ZQAS','ESG','MIS','FX','RM'): out.append(u if not u.endswith('S') or u in ('SACCOS',) else u[:-1]+'s')
        elif w in SMALL and i: out.append(w)
        else: out.append(w.capitalize())
    r = re.sub(r',\s*(\w)', lambda m: ', ' + m.group(1).upper(), ' '.join(out).replace(';', ',')).replace(' Ai ', ' AI ')
    return re.sub(r'/(\w)', lambda m: '/' + m.group(1).upper(), r)
def subj(n): return f'{n}, you are invited: CRDB Branch Managers Conference 2026 · 10–11 December, Mt Meru Hotel'
def build(name, title, email, token, path, s, role=''):
    link = BASE + token
    m = EmailMessage(); m['To'] = f'{name} <{email}>'; m['Subject'] = s; m['X-Unsent'] = '1'
    m.set_content(f'Dear {name},\n\nCRDB Bank is delighted to invite you to the Branch Managers Conference 2026, 10-11 December 2026, Mt Meru Hotel, Arusha.\nConfirm your attendance: {link}\n\nWarm regards,\nCRDB Bank · Events Team')
    h = TPL.replace('{{NAME}}', html.escape(name)).replace('{{TITLE}}', html.escape(title)).replace('<p style="margin:0 0 14px;font-size:13px;color:#1a7a3c"></p>', '<p style="margin:0 0 14px"></p>').replace('{{ROLE}}', role).replace('{{LINK}}', link).replace('{{LINKTXT}}', link.replace('https://', ''))
    m.add_alternative(h, subtype='html'); p = m.get_payload()[1]
    p.add_related(gif, 'image', 'gif', cid='<sign@bmc26>', filename='crdb-ni-mimi.gif')
    p.add_related(jpg, 'image', 'jpeg', cid='<pass@bmc26>', filename='your-pass.jpg')
    open(path, 'wb').write(bytes(m))
ORDER = ['COMMITTEE','DIRECTORS','HODs and ZMs','SENIOR MANAGERS','ZBMs; ZQAs; HRBPs','BRANCH MANAGERS','SUBSIDIARIES','ADDITIONAL NAMES']
os.makedirs(OUT + '00-TEST-FIRST')
build('Bernard', 'Event Lead', sys.argv[2], tok[sys.argv[2]][0], OUT + '00-TEST-FIRST/00-TEST-send-to-yourself-first.eml', '[TEST] ' + subj('Bernard'))
for k, em in enumerate(sys.argv[3:], 1):  # extra people for 00-TEST-FIRST, e.g. the GM
    build(tok[em][1], 'Trinity Mark Solutions', em, tok[em][0], OUT + f'00-TEST-FIRST/{k:02d}-{tok[em][1]}.eml', subj(tok[em][1]))
rows = []; seen = set()
for gi, grp in enumerate(ORDER, 1):
    folder = ['01-Committee','02-Directors','03-HODs-and-Zonal-Managers','04-Senior-Managers','05-ZBMs-ZQAs-HRBPs','06-Branch-Managers','07-Subsidiaries','08-Additional-Names'][gi-1]
    mem = sorted([x for x in g if x['group'] == grp and x.get('email')], key=lambda x: x['full_name'])
    os.makedirs(OUT + folder)
    for i, x in enumerate(mem, 1):
        e = norm(x['email'])
        if e in seen: continue
        seen.add(e); t, dbname = tok[e]
        name = re.sub(r"'([A-Z])", lambda m: "'" + m.group(1).lower(), dbname); title = tc(x.get('job'))
        fn = f"{i:03d}-{re.sub(r'[^A-Za-z]+', '-', name).strip('-')}.eml"
        build(name, title, e, t, OUT + folder + '/' + fn, subj(name), ', as a member of the organising committee' if grp == 'COMMITTEE' else '')
        rows.append([grp, name, title, x.get('branch') or '', e, BASE + t, folder + '/' + fn])
    print(folder, len(mem))
json.dump(rows, open(Z + 'rows_all.json', 'w'))
print('total', len(rows))
