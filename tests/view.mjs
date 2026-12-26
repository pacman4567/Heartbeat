import {chromium} from 'playwright'
export async function inspect(file='index.html',width=1400,height=900){
 let browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 let p=await browser.newPage({viewport:{width,height},offline:true})
 p.on('pageerror',e=>console.log(e.message,e.stack));p.on('console',m=>{if(m.type()!=='warning')console.log(m.text().slice(0,800))})
 await p.goto(new URL(file,import.meta.url).href)
 await p.evaluate(()=>document.fonts.ready)
 return {p,browser}
}
if(import.meta.main){let {p,browser}=await inspect(process.argv[2],+process.argv[3]||1400,+process.argv[4]||900);await p.screenshot({path:'test.png',fullPage:true});await browser.close()}
