from PIL import Image, ImageDraw
S=8; W,H=69,48
im=Image.new('RGBA',(W*S,H*S),(0,0,0,0)); d=ImageDraw.Draw(im)
def R(x0,y0,x1,y1,r,fill=None,outline=None,w=0):
    d.rounded_rectangle([x0*S,y0*S,x1*S,y1*S],r*S,fill=fill,outline=outline,width=int(w*S))
LIGHT=(196,222,240,255); MID=(120,160,196,255); DARK=(14,44,80,255); DEEP=(8,26,52,255)
R(15,10,54,45,6,fill=LIGHT)            # carcasa clara
R(17.5,12.5,51.5,42.5,4.5,fill=DARK)   # cuerpo oscuro
R(21,19,48,40,3.5,fill=DEEP)           # ventana/lente
R(22.5,20.5,46.5,31,2.5,fill=(24,70,118,255)) # reflejo
R(26,5,43,12,2.5,fill=LIGHT)           # pestaña superior
R(28.5,7.5,40.5,12,1.5,fill=DARK)
im=im.resize((W,H),Image.LANCZOS)
px=im.load()
for y in range(H):
    for x in range(W):
        r,g,b,a=px[x,y]
        a=0 if a<128 else 255
        px[x,y]=((r>>3)*255//31,(g>>2)*255//63,(b>>3)*255//31,a) if a else (24,24,24,0)
im.save('G:/VEX/Vemu/apps/web/src/devices/vision/icon.png')
bg=Image.new('RGBA',(W,H),(25,25,25,255)); bg.alpha_composite(im); bg.convert('RGB').resize((W*5,H*5),Image.NEAREST).save('vis_big.png')
