from pathlib import Path
import tarfile, hashlib, json, urllib.request, numpy as np
from scipy.spatial import cKDTree
BASE=Path(__file__).resolve().parents[1]
RAW=BASE/'raw'
RAW.mkdir(exist_ok=True)
OUT=BASE/'models'
OUT.mkdir(exist_ok=True)
a=RAW/'18.tar.gz'
if not a.exists():
    urllib.request.urlretrieve('https://zenodo.org/api/records/4590294/files/18.tar.gz/content',a)
assert hashlib.md5(a.read_bytes()).hexdigest()=='004856c5ebb3f150a87147370b348d6c'
def vtk():
    with tarfile.open(a) as f:
        m=f.next()
        assert m.name=='18.vtk'
        raw=f.extractfile(m).read()
    def read(begin,end,dtype):
        s=raw.index(b'\n',raw.index(begin))+1
        return np.fromstring(raw[s:raw.index(end,s)],dtype=dtype,sep=' ')
    p=read(b'POINTS ',b'CELL_TYPES',float).reshape(-1,3)
    t=read(b'CELL_TYPES',b'CELLS',np.int32)
    cells=read(b'CELLS',b'CELL_DATA',np.int32).reshape(-1,5)
    labels=read(b'LOOKUP_TABLE default',b'VECTORS',np.uint8)
    assert (t==10).all() and (cells[:,0]==4).all() and len(t)==len(labels)==len(cells)
    return p,cells[:,1:].copy(),labels
if not (RAW/'case.npz').exists():
    np.savez(RAW/'case.npz',*vtk())
p,c,l=np.load(RAW/'case.npz').values()
groups={int(i):np.unique(c[l==i]) for i in np.unique(l)}
origin=np.array([60.,51.,46.])
rot=np.array([[1.,0.,0.],[0.,0.,1.],[0.,-1.,0.]])
p=(p-origin)@rot.T
centers={i:p[g].mean(0) for i,g in groups.items()}
def unit(x):
    return x/np.linalg.norm(x)
planes={}
for i in range(7,18):
    x=p[groups[i]]-centers[i]
    _,val,d=np.linalg.svd(x,full_matrices=False)
    u,v,n=d
    direction={7:1,8:2,9:5,10:6}.get(i,3 if i<16 else 4)
    target=(centers[direction]-centers[i])*(1 if i<=10 else -1)
    if n@target<0:n=-n
    v=np.cross(n,u)
    a,b=np.quantile(np.abs(x@np.array([u,v]).T),.985,axis=0)
    planes[i]=dict(center=centers[i],normal=n,u=u,v=v,radii=np.array([a,b]))
    print(i,centers[i].round(1),n.round(3),round(a,2),round(b,2), 'thick',np.ptp(x@n).round(2))
base=(centers[7]+centers[8])*.5
apex=p[groups[1]][np.argmax(np.linalg.norm(p[groups[1]]-centers[7],axis=1))]
up=unit(centers[7]-apex)
normal=unit(np.cross(centers[7]-centers[8],up))
if normal[2]<0:normal=-normal
four=dict(point=base,normal=normal,up=up)
short=dict(point=apex+.56*(centers[7]-apex),normal=up,up=unit(np.cross(up,centers[7]-centers[8])))
if short['up'][2]<0:short['up']=-short['up']
def rounded(x):
    if isinstance(x,dict):return {k:rounded(v) for k,v in x.items()}
    if isinstance(x,np.ndarray):return x.round(5).tolist()
    if isinstance(x,list):return [rounded(v) for v in x]
    return x
data=rounded(dict(case='18',origin=origin,rotation=rot,centers=centers,planes=planes,sections={'four':four,'short':short},apex=apex))
(OUT/'landmarks.json').write_text(json.dumps(data,indent=2))
print('views',four,short,apex)
def skin():
    # The third face vertex order depends on tetrahedral orientation.
    mat=p[c[:,1:]]-p[c[:,0,None]]
    neg=np.linalg.det(mat)<0
    tet=c.copy()
    tet[neg]=tet[neg][:,[0,2,1,3]]
    f=tet[:,[[1,2,3],[0,3,2],[0,1,3],[0,2,1]]].reshape(-1,3)
    tags=np.repeat(l,4)
    a,b,d=np.sort(f,axis=1).T
    key=(a.astype(np.int64)*len(p)+b)*len(p)+d
    o=key.argsort()
    same=np.flatnonzero(np.diff(key[o])==0)
    inside=np.zeros(len(o),bool)
    inside[o[same]]=True
    inside[o[same+1]]=True
    interfaces=same[tags[o[same]]!=tags[o[same+1]]]
    e1=o[interfaces];e2=o[interfaces+1]
    return f[~inside],tags[~inside],f[e1],tags[e1],tags[e2]
if not (RAW/'skin.npz').exists():
    np.savez(RAW/'skin.npz',*skin())
f,t,iface,t1,t2=np.load(RAW/'skin.npz').values()
print('faces ext',np.bincount(t),'interfaces',len(iface))
for i in [1,2,3,4,5,6,7,8,9,10]:
    print(i,'contact',np.bincount(np.r_[t1[t2==i],t2[t1==i]]))
import subprocess
def section(label,plane):
    d=(p-plane['point'])@plane['normal']
    m=(d[c].min(axis=1)<0)&(d[c].max(axis=1)>0)&(l==label)
    sub=c[m]
    if not len(sub):return None
    e=np.array([[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]])
    pairs=sub[:,e]
    mask=np.prod(d[pairs],axis=-1)<0
    count=mask.sum(1)
    ids=np.repeat(np.arange(len(sub)),count)
    a,b=pairs[mask].T
    pt=p[a]+(d[a]/(d[a]-d[b]))[:,None]*(p[b]-p[a])
    q=pt-np.add.reduceat(pt,np.r_[0,np.cumsum(count)[:-1]])[ids]/count[ids,None]
    order=np.lexsort((np.arctan2(q@plane['up'],q@np.cross(plane['up'],plane['normal'])),ids))
    coords,idx=np.unique(pt[order].round(5),axis=0,return_inverse=True)
    starts=np.r_[0,np.cumsum(count)[:-1]]
    triangles=np.vstack([starts[:,None]+[0,1,2],starts[count==4,None]+[0,2,3]])
    return coords,idx.flatten()[triangles]
def part(i,v,f):
    v=v.round(2)
    f=f.reshape(-1,3)
    keep=np.linalg.norm(np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]),axis=1)>1e-8
    return {'id':i,'p':v.ravel().tolist(),'f':f[keep].ravel().tolist()}
def compact(i,j):
    ids,inv=np.unique(j,return_inverse=True)
    return part(i,p[ids],inv)
# Exterior faces are unique. Expose wall rims on the boundary of hidden valve plugs.
plug=lambda x:(x>=7)&(x<=17)
rim=plug(t1)^plug(t2)
wallface=iface[rim].copy()
wallface[plug(t1[rim])]=wallface[plug(t1[rim])][:,::-1]
sf=np.vstack([f,wallface]);st=np.r_[t,np.where(plug(t1[rim]),t2[rim],t1[rim])]
lock=np.zeros(len(p),dtype=np.uint8)
locked=iface[(t1==1)&(t2==2)|(t2==1)&(t1==2)|(t1==3)&(t2==4)|(t2==3)&(t1==4)|rim]
lock[locked]=1
# One ring of untouched triangles around the valve rims and septal junctions.
lock[sf[np.any(lock[sf],axis=1)]]=1
p.astype('f').tofile(RAW/'vertices')
lock.tofile(RAW/'lock')
for i in range(1,7):sf[st==i].astype(np.uint32).tofile(RAW/f'faces{i}')
subprocess.run(['node',str(Path(__file__).with_name('reduce.mjs')),str(RAW)],check=True)
parts=[]
for i in groups:
    j=np.fromfile(RAW/f'reduced{i}',dtype=np.uint32).reshape(-1,3) if i<=6 else sf[st==i]
    parts.append(compact(i,j))
for k,plane in enumerate([four,short],1):
    for i in range(1,7):
        result=section(i,plane)
        if result is not None:parts.append(part(k*100+i,*result))
data['parts']=parts
(OUT/'ct.json').write_text(json.dumps(data,separators=(',',':')))
print('total',sum(len(g['f'])//3 for g in parts))
