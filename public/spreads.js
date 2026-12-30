export function makeSpreads(count,cover=true){if(!Number.isInteger(count)||count<1)return [];const s=[];let n=1;if(cover){s.push([null,n++]);}while(n<=count){const a=n++;s.push([a,n<=count?n++:null]);}return s}
export function spreadIndex(spreads,page){return Math.max(0,spreads.findIndex(s=>s.includes(page)))}
