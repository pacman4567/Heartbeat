"""Illustrative epicardial trajectories projected onto the anterior CT envelope."""
from pathlib import Path
import numpy as np,json,trimesh
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
root=Path(__file__).resolve().parents[1]
ct=json.loads((root/'models/ct.json').read_text())
P=np.vstack([np.asarray(g['p']).reshape(-1,3) for g in ct['parts'][:4]])
tree=cKDTree(P[:,:2])
cover=json.loads((root/'models/backing.json').read_text())
mesh=trimesh.Trimesh(np.asarray(cover['p']).reshape(-1,3),np.asarray(cover['f']).reshape(-1,3),process=False)
def attach(v,r,tip):
    # Smooth along the trajectory, then project back onto the myocardial envelope.
    for width in [1.65,1.3,1,.75]:
        v=gaussian_filter1d(v,width,axis=0,mode='nearest')
        near,_,faces=mesh.nearest.on_surface(v)
        normal=mesh.face_normals[faces]
        normal=gaussian_filter1d(normal,1.5,axis=0)
        normal/=np.linalg.norm(normal,axis=1)[:,None]
        v=near+normal*(np.linspace(r,tip,len(v))*.38)[:,None]
    return v
paths=[]
def vessel(key,coords,r,tip=.15,parent=None):
    a=np.asarray(coords,float)
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(a,axis=0),axis=1))]
    xy=CubicSpline(s,a,bc_type='natural')(np.linspace(0,s[-1],max(14,int(s[-1]*1.3))))
    d,i=tree.query(xy,k=40)
    z=(P[i,2]-d*1.12).max(1)
    z=gaussian_filter1d(z,1.8)+1.85
    v=attach(np.c_[xy,z],r,tip)
    if parent is not None:
        p=parent[np.linalg.norm(parent[:,:2]-v[0,:2],axis=1).argmin()]
        v+=(p-v[0])*np.exp(-np.arange(len(v))[:,None]*.32)
    paths.append(dict(id=key,points=v.round(4).tolist(),r=r,tip=tip))
    return v
lad=vessel('lad',[(19,27),(25,23),(33,14),(38,6),(41,0),(44,-9),(46,-21),(48,-30),(46,-36)],1.27,.39)
for p in [[(25,23),(31,23),(36,20),(41,17)],[(33,14),(40,13),(45,9),(48,6)],[(38,6),(47,4),(51,-1),(54,-7),(58,-10)],[(44,-9),(48,-11),(53,-18),(58,-21)],[(46,-21),(50,-26),(51,-32)],[(25,23),(21,19),(15,17),(12,12)],[(33,14),(26,10),(24,3),(18,0)],[(41,0),(36,-7),(30,-10),(26,-17)],[(46,-21),(38,-24),(35,-30)]]:
    vessel('lad',p,.58,.105,lad)
rca=vessel('rca',[(-28,21),(-29,19),(-32,13),(-36,4),(-38,-6),(-37,-17),(-33,-24)],1.24,.49)
for p in [[(-27,19),(-34,23),(-44,24),(-48,26)],[(-32,13),(-41,15),(-47,12),(-53,13)],[(-36,4),(-42,2),(-48,-4),(-53,-6)],[(-38,-6),(-45,-8),(-48,-15)],[(-32,13),(-30,9),(-28,6),(-25,3)],[(-36,4),(-30,1),(-23,0),(-19,-5)]]:
    vessel('rca',p,.58,.115,rca)
m=vessel('rca',[(-37,-17),(-29,-22),(-19,-24),(-7,-28),(1,-32),(15,-34)],.97,.2,rca)
for p in [[(-29,-22),(-23,-17),(-17,-14),(-10,-13)],[(-19,-24),(-15,-29),(-10,-34)],[(-7,-28),(-2,-24),(8,-21),(12,-16)],[(1,-32),(8,-36),(14,-37)]]:
    vessel('rca',p,.46,.12,m)
(root/'models/coronary.json').write_text(json.dumps(paths,separators=(',',':')))
