from PIL import Image
src=Image.open('46.png').convert('RGB').crop((9,9,74,64))  # 65x55
def q565(im):
    px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=px[x,y]
            px[x,y]=((r>>3)*255//31,(g>>2)*255//63,(b>>3)*255//31,a)
    return im
def finish(im,name):
    s=45/55
    im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS).convert('RGBA')
    px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            r,g,b,a=px[x,y]
            if max(abs(r-25),abs(g-25),abs(b-25))<=5: px[x,y]=(24,24,24,0)
    im=q565(im)
    out=Image.new('RGBA',(69,48),(24,24,24,0)); out.paste(im,((69-im.width)//2,3+(45-im.height)//2),im); out.save(name)
    out.convert('RGB').resize((276,192),Image.NEAREST).save(name.replace('.png','_big.png'))
finish(src.copy(),'icon11.png')
# 5.5W: dientes (x<13 del recorte: conector y bloque izquierdo) igual; cuerpo más pequeño
L=src.crop((0,0,14,55)); B=src.crop((13,0,65,55))
B=B.resize((int(52*0.62),int(55*0.78)),Image.LANCZOS)
im=Image.new('RGB',(14+B.width,55),(25,25,25))
im.paste(B,(13,(55-B.height)//2)); im.paste(L.crop((0,0,13,55)),(0,0))
# recorta alto sobrante para que quepa
bb=Image.eval(im,lambda v: 0 if v<32 else 255).convert('L').getbbox()
finish(im.crop((0,bb[1],im.width,bb[3])),'icon55.png')
