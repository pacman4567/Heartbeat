import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from fast_simplification import simplify

# The distal courses are schematic. Positions and radii at the two proximal ends
# are fitted to the superior truncation in this case.
curves={
'ao':[[-9.17,17.3,-4.28,11.9],[-18,28,-1.7,13.3],[-24.65,45.2,1.1,14.4],[-25.7,55,1.6,14.0],[-26,69,.6,13.2],[-23,83,-4,12.9],[-14,93,-12,12.5],[-3,96,-22,12.0],[8,92,-34,11.8],[13,80,-43,11.4],[14,63,-48,11],[14,46,-49,10.6]],
'pt':[[2,36.29,17.7,11.8],[2.15,45.4,16.75,12.9],[3.25,52,15.2,12.5],[5.3,58,9.3,11.7],[6.1,62,1.6,11.0],[6,64,-6,10.5],[5,65,-12,10]],
'rpa':[[5,65,-12,9.1],[-3,64.5,-17,9.1],[-14,63,-22,8.9],[-27,61,-24.4,8.5],[-40,59.7,-25,8.1],[-54,58,-27,7.8],[-64,57,-30,7.45]],
'lpa':[[5,65,-12,9.0],[14,65.6,-12.1,9.05],[24,65,-13.3,8.7],[35,63.4,-16,8.3],[46,62,-18,7.9],[56,60,-21,7.6]]
}
def spline(k,h):
    a=np.array(curves[k],float)
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(a[:,:3],axis=0),axis=1))]
    return CubicSpline(s,a,bc_type='natural')(np.linspace(0,s[-1],int(np.ceil(s[-1]/h))+1))
def field(k,pts):
    path=spline(k,.28)
    d,id=cKDTree(path[:,:3]).query(pts)
    return d-path[id,3]
def smooth_join(a,b,epsilon=4.5):
    return np.minimum(a,b)-.25/epsilon*np.maximum(0,epsilon-np.abs(a-b))**2
def region(ao):
    keys=['ao'] if ao else ['pt','rpa','lpa']
    dim=[(-44,32),(12,132),(-65,23)] if ao else [(-78,72),(30,82),(-45,34)]
    step=.77
    xyz=np.mgrid[tuple(slice(a,b,step) for a,b in dim)]
    points=xyz.reshape(3,-1).T
    signed=field(keys[0],points)
    for k in keys[1:]:
        signed=smooth_join(signed,field(k,points))
    if ao:
        for a,b,r in [([-18,89,-8],[-31,123,-1],5.3),([-7,95,-18],[-8,129,-15],3.9),([4,94,-29],[19,121,-32],4.7)]:
            axis=np.subtract(b,a)
            t=np.clip(((points-a)@axis)/(axis@axis),0,1.6)
            distance=np.linalg.norm(points-a-t[:,None]*axis,axis=1)-r
            signed=smooth_join(signed,distance,2.4)
    # A single implicit lumen crosses the bifurcation. Annular end faces close
    # the wall thickness without placing a disk across the lumen.
    inner=signed+(1.75 if ao else 1.53)
    if ao:
        end=np.maximum.reduce([17.3-points[:,1],np.where(points[:,2]<-30,46-points[:,1],-100),points[:,1]-120])
    else:
        end=np.maximum.reduce([36.29-points[:,1],points[:,0]-56,-64-points[:,0]])
    volume=np.maximum.reduce([signed,-inner,end])
    v,f,_,_=marching_cubes(volume.reshape(xyz.shape[1:]),0,spacing=(step,)*3,allow_degenerate=False,gradient_direction='ascent')
    v=v+np.array(dim)[:,0]
    v,f=simplify(v,f,target_count=24500 if ao else 16000,agg=5)
    v=v.round(4)
    if ao:return {25:(v,f)}
    dist=np.array([field(k,v[f].mean(axis=1)) for k in keys])
    ids=dist.argmin(0)
    return {i+26:(v,f[ids==i]) for i in range(3)}
def append(data):
    mesh={**region(True),**region(False)}
    data['paths']={}
    for i,k in enumerate(curves,25):
        line=spline(k,2.4)
        data['paths'][k]=line[:,:3].round(2).tolist()
        data['centers'][i]=line[len(line)//2,:3].round(2).tolist()
        v,f=mesh[i]
        take,j=np.unique(f,return_inverse=True)
        data['parts'].append({'id':i,'p':v[take].ravel().tolist(),'f':j.ravel().tolist()})
    return data
