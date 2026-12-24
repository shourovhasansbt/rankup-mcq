const crypto=require('crypto');
function normalizePhone(v){let d=String(v||'').replace(/\D/g,''); if(d.startsWith('880'))d='0'+d.slice(3); return d;}
function hashPassword(pw){const salt=crypto.randomBytes(16).toString('hex'); const h=crypto.scryptSync(pw,salt,64).toString('hex'); return `scrypt$${salt}$${h}`;}
function verifyPassword(pw,stored){try{const[a,salt,h]=String(stored).split('$'); if(a!=='scrypt')return false; const x=crypto.scryptSync(pw,salt,64); const y=Buffer.from(h,'hex'); return x.length===y.length&&crypto.timingSafeEqual(x,y);}catch{return false;}}
module.exports={normalizePhone,hashPassword,verifyPassword};
