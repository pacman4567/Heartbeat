"""Generate the connected exterior, closed coronary backing and two sectional views."""
from skin import ct,base,raw,origin,step,shape
from vessels import curves,spline
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes
from fast_simplification import simplify
import numpy as np,json,sys
vessels=json.loads((base/'models/vessels.json').read_text())
meshdir=base/'models'
def smin(a,b,w):
    return np.minimum(a,b)-.25/w*np.maximum(w-np.abs(a-b),0)**2
def smax(a,b,w):
    return -smin(-a,-b,w)
def box(a,b):
    low=np.maximum(0,np.floor((np.array(a)-origin)/step).astype(int))
    high=np.minimum(shape,np.ceil((np.array(b)-origin)/step).astype(int)+1)
    sl=tuple(slice(i,j) for i,j in zip(low,high))
    return sl,np.stack(np.meshgrid(*[np.arange(i,j,dtype='f')*step+v for i,j,v in zip(low,high,origin)],indexing='ij'),axis=-1).astype('f')
def plane(id):
    m=ct['planes'][str(id)]
    return [np.array(m[k],dtype='f') for k in ['center','normal','u','v','radii']]
def paths():
    for key,i in zip(curves,range(25,29)):
        yield i,spline(key,.26).astype('f')
    for i in range(30,36):
        pts=np.array(vessels['paths'][str(i)])
        start,n,u,v,r=plane(i-18)
        pts=np.vstack([start-6*n,start-2*n,pts])
        ar=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
        d=np.linspace(0,ar[-1],int(ar[-1]/.24))
        xyz=CubicSpline(ar,pts,bc_type='natural')(d)
        yield i,np.c_[xyz,np.full(len(d),r.mean())].astype('f')
lines=dict(paths())
def tubes():
    outer=np.full(shape,9,'f')
    lum=np.full(shape,9,'f')
    owner=np.zeros(shape,'u1')
    for i,line in lines.items():
        p=line[:,:3]
        margin=line[:,3].max()+5
        sl,q=box(p.min(0)-margin,p.max(0)+margin)
        d,j=cKDTree(p).query(q,workers=4)
        wall=(d-line[j,3]).astype('f')
        if i in (27,28):
            cap=(-64-q[...,0] if i==27 else q[...,0]-56)
        elif i==25:
            cap=np.where(q[...,2]<-30,46-q[...,1],-20)
        elif i>=30:
            cap=(q-p[-1])@((p[-1]-p[-2])/np.linalg.norm(p[-1]-p[-2]))
        else:cap=-20
        outside=smax(wall,cap,.66)
        inside=smax(wall+(1.75 if i==25 else 1.53 if i<=28 else 1.18),cap-2,.35)
        # Taper the blind end of each educational lumen into its base.
        if i in (25,26) or i>=30:
            tangent=(p[1]-p[0])/np.linalg.norm(p[1]-p[0])
            inside=smax(inside,1.8-(q-p[0])@tangent,1.55)
        owner[sl][outside<outer[sl]]=i
        outer[sl]=smin(outer[sl],outside,4.0 if i in (27,28) else .75)
        lum[sl]=smin(lum[sl],inside,3.8 if i in (27,28) else .5)
        print('tube',i,flush=True)
    for a,b,r in [([-18,89,-8],[-31,123,-1],5.3),([-7,95,-18],[-8,129,-15],3.9),([4,94,-29],[19,121,-32],4.7)]:
        a,b=np.array(a,'f'),np.array(b,'f')
        axis=b-a
        sl,q=box(np.minimum(a,b)-10,np.maximum(a,b)+10)
        t=np.clip(((q-a)@axis)/(axis@axis),0,1.6)
        wall=np.linalg.norm(q-a-t[...,None]*axis,axis=-1)-r
        outside=smax(wall,q[...,1]-120,.6)
        owner[sl][outside<outer[sl]]=25
        outer[sl]=smin(outer[sl],outside,2.4)
        lum[sl]=smin(lum[sl],wall+1.26,2.1)
    np.savez(raw/'tubes.npz',outer=outer,lum=lum,owner=owner)
def smooth(v,f,steps):
    edges=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]])
    a=coo_matrix((np.ones(len(edges)),edges.T),shape=(len(v),)*2).tocsr()
    a=a+a.T
    deg=np.maximum(a.sum(axis=1).A,1)
    for _ in range(steps):
        for k in (.49,-.50):
            v+=k*((a@v)/deg-v)
    return v
def save(name,field,budget,colors=None,cut=None):
    v,f,_,_=marching_cubes(field,0,spacing=(step,)*3,allow_degenerate=False,gradient_direction='descent')
    import trimesh
    g=trimesh.Trimesh(v,f,process=False)
    if name=='four':
        g=max(g.split(only_watertight=False),key=lambda obj:len(obj.faces))
        v,f=np.array(g.vertices),np.array(g.faces)
    v=v.astype(float)+origin
    v=smooth(v,f,3)
    v,f=simplify(v,f,target_count=budget,agg=5)
    # A decimation can leave an opposed pair of triangles on a thin outlet rim.
    parts=trimesh.Trimesh(v,f,process=False).split(only_watertight=False,repair=False)
    g=max(parts,key=lambda obj:len(obj.faces))
    assert g.is_watertight and g.is_winding_consistent
    v,f=np.array(g.vertices),np.array(g.faces)
    v=smooth(v,f,4)
    t,k=np.load(raw/'tags.npz').values()
    ids=k[cKDTree(t).query(v)[1]]
    weight=np.zeros(len(v))
    if colors is not None:
        scalar,owner=colors
        pos=((v-origin)/step).T
        weight=ndi.map_coordinates(scalar,pos,order=1)
        code=ndi.map_coordinates(owner,pos,order=0)
        ids=np.where((weight>.45)&(code>0),code,ids)
    if cut is not None:
        dist=(v-cut['point'])@cut['normal']
        weight=np.clip((dist+1.1)/.9,0,1)
    # Store one shared position and one tissue label per vertex, including seams.
    obj={'p':v.round(4).ravel().tolist(),'f':f.ravel().tolist(),'id':ids.tolist()}
    if cut is not None:obj['rim']=np.rint(weight*255).astype('u1').tolist()
    (meshdir/(name+'.json')).write_text(json.dumps(obj,separators=(',',':')))
    g=trimesh.Trimesh(v,f,process=False)
    print(name,len(f),g.bounds,'sealed',g.is_watertight,'volume',g.volume,'components',[(len(s.faces),s.euler_number) for s in g.split(only_watertight=False)][:10],flush=True)
if __name__=='__main__' and 'tubes' in sys.argv:tubes()
def distance(mask,sigma):
    return (.5-ndi.gaussian_filter(mask.astype('f'),sigma/step))*float(2.50663*sigma)
def tissue():
    labels=np.load(raw/'filled.npy')
    sl,_=box([-69,-55,-60],[74,55,60])
    inner=np.full(shape,6,'f')
    outer=np.full(shape,8,'f')
    outer[sl]=distance(labels[sl]!=1,1.52)
    # Keep the four internal cavities apart, even across thin atrial walls.
    counts=np.bincount(labels.ravel())
    for i in np.flatnonzero(counts>60000):
        if i<2:continue
        d=distance(labels[sl]==i,.95)
        inner[sl]=np.minimum(inner[sl],d)
    np.savez(raw/'walls.npz',outer=outer,inner=inner)
def passage(i,opening,depth=7):
    c,n,u,v,r=plane(i)
    sl,q=box(c-26,c+26)
    q-=c
    d=(np.hypot((q@u)/r[0],(q@v)/r[1])-1)*r.mean()
    d=smax(d,np.abs(q@n)-depth,1.6)
    opening[sl]=smin(opening[sl],d,1.4)
def assemble(mode):
    skin,chambers=np.load(raw/'walls.npz').values()
    if mode=='backing':
        return save(mode,skin,32000)
    if mode=='exterior':
        outer,lum,owner=np.load(raw/'tubes.npz').values()
        # Smooth only along the visible root. Keep independent distal vessels apart.
        combined=smin(skin,outer,3.8)
        band=np.clip((skin-outer+1.6)/3.2,0,1)
        # Blend the roots into the chambers. Enforce a minimum wall at the junctions.
        for i in [9,10,12,13,14,15,16,17]:
            c,n,u,v,r=plane(i)
            chunk,q=box(c-24,c+24)
            q-=c
            thickness=1.6 if i<=10 else 1.24
            rad=r-thickness
            d=(np.hypot((q@u)/rad[0],(q@v)/rad[1])-1)*rad.mean()
            d=smax(d,np.abs(q@n)-9,1.3)
            chambers[chunk]=smin(chambers[chunk],d,1.3)
        for i in (7,8):passage(i,chambers,6)
        inner=smin(np.maximum(chambers,combined+1.35),lum,.65)
        combined=smax(combined,-inner,.44)
        combined=ndi.gaussian_filter(combined,.51)
        return save(mode,combined,103000,(band,owner))
    section=ct['sections'][mode]
    sl,q=box([-68,-54,-59],[75,54,60])
    for i in (7,8):passage(i,chambers,6)
    owner=np.zeros(shape,'u1')
    band=np.zeros(shape,'f')
    if mode=='four':
        # Continue the atrial openings into short, curved vascular recesses.
        for i in [35]:
            line=lines[i]
            line=line[:(80 if i>=34 else 60)]
            path=line[:,:3]
            c,n,u,v,r=plane(i-18)
            chunk,xyz=box(path.min(0)-15,path.max(0)+15)
            d,j=cKDTree(path).query(xyz,workers=4)
            shell=d.astype('f')-line[j,3]
            start=(xyz-c)@n
            shell=smax(shell,-start-1.6,1.2)
            band[chunk]=np.maximum(band[chunk],np.clip((start+2)/4,0,1)*(shell<3))
            owner[chunk][shell<3]=i
            skin[chunk]=smin(skin[chunk],shell,2.1)
            recess=smax(d.astype('f')-line[j,3]+1.5,-start-6,1.2)
            chambers[chunk]=smin(chambers[chunk],recess,1.45)
    wall=np.maximum(skin,-np.maximum(chambers,skin+1.38))
    plane_d=(q-section['point'])@section['normal']
    wall[sl]=smax(wall[sl],plane_d,.48)
    return save(mode,wall,72000 if mode=='four' else 46000,(band,owner),section)
if __name__=='__main__':
    if 'walls' in sys.argv:tissue()
    for mode in ['backing','exterior','four','short']:
        if mode in sys.argv:assemble(mode)
