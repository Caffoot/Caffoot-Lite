(function(){const media=window.matchMedia('(max-width:700px)');
const panels=document.querySelectorAll('.doc-navigation details');function adapt(){panels.forEach(p=>{p.open=!media.matches})}
adapt();media.addEventListener('change',adapt);})();
