// Historic shared links point to the equivalent new screen.
const map=new Map([['#resolver','resolucion/'],['#linea','recorrido/#linea'],['#radar','recorrido/#radar'],['#kb','procedimientos/']]);
const hash=location.hash;
const target=map.get(hash)??(/^#[A-Z][A-Z_0-9]{2,30}$/.test(hash)?'procedimientos/'+hash:null);
if(target)location.replace(new URL(target,location.href));
