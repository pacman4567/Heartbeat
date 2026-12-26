import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {ct,keys,pulmonaryNormals,geometry,soften,palette,epicardial} from './src/geometry.js'
import terms from './translations/anatomy.json' with {type:'json'}

globalThis.FileReader=class {
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.()}
}
const scene=new T.Scene()
scene.name='Heartbeat'
scene.userData={author:'Pac-Man',source:'Rodero et al. (2021), https://doi.org/10.5281/zenodo.4590294',case:18,sourceLicense:'CC BY 4.0',description:'Reoriented and simplified CT surfaces with illustrative vessels. Static exterior in metres.'}
const groups=['Chambers and inlets','Arteries','Veins','Coronary branches'].map(name=>{
 const group=new T.Group()
 group.name=name
 scene.add(group)
 return group
})
function add(g,k,part,basis,color){
 const o=new T.Mesh(g.scale(.001,.001,.001),new T.MeshStandardMaterial({color,roughness:.83,side:T.DoubleSide}))
 o.name=terms[k].en+' · '+part
 o.userData={structure:k,part,basis}
 groups[typeof part==='string'?3:part<25?0:part<30?1:2].add(o)
}
const align=pulmonaryNormals()
for(const p of ct.parts){
 const i=p.id,k=keys[i]
 if(i>4&&i<18||i>=100)continue
 add(align(p,soften(geometry(p))),k,i,i<25?'CT surface':'Illustrative vessel',palette[k]??0xb9595a)
}
for(const [i,{g,id}] of epicardial().entries())add(g,id,'C'+(i+1),'Illustrative coronary course',0xf88a65)
const data=await new GLTFExporter().parseAsync(scene,{binary:true})
const loaded=await new GLTFLoader().parseAsync(data,'')
assert.equal(loaded.scene.children.length,scene.children.length)
const all=loaded.scene.children.flatMap(group=>group.children)
assert.equal(all.length,groups.reduce((n,g)=>n+g.children.length,0))
for(const obj of all){
 assert(obj.isMesh&&obj.geometry.index.count>0)
 for(const attr of ['position','normal'])assert(obj.geometry.attributes[attr].array.every(Number.isFinite))
}
await mkdir('outputs',{recursive:true})
await writeFile('outputs/Heartbeat.glb',Buffer.from(data))
console.log('Verified GLB round trip',all.length,'meshes,',data.byteLength,'bytes')
