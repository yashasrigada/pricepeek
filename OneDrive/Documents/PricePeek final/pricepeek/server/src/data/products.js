
// Demo catalogue: clearly labelled sample data until affiliate/product APIs are connected.
// Each product has offers from multiple platforms. Total price = price + delivery.
const platforms = ['Amazon.in', 'Flipkart', 'Myntra', 'Croma', 'Reliance Digital'];
function offers(base, delivery=[0,49,0], stocks=[true,true,false]) {
  return [0,1,2].map(i => ({
    platform: platforms[(base + i) % platforms.length],
    price: base * 100 + i * 170 - (i===1 ? 320 : 0),
    delivery: delivery[i],
    inStock: stocks[i],
    rating: [4.5,4.3,4.6][i],
    deliveryDays: [2,4,3][i],
    lastChecked: new Date().toISOString(),
    url: '#'
  }));
}
function history(base){ return Array.from({length:12},(_,i)=>({date:new Date(Date.now()-(11-i)*7*864e5).toISOString().slice(0,10), price: Math.round(base*100*(1.12 - i*0.012 + ((i%3)-1)*0.02))})); }
const raw = [
 ['Nike Revolution Running Shoes','Nike','Shoes',3495,{size:'UK 9',colour:'Black'}],
 ['Adidas Ultraboost Light','Adidas','Shoes',12999,{size:'UK 8',colour:'White'}],
 ['Puma RS-X Sneakers','Puma','Shoes',6999,{size:'UK 9',colour:'Blue'}],
 ['Samsung Galaxy S24','Samsung','Phones',62999,{storage:'256 GB',ram:'8 GB'}],
 ['Apple iPhone 15','Apple','Phones',65900,{storage:'128 GB',colour:'Blue'}],
 ['OnePlus 12R','OnePlus','Phones',39999,{storage:'256 GB',ram:'16 GB'}],
 ['Sony WH-1000XM5 Headphones','Sony','Headphones',26990,{type:'Over-ear',battery:'30 hours'}],
 ['boAt Airdopes 141','boAt','Headphones',1299,{type:'Earbuds',battery:'42 hours'}],
 ['JBL Flip 6 Speaker','JBL','Electronics',9999,{type:'Bluetooth speaker',waterproof:'IP67'}],
 ['Atomic Habits','James Clear','Books',499,{format:'Paperback',language:'English'}],
 ['The Psychology of Money','Morgan Housel','Books',399,{format:'Paperback',language:'English'}],
 ['Levi\'s 511 Slim Jeans','Levi\'s','Fashion',2799,{size:'32',colour:'Dark Blue'}],
 ['Fastrack Analog Watch','Fastrack','Fashion',2495,{strap:'Leather',colour:'Brown'}],
 ['HP Pavilion 15 Laptop','HP','Electronics',58990,{ram:'16 GB',storage:'512 GB SSD'}],
 ['Mi 43-inch 4K TV','Xiaomi','Electronics',24999,{screen:'43 inch',resolution:'4K'}],
 ['Prestige Air Fryer','Prestige','Electronics',6495,{capacity:'4.5 L',power:'1500 W'}],
];
export const products = raw.map((p,i)=>{
  const base=Math.round(p[3]/100);
  const offs=offers(base+i, i%3===0?[0,49,79]:[49,0,0], i%4===0?[true,true,true]:[true,true,false]);
  // scale offer prices around the listed base price
  offs.forEach((o,j)=>{ o.price = Math.max(199, p[3] + [0,-320,170][j]); o.totalPrice=o.price+o.delivery; });
  return { id:`p${i+1}`, name:p[0], brand:p[1], category:p[2], attributes:p[4], imageEmoji:['👟','👟','👟','📱','📱','📱','🎧','🎧','🔊','📚','📚','👖','⌚','💻','📺','🍟'][i], image:'/images/products/'+['nike-revolution.jpg','adidas-ultraboost.jpg','puma-rsx.png','samsung-s24.jpg','iphone-15.jpg','oneplus-12r.png','sony-xm5.png','boat-airdopes.png','jbl-flip.png','atomic-habits.jpg','psychology-money.jpg','levis-jeans.jpg','fastrack-watch.jpg','hp-pavilion.jpg','mi-tv.webp','prestige-airfryer.png'][i], offers:offs, priceHistory:history(base) };
});
export function enrich(product){
  const available=product.offers.filter(o=>o.inStock);
  const sorted=[...product.offers].sort((a,b)=>(a.totalPrice)-(b.totalPrice));
  const best=available.sort((a,b)=>a.totalPrice-b.totalPrice)[0] || sorted[0];
  const avgHistory=product.priceHistory.reduce((s,h)=>s+h.price,0)/product.priceHistory.length;
  const discountVsAvg=Math.round((1-best.totalPrice/avgHistory)*100);
  const dealScore=Math.max(35,Math.min(98, 70 + discountVsAvg + (best.delivery===0?8:0) + Math.round((best.rating-4)*10)));
  return {...product, offers:sorted, bestOffer:best, lowestTotalPrice:best.totalPrice, discountVsAvg, dealScore,
    buyHint: discountVsAvg>=8 ? 'Lowest range in recent weeks — good time to buy' : discountVsAvg<=-5 ? 'Price is higher than usual — consider waiting' : 'Fair price — buy if you need it now'};
}
