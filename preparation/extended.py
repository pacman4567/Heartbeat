from pathlib import Path
import numpy as np,json
from vessels import append
from scipy.interpolate import CubicSpline
root=Path(__file__).resolve().parents[1]
ct=json.loads((root/'models/ct.json').read_text())
data=append(dict(centers={},parts=[]))
for part in data['parts']:
    p=np.asarray(part['p']).reshape(-1,3)
    f=np.asarray(part['f']).reshape(-1,3)
    a,b,c=p[f].transpose(1,0,2)
    part['f']=f[np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-8].ravel().tolist()
# Venous centerlines interpolate the registered inlet and illustrative distal controls.
ends={
12:[[0,46,-34],[25,44,-30],[50,44,-23]],
13:[[4,27,-44],[28,25,-36],[52,26,-32]],
14:[[-54,21,-40],[-63,20,-42],[-71,19,-42]],
15:[[-56,37,-31],[-63,38,-32],[-71,39,-32]],
16:[[-46,44,-6],[-48,62,-4],[-49,81,-3]],
17:[[-43,-34,-23],[-44,-48,-24],[-42,-61,-23]]}
for i,controls in ends.items():
    m=ct['planes'][str(i)]
    start=np.array(m['center'])
    n=np.array(m['normal'])
    ps=np.array([start,start+3*n,*controls])
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ps,axis=0),axis=1))]
    spline=CubicSpline(s,ps,bc_type='natural')
    u=np.array(m['u'])
    curve=spline(np.linspace(0,s[-1],33))
    dirs=np.gradient(curve,axis=0)
    rings=[]
    for j,d in enumerate(dirs):
        d=d/np.linalg.norm(d)
        u=u-d*d.dot(u)
        u/=np.linalg.norm(u)
        v=np.cross(d,u)
        q=np.linspace(0,2*np.pi,32,endpoint=False)[:,None]
        radii=np.array(m['radii'])
        r=radii+(radii.mean()-radii)*min(1,j/11)
        rings.append([curve[j]+(r[0]-thick)*np.cos(q)*u+(r[1]-thick)*np.sin(q)*v for thick in [0,1.05]])
    p=np.array(rings).reshape(-1,3)
    f=[]
    for a,b,rev in [(j*64,j*64+64,False) for j in range(32)]+[(j*64+32,j*64+96,True) for j in range(32)]+[(2048,2080,False),(0,32,True)]:
        for j in range(32):
            k=(j+1)%32
            seg=[[a+j,a+k,b+j],[b+j,a+k,b+k]]
            f.extend([t[::-1] if rev else t for t in seg])
    data['parts'].append(dict(id=i+18,p=p.round(3).ravel().tolist(),f=np.ravel(f).tolist()))
    data['paths'][i+18]=curve.round(3).tolist()
    data['centers'][i+18]=curve[23].round(3).tolist()
(root/'models/vessels.json').write_text(json.dumps(data,separators=(',',':')))
