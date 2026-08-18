const DATA_URL="https://raw.githubusercontent.com/leonism/sample-superstore/master/data/superstore.csv";
let raw=[], customerData=[], charts={};
const money=x=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(x||0);
const num=x=>Number(x)||0;
function quantileScores(values, reverse=false){
 const sorted=[...values].sort((a,b)=>a-b), n=sorted.length;
 return values.map(v=>{
   let rank=sorted.findIndex(x=>x>=v)+1;
   if(reverse) rank=n-sorted.lastIndexOf(v);
   const q=Math.min(5,Math.max(1,Math.ceil(rank/n*5)));
   return reverse?q:6-q;
 });
}
function segment(r,f,m){
 if(r>=4&&f>=4&&m>=4)return"Champions";
 if(r>=3&&f>=4)return"Loyal";
 if(r>=4&&f>=2)return"Potential Loyalists";
 if(r>=4&&f<=2)return"Recent Customers";
 if(r<=2&&f>=3)return"At Risk";
 return"Need Attention";
}
function calculate(rows){
 const valid=rows.filter(r=>r["Customer ID"] && r["Order Date"] && num(r.Sales)>0).map(r=>({...r,_date:new Date(r["Order Date"]),Sales:num(r.Sales)}));
 const maxDate=new Date(Math.max(...valid.map(r=>r._date.getTime())));
 maxDate.setDate(maxDate.getDate()+1);
 const map=new Map();
 valid.forEach(r=>{
   const id=r["Customer ID"];
   if(!map.has(id))map.set(id,{id,name:r["Customer Name"],segment:r.Segment,orders:new Set(),sales:0,last:r._date});
   const c=map.get(id); c.orders.add(r["Order ID"]); c.sales+=r.Sales; if(r._date>c.last)c.last=r._date;
 });
 const arr=[...map.values()].map(c=>({...c,frequency:c.orders.size,recency:Math.round((maxDate-c.last)/86400000)}));
 const rs=quantileScores(arr.map(x=>x.recency),true), fs=quantileScores(arr.map(x=>x.frequency)), ms=quantileScores(arr.map(x=>x.sales));
 return arr.map((x,i)=>({...x,rScore:rs[i],fScore:fs[i],mScore:ms[i],rfm:`${rs[i]}${fs[i]}${ms[i]}`,segment:segment(rs[i],fs[i],ms[i])}));
}
function destroy(k){if(charts[k])charts[k].destroy()}
function draw(k,id,type,data,options={}){destroy(k);charts[k]=new Chart(document.getElementById(id),{type,data,options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:"#cbd5e1"}}},scales:type==="scatter"?{x:{ticks:{color:"#94a3b8"},grid:{color:"#1d2942"},title:{display:true,text:"Recency (days)",color:"#94a3b8"}},y:{ticks:{color:"#94a3b8"},grid:{color:"#1d2942"},title:{display:true,text:"Monetary ($)",color:"#94a3b8"}}}:undefined,...options}})}
function update(){
 const n=customerData.length, champ=customerData.filter(x=>x.segment==="Champions").length;
 document.getElementById("customersKpi").textContent=n.toLocaleString();
 document.getElementById("championsKpi").textContent=champ.toLocaleString();
 document.getElementById("monetaryKpi").textContent=money(customerData.reduce((s,x)=>s+x.sales,0)/Math.max(1,n));
 document.getElementById("recencyKpi").textContent=(customerData.reduce((s,x)=>s+x.recency,0)/Math.max(1,n)).toFixed(0);

 const counts={}; customerData.forEach(x=>counts[x.segment]=(counts[x.segment]||0)+1);
 draw("segments","segmentChart","doughnut",{labels:Object.keys(counts),datasets:[{data:Object.values(counts)}]},{plugins:{legend:{position:"bottom"}}});

 const names=[...new Set(customerData.map(x=>x.segment))];
 draw("scatter","scatterChart","scatter",{datasets:names.map(seg=>({label:seg,data:customerData.filter(x=>x.segment===seg).map(x=>({x:x.recency,y:x.sales})),pointRadius:4}))},{plugins:{tooltip:{callbacks:{label:ctx=>`${ctx.dataset.label}: ${money(ctx.raw.y)} / ${ctx.raw.x} days`}}}});

 document.getElementById("customerTable").innerHTML=customerData.slice().sort((a,b)=>b.sales-a.sales).slice(0,15).map(x=>`<tr><td>${x.name} (${x.id})</td><td><span class="segment-pill">${x.segment}</span></td><td>${x.recency}</td><td>${x.frequency}</td><td>${money(x.sales)}</td><td>${x.rfm}</td></tr>`).join("");

 const bySeg=s=>counts[s]||0;
 document.getElementById("recommendations").innerHTML=[
  `<li><b>Champions (${bySeg("Champions")}):</b> reward with loyalty benefits, early access and cross-sell offers.</li>`,
  `<li><b>Loyal (${bySeg("Loyal")}):</b> use personalized bundles and referral campaigns to increase lifetime value.</li>`,
  `<li><b>Potential Loyalists (${bySeg("Potential Loyalists")}):</b> nurture with onboarding, recommendations and second-purchase incentives.</li>`,
  `<li><b>At Risk (${bySeg("At Risk")}):</b> run win-back campaigns with personalized offers before the customer becomes inactive.</li>`,
  `<li><b>Recent Customers (${bySeg("Recent Customers")}):</b> focus on retention and repeat-purchase journeys.</li>`
 ].join("");
 document.getElementById("status").textContent=`RFM calculated for ${n.toLocaleString()} customers`;
}
async function init(){
 try{
  const result=await new Promise((resolve,reject)=>Papa.parse(DATA_URL,{download:true,header:true,dynamicTyping:false,skipEmptyLines:true,complete:resolve,error:reject}));
  raw=result.data; customerData=calculate(raw); update();
 }catch(e){document.getElementById("status").textContent="Dataset failed to load. Check internet access.";console.error(e)}
}
document.getElementById("refreshBtn").addEventListener("click",()=>{customerData=calculate(raw);update()});
init();