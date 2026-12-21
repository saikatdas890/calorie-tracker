"""Builds foods.json. usage: python tools/build_foods.py SOURCES
SOURCES/indb: clone of github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-
SOURCES/ifct/package: unpacked npm package @ifct2017/compositions"""
import sys
import pandas as pd, json, re, numpy as np
R=sys.argv[1].rstrip('/')+'/'
d=pd.read_excel(R+'indb/INDB.xlsx')
r=pd.read_excel(R+'indb/recipes.xlsx')
s=pd.read_excel(R+'indb/recipes_servingsize.xlsx').set_index('recipe_code')
# column order in foods.json
K=['kcal','p','c','f','fib','sug','sfa','ca','fe','mg','k','na','zn','ph','va','vc','ve','fol','b1','b2','b3','b6']
SRC=dict(kcal='energy_kcal',p='protein_g',c='carb_g',f='fat_g',fib='fibre_g',sug='freesugar_g',ca='calcium_mg',fe='iron_mg',mg='magnesium_mg',k='potassium_mg',na='sodium_mg',zn='zinc_mg',ph='phosphorus_mg',vc='vitc_mg',ve='vite_mg',fol='folate_ug',b1='vitb1_mg',b2='vitb2_mg',b3='vitb3_mg',b6='vitb6_mg')
def grams(a,u,c):
    k=str(c)[0]
    if u in('g','ml'):return a
    T=dict(tsp=dict(G=2,H=2,B=2,U=2,D=2,A=2.5,M=5,V=2,T=4,X=6,W=6,I=4,L=5,C=.5,K=5,E=5),tbsp=dict(D=7,G=7,H=7,B=7,U=7,F=40,A=7,T=13.5,X=20,W=20,I=12,Z=15,L=15,C=5,K=15,E=15,V=8),C=dict(I=200),sprig=dict())
    dflt=dict(tsp=5,tbsp=15,C=240,sprig=2)
    return a*T.get(u,{}).get(k,dflt.get(u,1))
r['gr']=[grams(a,u,c) for a,u,c in zip(r.amount.fillna(0),r.unit.astype(str).str.strip(),r.food_code)]
W=r.groupby('recipe_code').gr.sum()
isoil=r.food_code.astype(str).str.startswith('T')|r.food_name.astype(str).str.contains(r'\boil\b|ghee|vanaspati',case=False)
fry=r[isoil&(r.gr>=200)].groupby('recipe_code').gr.sum()
water=r[r.food_name.astype(str).str.contains('water, distilled',case=False)].groupby('recipe_code').gr.sum()
stock=set(r[r.food_name.astype(str).str.contains('stock cube|bouillon',case=False)&(r.gr>=20)].recipe_code)
uk=pd.read_excel(R+'indb/UK_fct.xlsx'); num=lambda x:pd.to_numeric(x,errors='coerce').fillna(0)
oil=uk[uk.food_name.astype(str).str.contains('sunflower',case=False)&uk.food_name.astype(str).str.contains('oil',case=False)].iloc[0]
def oilv(k):
    try:return float(oil[{**SRC}[k]])
    except:return 0.
d['Wn']=d.unit_serving_energy_kcal/d.energy_kcal*100*d.food_code.map(s.no_of_servings)
chk=(d.Wn/d.food_code.map(W)); print('weight check: median',chk.median().round(3),'within5%',((chk-1).abs()<.05).mean().round(3)); print(chk[(chk-1).abs()>.05].describe())
WET={'bowl','curry bowl','small bowl','soup bowl','dish','souffle dish'}
out=[];log=[];drop=[]
for _,x in d.iterrows():
    code=x.food_code; name=re.sub(r'\s+',' ',x.food_name.strip())
    v={k:float(x[c]) for k,c in SRC.items()}
    v['sfa']=x.sfa_mg/1000; v['va']=x.vita_ug+x.carotenoids_ug/24
    n=s.no_of_servings.get(code,np.nan); unit=x.servings_unit if isinstance(x.servings_unit,str) else ''
    g=x.unit_serving_energy_kcal/x.energy_kcal*100 if unit and x.energy_kcal else np.nan
    if code in stock: drop.append((code,name,'stock cube'));continue
    if re.search(r'masala$|masala\)$|powder|spice blend|stock$|panch phoran',name,re.I) and not unit: drop.append((code,name,'spice/stock'));continue
    if code in('ASC056','ASC058'): drop.append((code,name,'cooking water counted'));continue
    atw=4*v['p']+4*v['c']+9*v['f']
    if abs(atw-v['kcal'])>.25*max(v['kcal'],20): drop.append((code,name,'energy mismatch %d/%d'%(atw,v['kcal'])));continue
    if v['na']>1500 and not re.search('pickle|achaar|chutney|sauce',name,re.I): drop.append((code,name,'sodium %d'%v['na']));continue
    fl=0
    if code in fry.index:
        w=W[code]; o=fry[code]; raw=w-o
        if raw<20: drop.append((code,name,'fry weight'));continue
        wet=unit in WET or bool(re.search('curry|kofta|dahi|raita|kadhi|yakhni|korma',name,re.I)); absorbed=.12*(raw-water.get(code,0) if wet else raw); loss=0 if wet else .20*raw
        final=raw+absorbed-loss; old=v['kcal']
        for k in v:
            ov=oilv(k) if k in SRC else (float(oil['sfa_mg'])/1000 if k=='sfa' else 0)
            v[k]=max(0,(v[k]*w/100-ov*(o-absorbed)/100)/final*100)
        if g==g: g=g*final/w
        fl=1; log.append((name,round(old),round(v['kcal']),round(v['p'],1),round(v['f'],1),unit,None if g!=g else round(g)))
    if g==g and g>700: unit,g='bowl',250
    if not unit or g!=g: unit,g='100 g',100
    out.append([code,name,unit,round(g),fl]+[float('%.3g'%v[k]) for k in K])
print(len(out),'kept',len(drop),'dropped',len(log),'fry corrected')
for l in log[::4]:print(l)
for l in drop:print(l)
# raw staples from IFCT 2017
c=pd.read_csv(R+'ifct/package/index.csv'); c.columns=[a.split('; ')[-1] for a in c.columns]; c=c.set_index('code')

ST=[('L002','Cow milk (Doodh)','glass',200),('L001','Buffalo milk','glass',200),('L003','Paneer, plain','cube set',50),('L004','Khoya / mawa','tablespoon',15),
('M004','Boiled egg (Ubla anda)','egg',50),('M005','Boiled egg white','egg white',33),('M007','Plain omelette','omelette',60),
('E012','Banana (Kela)','banana',100),('E001','Apple (Seb)','apple',150),('E028','Guava (Amrood)','guava',120),('E039','Mango, ripe (Aam)','cup',165),('E047','Orange (Santra)','orange',130),('E034','Sweet lime (Mosambi)','fruit',130),('E049','Papaya (Papita)','bowl',150),('E055','Pomegranate (Anar)','bowl',100),('E053','Pineapple (Ananas)','bowl',150),('E060','Chikoo (Sapota)','fruit',80),('E065','Watermelon (Tarbooz)','bowl',200),('E045','Muskmelon (Kharbooja)','bowl',180),('E026','Grapes, green (Angoor)','bowl',100),('E035','Litchi','bowl',100),('E016','Custard apple (Sitaphal)','fruit',120),('E030','Jackfruit, ripe (Kathal)','bowl',120),('E051','Pear (Nashpati)','pear',150),('E063','Strawberry','bowl',120),('E021','Amla (Indian gooseberry)','amla',25),('E017','Dates (Khajur)','date',8),('E058','Raisins (Kishmish)','tablespoon',10),('E020','Fig, fresh (Anjeer)','fig',40),('E007','Avocado','half',70),
('H001','Almonds (Badam)','10 almonds',12),('H005','Cashews (Kaju)','10 cashews',16),('H021','Walnuts (Akhrot)','4 halves',14),('H018','Pistachios (Pista)','15 nuts',10),('H012','Peanuts (Moongphali)','handful',30),('H007','Fresh coconut (Nariyal)','tablespoon',8),('H020','Sunflower seeds','tablespoon',9),('H014','Flax seeds (Alsi)','tablespoon',10),
('I001','Jaggery (Gur)','small piece',10),('I002','Sugarcane juice (Ganne ka ras)','glass',250)]
M=dict(p=('protcnt',1),c=('choavldf',1),f=('fatce',1),fib=('fibtg',1),sug=('fsugar',1),ca=('ca',1e3),fe=('fe',1e3),mg=('mg',1e3),k=('k',1e3),na=('na',1e3),zn=('zn',1e3),ph=('p',1e3),vc=('vitc',1e3),ve=('vite',1e3),fol=('folsum',1e6),b1=('thia',1e3),b2=('ribf',1e3),b3=('nia',1e3),b6=('vitb6c',1e3))
st=[]
for code,name,u,g in ST:
    x=c.loc[code]; v={k:float(x[a])*m for k,(a,m) in M.items()}
    v['kcal']=x.enerc/4.184; v['va']=(x.retol+x.cartb/12+x.carta/24+x.crypxb/24)*1e6; v['sfa']=x.fasat/ (1000 if x.fasat>x.fatce else 1)
    st.append([code,name,u,g,2]+[float('%.3g'%v[k]) for k in K])
UK=[('yogurt, whole milk, plain','Curd, plain (Dahi)','katori',150),('Ghee, butter','Ghee','teaspoon',5),('Sugar, white','Sugar (Cheeni)','teaspoon',4),('sunflower','Cooking oil','teaspoon',5),('Butter','Butter','teaspoon',5),('Honey','Honey (Shahad)','teaspoon',7),('Bread, white','White bread','slice',28),('Bread, brown','Brown bread','slice',30),('Cheese, Cheddar','Cheddar cheese','slice',20),('Tomato ketchup','Tomato ketchup','tablespoon',15),('Noodles','',0,0)]
for q,name,u,g in UK:
    m=uk[uk.food_name.astype(str).str.lower().str.contains(q.lower(),regex=False)]
    print(q,'->',m.food_name.tolist()[:5])
    if not name or not len(m): continue
    x=m.iloc[0]; f=lambda a:float(pd.to_numeric(pd.Series([x[a]]),errors='coerce').fillna(0).iloc[0])
    v={k:f(a) for k,a in SRC.items()}; v['sfa']=f('sfa_mg')/1000; v['va']=f('vita_ug')+f('carotenoids_ug')/12
    st.append([x.food_code,name,u,g,3]+[float('%.3g'%v[k]) for k in K])
for l in st: print(l[1],l[5:])
allf=st+out
allf=[a for a in allf]
import os; 
o=5; ix={k:o+i for i,k in enumerate(K)}
# INDB "servings" are sometimes the whole batch. Typical weight of ONE of the named unit, used when INDB is far above it.
UNIT={'biscuit':(35,15,None),'cookie':(35,20,None),'slice':(130,90,None),'large slice':(130,100,None),'triangle':(130,80,None),'ice cream cup':(130,100,None),'ice-cream cup':(130,100,None),'sundae glass':(200,150,None),'souffle cup':(140,120,None),'small mould':(150,120,None),'kulfi':(100,70,None),'éclair':(90,70,None),'swan':(80,60,None),'meringue':(100,60,None),'jar':(0,15,'tablespoon'),'half-pints':(0,20,'tablespoon'),'pie':(150,120,'slice'),'flan':(150,100,'slice'),'cake':(150,100,'piece'),'fish':(250,180,'serving'),'casserole dish':(300,200,'serving'),'shallow dish':(400,300,'plate'),'puttu':(200,150,None),'bowl':(330,250,None),'curry bowl':(330,250,None),'plate':(400,300,None),'gushtaba':(120,80,None),'hot dog bun':(250,180,None),'fillet':(150,120,None),'portion':(260,200,None),'kabab':(90,50,None),'kebab':(90,50,None),'appam':(90,60,None),'egg':(130,80,None),'omelette':(170,120,None)}
SWEET=re.compile('gulab|chum chum|dil bahar|rasbhari|rajbh?ogh|rasgulla|rasmalai|burfi|halwa|malpua|ladoo|peda|sandesh',re.I)
# common dishes whose INDB piece is far smaller or larger than what is served
ONE={'Idli':40,'Semolina idli (':45,'Plain dosa':80,'Jowar dosa':70,'Moong bean dosa':90,'Semolina dosa':90,'Bhatura':70,'Plain urad dal vada':45,'Masala urad dal vada':45,'Masala vada':40,'Fermented bengal gram vada':40,'Poha':150,'Vegetable poha':150,'Semolina upma':180,'Vermicelli upma':180,'Rice upma':180,'Vegetable upma':200,'Bread upma':150,'French dressing':15,'Mayonnaise':15,'Bhel puri':180,'Khakhra chaat':180,'Paneer pulao':250,'Spicy corn chaat':180}
# INDB weighs these before soaking or batter water goes in, so their per-100 g values are too dense. Ratio of cooked to listed weight.
YIELD={'Plain dosa':2.1,'Jowar dosa':1.6,'Moong bean dosa':1.6,'Poha':1.8,'Bhatura':1.3,'Plain urad dal vada':1.35,'Masala urad dal vada':1.3,'Masala vada':1.3}
hit=lambda n,k:n.startswith(k) and (n==k or not n[len(k)].isalpha()) and not (k=='Poha' and n!='Poha')
ch=[]
for a in allf:
    for k,y in YIELD.items():
        if hit(a[1],k):
            a[o:]=[float('%.3g'%(x/y)) for x in a[o:]]; a[4]=4; print('density',a[1][:30],a[o:o+4])
    n,u,g=a[1],a[2],a[3]
    if u in UNIT:
        cap,t,nu=UNIT[u]
        if g>cap: a[2],a[3]=nu or u,t
    if u=='piece' and g>110: a[3]=50 if SWEET.search(n) else 100
    if g and u=='cup' and re.search('dressing|mayonnaise',n,re.I): a[2]='tablespoon'
    if u in('large piece','joint','chicken','dish','souffle dish','100 g') and g>=150: a[2],a[3]='serving',min(g,250)
    for k,v in ONE.items():
        if hit(n,k):
            a[3]=v
            if v==15: a[2]='tablespoon'
    if a[2]=='ml': a[2],a[3]='tablespoon',15
    if a[3]!=g or a[2]!=u: ch.append((n[:34],u,g,'->',a[2],a[3]))
    a[ix['sfa']]=min(a[ix['sfa']],a[ix['f']])
    if n=='Boiled egg white': a[ix['b6']]=0.01
    if n.startswith('Sugar ('): a[ix['c']]=a[ix['sug']]=100
print(len(ch),'servings changed'); print(ch[::7])
drop=ix['ve']; seen=set(); rows=[]
for a in allf:
    if a[1] in seen or a[1]=='Black forest gateau': continue   # gateau: vitamin C 219 mg/100 g is a mapping error
    seen.add(a[1]); a=list(a); del a[drop]; rows.append(a)
K=[k for k in K if k!='ve']
open('foods.json','w').write('{"k":'+json.dumps(K)+',"f":[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows)+'\n]}')
ix={k:5+i for i,k in enumerate(K)}
print(len(rows),K)
assert all(len(r)==5+len(K) and all(x>=0 for x in r[5:]) for r in rows)
assert not [r for r in rows if r[ix['sfa']]>r[ix['f']]]
print('still large',[(r[1][:30],r[2],r[3]) for r in rows if r[3]*r[5]/100>800])
print('kofta',[(r[1][:36],r[5],r[8]) for r in rows if r[4]==1 and 'curry' in r[1]][:14])
for q in ['Rasgulla','Gulab','Idli','Plain dosa','Bhatura','Poha','Vegetable poha','Potato samosa','Cardamom cookies','Rasmalai','Plain urad','Onion pakora','Mayonn','Masala dosa','Chapati','Sambar','Moong bean','Semolina dosa','Bhel']: print([(r[1][:30],r[2],r[3],round(r[3]*r[5]/100)) for r in rows if r[1].startswith(q)])
