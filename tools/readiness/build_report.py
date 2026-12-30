"""Builds a branded The Business Funders Funding Readiness Report PDF from a JSON file.

Usage: python3 build_report.py report.json out.pdf [logo.png]

The JSON holds only client-facing words. Never put lender names in it (counts and bureaus only),
never use em dashes, and tell clients to text, not call. See example.json for every field.
"""
import json, os, sys
from reportlab.lib.pagesizes import letter
from reportlab.platypus import (PageBreak, BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                Image, KeepTogether, Flowable)
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.units import inch
from reportlab.lib.fonts import addMapping

HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(sys.argv[1])); OUT = sys.argv[2]
LOGO = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, 'tbf_logo.png')
LW, LH = 1616, 699
try:
    from PIL import Image as PI
    LW, LH = PI.open(LOGO).size
except Exception:
    pass

FD = '/usr/share/fonts/truetype/google-fonts/'
if os.path.exists(FD + 'Poppins-Regular.ttf'):
    pdfmetrics.registerFont(TTFont('P', FD + 'Poppins-Regular.ttf'))
    pdfmetrics.registerFont(TTFont('PM', FD + 'Poppins-Medium.ttf'))
    pdfmetrics.registerFont(TTFont('PB', FD + 'Poppins-Bold.ttf'))
    pdfmetrics.registerFont(TTFont('PI', FD + 'Poppins-Italic.ttf'))
    addMapping('P', 0, 0, 'P'); addMapping('P', 1, 0, 'PB'); addMapping('P', 0, 1, 'PI'); addMapping('P', 1, 1, 'PB')
    R_, M_, B_ = 'P', 'PM', 'PB'
else:
    R_, M_, B_ = 'Helvetica', 'Helvetica', 'Helvetica-Bold'

NAVY = colors.Color(6/255, 16/255, 63/255)
COBALT = colors.Color(10/255, 85/255, 245/255)
GREEN = colors.Color(22/255, 163/255, 74/255)
LGREEN = colors.Color(220/255, 245/255, 228/255)
RED = colors.Color(200/255, 40/255, 40/255)
LRED = colors.Color(253/255, 228/255, 228/255)
GRAY = colors.Color(0.45, 0.47, 0.52)
LGRAY = colors.Color(0.93, 0.94, 0.96)
LINE = colors.Color(0.85, 0.87, 0.9)
INK = colors.Color(0.1, 0.12, 0.18)

NAME = D['name']; DATE = D['date']
st = lambda **k: ParagraphStyle('x', **k)
H1 = st(fontName=B_, fontSize=23, leading=27, textColor=NAVY)
SUB = st(fontName=R_, fontSize=9.5, leading=13, textColor=GRAY)
KICK = st(fontName=M_, fontSize=7.5, leading=10, textColor=COBALT, spaceBefore=10)
H2 = st(fontName=B_, fontSize=15, leading=19, textColor=NAVY, spaceBefore=2, spaceAfter=6)
BODY = st(fontName=R_, fontSize=9.3, leading=13.4, textColor=INK)
SMALL = st(fontName=R_, fontSize=7.6, leading=10, textColor=GRAY)
WH = st(fontName=R_, fontSize=9.6, leading=13.8, textColor=colors.white)
WHB = st(fontName=B_, fontSize=11, leading=14, textColor=colors.white)
CELL = st(fontName=R_, fontSize=8.4, leading=11, textColor=INK)
HDR = st(fontName=B_, fontSize=8.2, leading=10.5, textColor=colors.white)
BUL = st(fontName=R_, fontSize=9.2, leading=13.2, textColor=INK, leftIndent=12, bulletIndent=2)


def P(t, s=BODY): return Paragraph(t, s)
def bullets(items, s=BUL): return [Paragraph(i, s, bulletText='\u2022') for i in items]


class Bars(Flowable):
    def __init__(self, scores, w=6.9*inch):
        super().__init__(); self.scores = scores; self.w = w; self.height = 0.45*inch + 0.24*inch*len(scores)
    def wrap(self, aw, ah): return self.w, self.height
    def draw(self):
        c = self.canv; lx = 0.95*inch; bw = self.w - lx - 0.2*inch
        x = lambda v: lx + bw*(max(300, min(850, v))-300)/550
        c.setStrokeColor(GREEN); c.setDash(2, 2); c.line(x(700), 0.12*inch, x(700), self.height-0.02*inch); c.setDash()
        c.setFont(R_, 7); c.setFillColor(GREEN); c.drawString(x(700)+3, self.height-0.12*inch, 'Funding target: 700+')
        y = self.height - 0.38*inch
        for name, v in self.scores:
            c.setFillColor(INK); c.setFont(M_, 8.5); c.drawString(0, y+2, name)
            c.setFillColor(LGRAY); c.rect(lx, y, bw, 10, stroke=0, fill=1)
            if v:
                c.setFillColor(COBALT); c.rect(lx, y, x(v)-lx, 10, stroke=0, fill=1)
                c.setFillColor(INK); c.setFont(B_, 8.5); c.drawString(x(v)+4, y+2, str(v))
            else:
                c.setFillColor(GRAY); c.setFont(R_, 8); c.drawString(lx+4, y+2, 'No score')
            y -= 0.24*inch
        c.setFont(R_, 6.5); c.setFillColor(GRAY)
        for v in (300, 500, 700, 850): c.drawCentredString(x(v), 0.02*inch, str(v))


class Dots(Flowable):
    def __init__(self, met, w=6.9*inch):
        super().__init__(); self.met = met; self.w = w; self.height = 0.42*inch
    def wrap(self, aw, ah): return self.w, self.height
    def draw(self):
        c = self.canv; n = 10; gap = 5; bw = (self.w - gap*(n-1))/n
        for i in range(n):
            c.setFillColor(GREEN if (i+1) in self.met else LGRAY)
            c.roundRect(i*(bw+gap), 0.16*inch, bw, 0.2*inch, 3, stroke=0, fill=1)
            c.setFillColor(GRAY); c.setFont(R_, 7); c.drawCentredString(i*(bw+gap)+bw/2, 0.02*inch, str(i+1))


def page(c, doc):
    c.saveState()
    c.setFillColor(NAVY); c.rect(0, 792-6, 612, 6, stroke=0, fill=1)
    c.setFillColor(COBALT); c.rect(0, 792-9, 612, 3, stroke=0, fill=1)
    if doc.page > 1:
        c.drawImage(LOGO, 0.75*inch, 792-0.95*inch, width=0.95*inch, height=0.95*inch*LH/LW, mask='auto')
        c.setFont(R_, 7.5); c.setFillColor(GRAY); c.drawRightString(612-0.75*inch, 792-0.62*inch, 'Funding Readiness Report  \u00b7  ' + NAME)
    c.setStrokeColor(LINE); c.line(0.75*inch, 0.62*inch, 612-0.75*inch, 0.62*inch)
    c.setFont(R_, 7.5); c.setFillColor(GRAY)
    c.drawString(0.75*inch, 0.45*inch, 'The Business Funders  \u00b7  Text us: (888) 994-4548  \u00b7  thebusinessfunders.com')
    c.drawRightString(612-0.75*inch, 0.45*inch, 'Page %d' % doc.page)
    c.restoreState()


doc = BaseDocTemplate(OUT, pagesize=letter, leftMargin=0.8*inch, rightMargin=0.8*inch, topMargin=1.15*inch, bottomMargin=0.8*inch,
                      title='Funding Readiness Report: ' + NAME, author='The Business Funders')
doc.addPageTemplates([PageTemplate(id='p', frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='f')], onPage=page)])
W = doc.width
s = []


def tbl(data, widths, header=True, zebra=True, extra=None):
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    ts = [('VALIGN', (0, 0), (-1, -1), 'TOP'), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
          ('LEFTPADDING', (0, 0), (-1, -1), 6), ('RIGHTPADDING', (0, 0), (-1, -1), 6), ('LINEBELOW', (0, 0), (-1, -1), 0.4, LINE)]
    if header: ts += [('BACKGROUND', (0, 0), (-1, 0), NAVY)]
    if zebra:
        for r in range(1 if header else 0, len(data)):
            if r % 2 == 0: ts.append(('BACKGROUND', (0, r), (-1, r), colors.Color(0.975, 0.978, 0.985)))
    if extra: ts += extra
    t.setStyle(TableStyle(ts)); return t


def box(title, body_flow, dates=''):
    hdr = Table([[P(title, WHB), P(dates, st(fontName=M_, fontSize=8, leading=11, textColor=colors.white, alignment=2))]], colWidths=[W*0.6, W*0.4])
    hdr.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), NAVY), ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'), ('LEFTPADDING', (0, 0), (-1, -1), 9), ('RIGHTPADDING', (0, 0), (-1, -1), 9), ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)]))
    inner = Table([[body_flow]], colWidths=[W])
    inner.setStyle(TableStyle([('BOX', (0, 0), (-1, -1), 0.6, LINE), ('LEFTPADDING', (0, 0), (-1, -1), 9), ('RIGHTPADDING', (0, 0), (-1, -1), 9), ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 8)]))
    return KeepTogether([hdr, inner, Spacer(1, 8)])


def callout(text, bg=LGRAY, fg=INK):
    t = Table([[P(text, st(fontName=R_, fontSize=8.8, leading=12.6, textColor=fg))]], colWidths=[W])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), bg), ('LEFTPADDING', (0, 0), (-1, -1), 10), ('RIGHTPADDING', (0, 0), (-1, -1), 10), ('TOPPADDING', (0, 0), (-1, -1), 8), ('BOTTOMPADDING', (0, 0), (-1, -1), 8)]))
    return t


# Page 1: summary
s.append(Spacer(1, -0.3*inch)); s.append(Image(LOGO, width=1.45*inch, height=1.45*inch*LH/LW, hAlign='LEFT'))
s.append(Spacer(1, 6))
s.append(P('Your Funding Readiness Report', H1))
s.append(P('Prepared for <b>' + NAME + '</b>  \u00b7  ' + DATE + '  \u00b7  The Client Success Team', SUB))
for line in D.get('basis_lines', []): s.append(P(line, SUB))
s.append(Spacer(1, 10))
k = lambda big, small: [P(big, st(fontName=B_, fontSize=15, leading=19, textColor=NAVY)), Spacer(1, 4), P(small, st(fontName=R_, fontSize=7.8, leading=10.5, textColor=GRAY))]
kp = Table([[k(x['big'], x['small']) for x in D['kpis'][:3]]], colWidths=[W/3]*3)
kp.setStyle(TableStyle([('BOX', (0, 0), (-1, -1), 0.6, LINE), ('INNERGRID', (0, 0), (-1, -1), 0.6, LINE), ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 9), ('TOPPADDING', (0, 0), (-1, -1), 8), ('BOTTOMPADDING', (0, 0), (-1, -1), 9), ('LINEABOVE', (0, 0), (-1, 0), 2.5, COBALT)]))
s.append(kp); s.append(Spacer(1, 10))
sv = Table([[[P('The short version', WHB), Spacer(1, 4), P(D['short_version'], WH)]]], colWidths=[W])
sv.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), NAVY), ('LEFTPADDING', (0, 0), (-1, -1), 12), ('RIGHTPADDING', (0, 0), (-1, -1), 12), ('TOPPADDING', (0, 0), (-1, -1), 10), ('BOTTOMPADDING', (0, 0), (-1, -1), 11)]))
s.append(sv); s.append(Spacer(1, 10))
if D.get('scores'):
    s.append(Bars([(a, b) for a, b in D['scores']]))
    if D.get('score_note'): s.append(P(D['score_note'], SMALL))
if D.get('strengths'):
    s.append(P('WHAT IS WORKING', KICK)); s.append(P('Your strengths', H2)); s += bullets(D['strengths'])

# Page 2: what lenders see
s.append(PageBreak())
s.append(P('WHAT IS HOLDING YOU BACK', KICK)); s.append(P('What lenders will see', H2))
rows = [[P('What lenders see', HDR), P('Why it matters', HDR)]]; ex = []
for i, it in enumerate(D.get('issues', []), 1):
    rows.append([P(it['see'], CELL), P(it['why'], CELL)])
    if it.get('highlight'): ex.append(('BACKGROUND', (0, i), (-1, i), LRED))
s.append(tbl(rows, [W*0.5, W*0.5], extra=ex)); s.append(Spacer(1, 10))
if D.get('callout'): s.append(callout(D['callout']))

# Page 3: the 10 checks and the first round
s.append(PageBreak())
R0 = D['readiness']
s.append(P('THE 10 THINGS LENDERS CHECK', KICK))
s.append(P('Your Funding Readiness Score: %s of 10' % R0['score'], H2))
met = {i for i, x in enumerate(R0['items'], 1) if x.get('met')}
s.append(Dots(met))
s.append(P('<b><font color="#16a34a">Green</font></b> = met today. Gray = not yet. To get the best approvals, you want at least 9.', SMALL))
s.append(Spacer(1, 6))
NY = P('Not yet', st(fontName=B_, fontSize=8, leading=10, textColor=RED)); MET = P('Met', st(fontName=B_, fontSize=8, leading=10, textColor=GREEN))
RR = [[P('#', HDR), P('What lenders want', HDR), P('Where you are', HDR), P('Status', HDR)]]; ex = []
for i, x in enumerate(R0['items'], 1):
    RR.append([P(str(i), CELL), P(x['want'], CELL), P(x['where'], CELL), MET if x.get('met') else NY])
    ex.append(('BACKGROUND', (3, i), (3, i), LGREEN if x.get('met') else LRED))
s.append(tbl(RR, [0.3*inch, W*0.38, W*0.43, W - 0.3*inch - W*0.81], extra=ex))
s.append(Spacer(1, 10))
rd = D.get('round')
if rd:
    s.append(P(rd.get('kicker', 'YOUR FIRST ROUND'), KICK)); s.append(P(rd.get('heading', 'Your first round'), H2))
    fp = [[P(rd.get('title', 'Round 1'), HDR), P('', HDR)]] + [[P('<b>%s</b>' % a, CELL), P(b, CELL)] for a, b in rd['rows']]
    s.append(tbl(fp, [W*0.25, W*0.75], zebra=False)); s.append(Spacer(1, 8))
    if D.get('round_callout'): s.append(callout(D['round_callout'], bg=LGREEN))

# Page 4: the plan
s.append(PageBreak())
s.append(P('THE PLAN', KICK)); s.append(P('Your step-by-step plan', H2))
for b in D.get('plan', []): s.append(box(b['title'], bullets(b['bullets']), b.get('dates', '')))
if D.get('still_need'):
    s.append(Spacer(1, 4)); s.append(P('WHAT WE STILL NEED FROM YOU', KICK)); s += bullets(D['still_need'])
s.append(Spacer(1, 6))
s.append(P('Questions? Text us at (888) 994-4548.', BODY)); s.append(Spacer(1, 4))
s.append(P('<b>The Client Success Team</b><br/>The Business Funders', BODY)); s.append(Spacer(1, 6))
s.append(P(D.get('disclaimer', 'We are not a law firm or financial advisor. We cannot promise that any item will be removed from your report. Approvals depend on each lender, your credit and your income, and no approval is guaranteed.'), SMALL))
doc.build(s)
print('built', OUT)
