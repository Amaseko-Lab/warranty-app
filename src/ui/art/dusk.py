import numpy as np
from PIL import Image, ImageFilter
# Folded sea-glass light at dusk. Tone is capped so off-white text stays readable anywhere on it.
W,H=1080,2340; s=2
w,h=W//s,H//s
y,x=np.mgrid[0:h,0:w].astype(np.float64); x/=w; y/=w
# domain-warped sheets
u=x*np.cos(.62)+y*np.sin(.62); v=-x*np.sin(.62)+y*np.cos(.62)
wv=.17*np.sin(2.1*u+1.7*v+.6)+.07*np.sin(5.2*u-2.3*v+2.1)
p=v*1.55+wv*2.6+.35*u
fold=(p*1.25)%1.0                     # each sheet: sharp lit lip, long falloff
lip=np.exp(-fold*2.9)*(1-np.exp(-fold*60)); idx=np.floor(p*1.25)
rim=np.exp(-((fold-.022)/.016)**2)
soft=.5+.5*np.sin(2.4*u+1.1*idx)
def c(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)])/255.
ink,sea,sky,sand=c('#111d27'),c('#3b8a83'),c('#44749c'),c('#b98a55')
k=(np.sin(idx*2.4+u*1.3)*.5+.5)[...,None]
warm=np.clip(np.exp(-((x-.95)**2/.35+(y-.62)**2/.16)),0,1)[...,None]
warm2=np.clip(np.exp(-((x-.0)**2/.3+(y-1.95)**2/.12)),0,1)[...,None]
hue=sea*k+sky*(1-k); hue=hue*(1-.92*warm)+sand*.92*warm; hue=hue*(1-.55*warm2)+sand*.55*warm2
a=(lip*(.45+.55*soft))[...,None]
img=ink*(1-a*.95)+hue*a*.98+hue*rim[...,None]*.20*soft[...,None]
# quiet the top, where the title sits
top=np.clip(1-y/.2,0,1)[...,None]; img=img*(1-.45*top)+ink*.45*top
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
L=(lin(np.clip(img,0,1))@[.2126,.7152,.0722])[...,None]
cap=.084; scale=np.where(L>cap*.6, (cap*.6+(cap*.4)*(1-np.exp(-(L-cap*.6)/(cap*.4))))/np.maximum(L,1e-6),1)
img=lin(np.clip(img,0,1))*scale; img=np.where(img<=.0031308,img*12.92,1.055*img**(1/2.4)-.055)
rng=np.random.default_rng(4); img+=rng.normal(0,.0035,img.shape[:2])[...,None]
im=Image.fromarray((np.clip(img,0,1)*255).round().astype('uint8')).resize((W,H),Image.LANCZOS)
im.save('dusk.webp',quality=93,method=6)
import os; print(os.path.getsize('dusk.webp'), 'max lum', L.max(), (L*scale).max())

