"""Rebuild closed teaching surfaces from the labelled CT tetrahedra."""
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
import json
base=Path(__file__).resolve().parents[1]
raw=base/'raw'
ct=json.loads((base/'models/ct.json').read_text())
origin=np.array([-80.031,-68.083,-68.039])
step=.55
shape=tuple(np.ceil(([83,125,72]-origin)/step).astype(int))
def raster(v,faces):
    # Count intersections of parallel rays with the closed boundary.
    grid=np.zeros(shape,np.uint8)
    for k in range(0,len(faces),12000):
        a,b,c=((v[faces[k:k+12000]]-origin)/step).transpose(1,0,2)
        lo=np.ceil(np.minimum(np.minimum(a,b),c)[:,1:]).astype(int)
        hi=np.floor(np.maximum(np.maximum(a,b),c)[:,1:]).astype(int)
        sy,sz=(hi-lo+1).T
        n=sy*sz
        idx=np.repeat(np.arange(len(n)),n)
        offset=np.arange(len(idx))-(np.cumsum(n)-n)[idx]
        y=lo[idx,0]+offset//sz[idx]
        z=lo[idx,1]+offset%sz[idx]
        u,w=(b-a)[idx],(c-a)[idx]
        x0,y0,z0=a[idx].T
        det=u[:,1]*w[:,2]-u[:,2]*w[:,1]
        with np.errstate(divide='ignore',invalid='ignore'):
            p=((y-y0)*w[:,2]-(z-z0)*w[:,1])/det
            q=((z-z0)*u[:,1]-(y-y0)*u[:,2])/det
        good=(p>=0)&(q>=0)&(p+q<=1)
        x=np.ceil(x0[good]+p[good]*u[good,0]+q[good]*w[good,0]).astype(int)
        np.bitwise_xor.at(grid,(x,y[good],z[good]),1)
    np.bitwise_xor.accumulate(grid,axis=0,out=grid)
    print('open rays',grid[-1].sum(),flush=True)
    return grid
def prepare():
    p,_,_=np.load(raw/'case.npz').values()
    p=(p-ct['origin'])@np.array(ct['rotation']).T
    f,t,iface,t1,t2=np.load(raw/'skin.npz').values()
    keep=lambda k:(k!=5)&(k!=6)
    faces=np.vstack([f[keep(t)],iface[keep(t1)^keep(t2)]])
    print('bounds',p.min(0),p.max(0),flush=True)
    a=raster(p,faces)
    labels,n=ndi.label(a==0)
    stats=np.bincount(labels.ravel())
    ids=stats.argsort()[::-1][:12]
    print('components',n,[(i,stats[i],(np.array(ndi.center_of_mass(a==0,labels,i))*step+origin).round(1)) for i in ids[:8] if i])
    np.save(raw/'filled.npy',labels.astype('uint16'))
    pts=p[f[t<=4]].mean(1)
    np.savez(raw/'tags.npz',p=pts,k=t[t<=4])
if __name__=='__main__':prepare()
