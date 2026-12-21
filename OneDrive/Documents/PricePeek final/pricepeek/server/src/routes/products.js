
import { Router } from 'express';
import { products, enrich } from '../data/products.js';
const router=Router();
router.get('/', (req,res)=>{
  const q=(req.query.q||'').toLowerCase(); const category=req.query.category||'All'; const sort=req.query.sort||'lowest';
  let result=products.map(enrich).filter(p=>(category==='All'||p.category===category) && (!q || `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(q)));
  if(sort==='lowest') result.sort((a,b)=>a.lowestTotalPrice-b.lowestTotalPrice);
  if(sort==='deal') result.sort((a,b)=>b.dealScore-a.dealScore);
  if(sort==='name') result.sort((a,b)=>a.name.localeCompare(b.name));
  res.json({count:result.length, products:result, dataNote:'Demo prices for development. Connect affiliate/product APIs for live prices.'});
});
router.get('/:id',(req,res)=>{ const p=products.find(x=>x.id===req.params.id); if(!p) return res.status(404).json({error:'Product not found'}); res.json(enrich(p)); });
export default router;
