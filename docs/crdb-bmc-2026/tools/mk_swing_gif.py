from PIL import Image, ImageEnhance, ImageDraw, ImageFont
import math, os
P='/home/user/Trinity/public/inv/crdb/'
sign=Image.open(P+'sign.webp').convert('RGBA')
W,H=600,280
b=ImageEnhance.Brightness(Image.open(P+'forest.webp').convert('RGB').resize((600,525)).crop((0,0,600,H))).enhance(0.85)
d=ImageDraw.Draw(b); d.rectangle((0,H-36,W,H),fill=(11,79,36))
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',10)
t='BRANCH MANAGERS CONFERENCE 2026 · 10–11 DECEMBER · MT MERU HOTEL, ARUSHA'
d.text(((W-d.textlength(t,font=f))/2,H-25),t,font=f,fill=(240,215,138))
sw=400; sh=round(sign.size[1]*sw/sign.size[0]); s=sign.resize((sw,sh),Image.LANCZOS)
pad=Image.new('RGBA',(sw+80,sh*2+40),(0,0,0,0)); pad.paste(s,(40,sh+20),s)
fr=[]; N=22
for i in range(N):
  a=2.6*math.sin(2*math.pi*i/N)
  r=pad.rotate(a,resample=Image.BICUBIC,center=(pad.size[0]/2,sh+20))
  x=b.copy().convert('RGBA'); x.alpha_composite(r,((W-pad.size[0])//2,-(sh+20)+4))
  fr.append(x.convert('RGB').quantize(colors=128,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE))
fr[0].save('swing.gif',save_all=True,append_images=fr[1:],duration=70,loop=0,optimize=True)
print(os.path.getsize('swing.gif')); fr[5].convert('RGB').save('swing-frame.png')
