"""Source art for Sunset Limited. Run with Pillow from the art output directory."""
from PIL import Image,ImageDraw
from random import Random
from math import sin,cos,pi
r=Random(310)
rand=r.randint
ink='221c36'; dark='15182c'; brass='f89c51'; sun='fff7b4'; cream='ffe5ac'
def start(w,h):
 global im,d
 im=Image.new('RGBA',(w,h));d=ImageDraw.Draw(im)
def box(x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),'#'+c)
def oval(x,y,a,b,c):d.ellipse((x-a,y-b,x+a,y+b),'#'+c)
def poly(pts,c):d.polygon(pts,'#'+c)
def line(pts,c,w=1):d.line(pts,'#'+c,w)
def rim(x,y,w,h,k,c):d.rounded_rectangle((x,y,x+w-1,y+h-1),k,'#'+c)
def bands(y,colors):
 for c,h in colors:
  box(0,y,480,h,c);y+=h
def sky(s):
 bands(0,[('52518b',8),('785991',8),('a36094',8),('cd6c8e',8),('ea7c83',10),('fa9578',13),('ffb875',14),('ffd186',30)])
 for i in range(26):
  x=rand(-32,475);y=rand(7,67)
  if 110<x<335:continue
  for k in range(8):
   a=rand(3,15)
   oval(x+rand(0,44),y,a,max(1,a//2),'ffb582' if y>34 else 'ef9498')
  box(x-12,y+1,73,3,'f99583' if y>34 else 'db7e91')
  box(x-18,y+5,rand(14,54),1,'ffce91')
 for i in range(55):
  x=rand(0,479);y=rand(0,67)
  box(x,y,rand(1,12),1,'ffcf9c' if y>30 else 'f5999b')
 oval(s,54,23,23,'ffb676');oval(s,54,20,20,'ffda86');oval(s,54,17,17,sun)
 for y in [58,63,67]:box(s-18,y,36,1,'ffd986')
 for band,c in enumerate(['d77579','995678','654777','40395f']):
  for x in range(480):
   y=int(72+band*6+6*sin(x*.044+band*4)+2*sin(x*.139)+rand(-1,1)-abs(x-s)*.048)
   box(x,y,1,120-y,c)
   if band==3 and rand(0,4)==0:
    h=rand(3,13);box(x,y-h,rand(3,8),h,c);box(x+1,y-h+1,1,1,cream)
 box(0,80,480,52,'b35e82')
 for i in range(460):
  x=rand(0,479);y=rand(80,115)
  box(x,y,rand(2,12),1,r.choice(['ffdc8b','ffb069','fff7bd']) if abs(x-s)<rand(3,36) else r.choice(['904f83','d97882','f99783']))
 for i in range(7):
  x=rand(301,384);y=rand(16,46);line([(x-3,y-1),(x,y+1),(x+2,y-1)],'583c61')
def cat(x,y,n):
 # y is the table edge
 fur,shade,ear=[('fff0c7','ecaa71','f58971'),('523c57','382b47','d57569'),('ffae51','d36b42','fa8570')][n]
 coat=['b13247','20757b','4767a3'][n]
 rim(x-16,y-15,33,24,8,ink);rim(x-14,y-14,29,22,7,coat)
 poly([(x-8,y-13),(x,y+1),(x+7,y-13)],cream)
 for a in [-1,1]:
  xx=x+a*12
  poly([(xx+a*5,y-23),(xx+a*3,y-39),(xx-a*9,y-29)],ink)
  poly([(xx+a*3,y-23),(xx+a*2,y-36),(xx-a*7,y-28)],fur)
  poly([(xx+a*2,y-25),(xx+a,y-33),(xx-a*4,y-27)],ear)
 rim(x-18,y-30,37,23,9,ink);rim(x-16,y-29,33,20,8,shade);rim(x-16,y-29,32,18,7,fur)
 for a in [-1,1]:
  if n==2:
   for j in range(2):box(x+a*13-2,y-23+j*4,5,2,shade)
  if n!=1:
   box(x+7*a-1,y-22,3,5,ink);box(x+7*a-1,y-22,1,1,'ffffff')
  else:
   oval(x+7*a,y-20,5,5,ink);oval(x+7*a,y-20,4,4,'fcb957');box(x+7*a-1,y-23,2,6,ink);box(x+7*a-2,y-23,2,2,cream)
  box(x+11*a-2,y-16,4,2,'ed7e6a')
  for b in [0,3]:line([(x+a*14,y-16+b),(x+a*20,y-17+b*2)],ink)
 oval(x,y-14,5,3,'ffe3ac');box(x-1,y-16,3,2,'b44149');box(x,y-14,1,1,ink)
 for a in [-1,1]:box(x+2*a-1,y-13,3,1,ink)
 if n==0:
  rim(x-13,y-41,27,10,4,ink);box(x-11,y-40,22,6,'254259');box(x-14,y-34,29,2,brass);box(x-12,y-32,25,2,ink);oval(x,y-37,2,2,brass)
  for a in [-1,1]:oval(x+3*a,y-6,3,2,ink)
 if n==1:
  box(x-9,y-26,4,1,brass);box(x+5,y-26,4,1,brass)
 if n==2:
  box(x-16,y-29,33,4,'fff4d9');box(x-16,y-28,33,2,'d84143');box(x+16,y-29,7,3,'ed5143')
 for a in [-1,1]:
  oval(x+12*a,y,5,4,ink);oval(x+12*a,y-1,4,3,fur);box(x+12*a,y,1,2,shade)
def lamp(x,y):
 box(x-1,0,3,y,ink);box(x,0,1,y,'95505a')
 rim(x-4,y-2,9,6,2,ink);box(x-3,y,7,2,brass)
 poly([(x-5,y+2),(x+5,y+2),(x+13,y+10),(x-13,y+10)],ink)
 poly([(x-4,y+3),(x+4,y+3),(x+10,y+8),(x-10,y+8)],'367375')
 box(x-3,y+3,2,5,'77aba0');box(x-13,y+9,27,2,brass);box(x-11,y+11,23,2,sun);box(x-4,y+13,9,1,cream)
start(480,300);sky(352)
# Carriage interior
bands(98,[(ink,202)])
for x in range(0,480,9):
 box(x,105,8,76,r.choice(['61344a','703747','733c48']));box(x,106,1,69,'a14d48')
for x in [-7,157,322,487]:
 for j,(k,c) in enumerate([(0,ink),(2,'a04f43'),(4,'683344'),(7,'321f38')]):box(x-12+k,0,25-2*k,108,c)
 box(x-9,0,1,105,'d58251');box(x+9,0,1,105,'d58251')
 for y in [24,81]:box(x-10,y,21,3,brass)
for y,c in [(0,ink),(3,'833d43'),(5,brass),(7,ink),(98,ink),(101,'df7a4a'),(104,'974742'),(108,ink)]:box(0,y,480,3,c)
for x in [74,240,406]:
 lamp(x,14)
 for a in [-1,1]:
  for j in range(4):
   xx=x+a*(66-j*5);poly([(xx-5,9),(xx+5,9),(xx+a*13,76-j*14),(xx+a*6,69-j*14)],['8e3345','be4742','d75c44','f28855'][j])
for x in range(-16,490,24):
 rim(x,117,24,50,6,dark);rim(x+1,119,22,46,5,'23515b');box(x+3,120,18,1,'658178');box(x+10,140,3,3,'11263b')
bands(161,[(ink,3),('36616a',3),('204152',7),('132036',6),('44293d',4),(dark,120)])
for y in range(184,300,9):
 for x in range(rand(-90,-1),481,92):
  box(x,y,91,8,r.choice(['3d273b','312439','392539']));box(x+4,y+1,77,1,'462a3d')
carriage=im.copy()
for x,n in [(33,1),(444,2)]:
 cat(x,143,n)
 box(x-28,146,57,3,brass);box(x-28,149,57,4,ink)
im.save('cabin.png')
im=carriage;d=ImageDraw.Draw(im)
for x,n in [(36,1),(444,2)]:
 cat(x,99,n)
 box(x-27,102,55,2,'fdae59')
im.save('salon.png')
# Four held poses for a moving reflection, all aligned to the room grid.
start(480*4,300)
glint=Random(27)
for i in range(62):
 x=glint.randint(21,458);y=glint.randint(81,97)
 if abs(x-157)<15 or abs(x-322)<15 or x<62 or x>416:continue
 for f in range(4):
  length=[1,4,7,2][(i+f)%4]
  box(f*480+x-length//2,y,length,1,'ffe693' if abs(x-352)<28 else 'fc9a7c')
im.save('ripples.png')
# Platform and train exterior
start(480,300);sky(397)
for x in [14,442]:
 box(x,3,4,100,ink);box(x,4,1,90,'81506a')
 for y in [9,18,27]:
  box(x-9,y,22,2,ink)
  for a in [-7,0,9]:box(x+a,y-4,2,4,ink)
 line([(x+2,38),(x+12,27)],ink,2)
 for i in range(12):box(x+4,31+i*5,2,1,ink)
for i in range(2):
 line([(x,int(9+i*9+sin((x-14)/136)*12)) for x in range(480)],ink)
for i in range(60):
 x=rand(0,479);y=rand(66,85);box(x,y,rand(5,19),22,'493553');box(x+1,y-4,2,5,'493553')
 for j in range(4):box(x+rand(0,5),y+rand(1,8),1,1,sun)
for x in [43,191,337]:
 rim(x,78,84,14,4,ink);box(x+3,80,78,4,'865666')
 for i in range(12):box(x+6+6*i,81,4,4,'49364b')
bands(84,[(dark,2),('a65f59',2),('e18c62',2),('f4be79',3),('ac6657',2),('693e49',3),(ink,2),('d78a5d',2),('ffe4a1',4),('ebaf73',8),('b35642',70),('8d3340',8),('f39452',2),('ffd382',2),('20636a',31),('164150',3),('102c41',5),('34747a',1),('142939',5),(dark,50)])
for x in [0,170,310,480]:
 for a in [-1,1]:
  xx=x+a*4
  box(xx,98,1,131,'833c42');box(xx+1,98,1,131,'d88856')
for x in [100,240,380]:
 rim(x-64,102,129,89,7,'fda961');rim(x-63,102,127,87,7,ink);rim(x-61,104,123,83,6,'653c42');rim(x-59,106,119,78,5,dark)
 rim(x-56,109,113,72,3,'693146')
 for xx in range(x-55,x+56,7):box(xx,112,1,65,'924146')
 rim(x-48,114,97,42,4,ink);rim(x-46,116,93,37,3,'f99568');box(x-46,128,93,24,'ffbf72')
 for j in range(93):
  xx=x-46+j;y=int(143+sin(j*.16)*4+rand(-1,1));box(xx,y,1,153-y,'aa5264')
  if rand(1,7)==1:box(xx,y-4,3,5,'aa5264')
 for a in [-1,1]:
  box(x+31*a,115,3,38,ink)
  for j in range(4):box(x+48*a-1,119+j*6,3,2,brass)
  xx=x+37*a;box(xx-1,109,3,8,ink);oval(xx,119,6,4,ink);box(xx-6,120,13,1,brass);box(xx-4,121,9,2,sun)
 box(x-56,153,113,4,ink)
 box(x-56,157,113,24,'17545a')
 box(x-56,157,113,1,'73aca0')
 for i in range(32):box(x+rand(-56,52),rand(159,179),3,1,'276969')
 box(x-57,181,115,3,'e88b52');box(x-57,184,115,2,ink)
 cat(x-12,158,(x-100)//140)
 for xx in [x-60,x+60]:
  for y in [198,220]:
   box(xx,y,2,2,dark);box(xx,y,1,1,'89a390')
 for xx in [x-44,x+38]:
  rim(xx,236,18,10,2,'382738');box(xx+3,238,12,2,'664251')
# The dealer's two cards
for x,y,c in [(106,149,'fff4ce'),(122,146,'fff8dd')]:
 rim(x-1,y-1,17,24,2,ink);rim(x,y,15,22,2,c)
 box(x+2,y+2,2,2,ink);box(x+11,y+18,2,2,ink)
poly([(113,155),(108,161),(112,161),(111,164),(115,164),(114,161),(118,161)],ink)
for x in [127,131]:oval(x,155,2,2,'cc3540')
poly([(125,156),(129,161),(133,156)],'cc3540')
for x,h,c in [(60,4,'c0323a'),(70,3,'e99536'),(143,2,'c0323a')]:
 for j in range(h):
  y=173-3*j;oval(x,y,6,2,ink);oval(x,y-1,5,2,c);box(x-3,y-1,2,2,cream);box(x+2,y-1,1,2,cream)
line([(193,176),(273,143)],ink,5);line([(193,175),(273,142)],'f6b260',3);line([(193,174),(273,141)],cream)
for x,y,a,c in [(210,169,6,cream),(255,169,7,'dc4444'),(277,163,10,dark),(285,175,5,'fdc143')]:
 oval(x,y+3,a,2,ink);oval(x,y,a,a,ink);oval(x,y,a-1,a-1,c);box(x-3,y-3,2,2,sun)
oval(278,163,5,5,cream);box(277,160,3,7,ink);box(278,161,1,2,cream);box(278,164,1,2,cream)
box(324,161,113,20,'9dd8d2');box(324,161,113,2,'418ca0');box(378,163,2,18,'da5560')
for x,y,c,l in [(348,168,'dd4244','ff8056'),(418,174,'3761a4','548fd0')]:
 oval(x,y,12,4,ink);oval(x,y-2,11,4,c);oval(x,y-4,10,3,l);box(x-5,y-12,11,9,ink);box(x-4,y-11,9,8,c);oval(x,y-11,4,2,l);box(x-3,y-11,2,3,cream)
oval(384,171,8,3,ink);oval(384,169,8,2,'51415c');box(369,171,9,1,'fff3c3')
for x in [-15,454]:
 box(x,98,42,132,ink);box(x+2,100,38,128,'285665');rim(x+5,105,32,83,6,dark);rim(x+7,108,28,77,5,'563b52')
 for y in range(193,223,5):box(x+5,y,32,3,ink)
bands(247,[('864749',3),('cc7353',2),('f5aa58',5),('a84d43',2),('573446',40)])
for x in range(0,480,8):box(x,253,5,2,'ffdf85')
for y in [260,275,296]:
 box(0,y,480,1,'352940')
 for x in range(rand(-50,0),480,57):box(x,y,1,15,'37253b')
for j in range(100):box(rand(1,480),rand(261,299),rand(1,9),1,r.choice(['693a46','462c40']))
im.save('limited.png')
# Title lettering. Rows are five-bit masks.
letters={'T':[31,31,4,4,4,4,4],'A':[14,31,17,31,31,17,17],'B':[30,31,19,30,19,31,30],'L':[24,24,24,24,24,31,31],'E':[31,31,24,30,24,31,31],'O':[14,31,27,27,27,31,14],'P':[30,31,27,31,30,24,24],'R':[30,31,27,30,28,30,27],'C':[15,31,24,24,24,31,15],'D':[30,31,27,27,27,31,30]}
for a in [1,-1]:
 for j in range(3):
  x=240+a*183;y=42+j*6
  poly([(x,y),(x+a*(24-j*6),y),(x+a*(20-j*6),y+4),(x,y+4)],ink)
  line([(x+a*3,y+1),(x+a*(20-j*6),y+1)],sun,2)
for offset,pad,c in [(6,3,ink),(3,3,ink),(0,3,ink),(4,0,'9e3d46'),(2,0,'e46842'),(0,0,'')]:
 for i,ch in enumerate('TABLETOPARCADE'):
  for j,row in enumerate(letters[ch]):
   for k in range(5):
    if row & (16>>k):
     x=67+i*24+k*4+(13 if i>=8 else 0);y=29+j*5+offset
     box(x-pad,y-pad,4+pad*2,5+pad*2,c or (('fffbd2' if j<4 else 'ffdb92') if i<8 else ('ffdc62' if j<4 else 'ff9b42')))
im.save('limited.png')
