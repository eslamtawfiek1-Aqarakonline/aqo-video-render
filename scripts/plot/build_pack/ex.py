import ezdxf, pickle, math, time
from ezdxf import recover
t=time.time()
doc,aud=recover.readfile('/mnt/project-files/السادات كلوود.dxf')
print('read',time.time()-t)
msp=doc.modelspace()
segs={};texts=[];ins=[]
def add(l,pts,closed=False): segs.setdefault(l,[]).append((closed,[(round(x,2),round(y,2)) for x,y in pts]))
for e in msp:
    t_=e.dxftype(); l=e.dxf.layer
    try:
        if t_=='LINE': add(l,[(e.dxf.start.x,e.dxf.start.y),(e.dxf.end.x,e.dxf.end.y)])
        elif t_=='LWPOLYLINE': add(l,[(p[0],p[1]) for p in e.get_points('xy')],e.closed)
        elif t_=='POLYLINE': add(l,[(v.dxf.location.x,v.dxf.location.y) for v in e.vertices],e.is_closed)
        elif t_=='ARC':
            c=e.dxf.center; r=e.dxf.radius; a0,a1=e.dxf.start_angle,e.dxf.end_angle
            if a1<a0: a1+=360
            n=max(4,int((a1-a0)/10)); add(l,[(c.x+r*math.cos(math.radians(a0+(a1-a0)*i/n)),c.y+r*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)])
        elif t_=='CIRCLE':
            c=e.dxf.center; r=e.dxf.radius; add(l,[(c.x+r*math.cos(i*math.pi/8),c.y+r*math.sin(i*math.pi/8)) for i in range(17)],True)
        elif t_=='INSERT':
            p=e.dxf.insert; ins.append((l,e.dxf.name,round(p.x,1),round(p.y,1)))
        elif t_ in('TEXT','MTEXT'):
            p=e.dxf.insert; texts.append((l,e.dxf.text if t_=='TEXT' else e.text,round(p.x,1),round(p.y,1),round(e.dxf.get('height',0) or e.dxf.get('char_height',0) or 0,2)))
        elif t_=='DIMENSION':
            texts.append((l,'DIM:'+str(e.dxf.get('text','')),0,0,0))
    except Exception as ex: pass
pickle.dump({'segs':segs,'texts':texts,'ins':ins},open('/tmp/w/city.pkl','wb'))
print('done',time.time()-t,len(texts),sum(len(v) for v in segs.values()))
