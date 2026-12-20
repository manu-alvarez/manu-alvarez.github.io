const button=document.getElementById('motion-toggle');
const key='suite-soporte-motion-paused';
let paused=false;
try { paused=sessionStorage.getItem(key)==='yes'; } catch {}
function render(){
  document.body.classList.toggle('motion-paused',paused);
  button.setAttribute('aria-pressed',String(paused));
  button.querySelector('span').textContent=paused?'· No':'· Sí';
}
button.hidden=false;
render();
button.addEventListener('click',()=>{
  paused=!paused;
  try { sessionStorage.setItem(key,paused?'yes':'no'); } catch {}
  render();
});
