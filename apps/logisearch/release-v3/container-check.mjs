// ISO 6346 digit check, based on BIC's published check-digit method.
// Valid checksum does not establish owner registration, existence or live status.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const values={};
// Explicit standard table: skip multiples of 11.
let value=10;
for(const letter of alphabet){while(value%11===0)value++;values[letter]=value++}
export function checkContainerCode(raw){
 const code=String(raw??'').trim().toUpperCase().replace(/[\s-]/g,'');
 if(!/^[A-Z]{3}[UJZ]\d{7}$/.test(code))return {code,format:false,valid:false,expected:null};
 const sum=[...code.slice(0,10)].reduce((acc,c,i)=>acc+(Object.hasOwn(values,c)?values[c]:Number(c))*2**i,0);
 const expected=(sum%11)%10;return {code,format:true,valid:expected===Number(code.at(-1)),expected};
}
