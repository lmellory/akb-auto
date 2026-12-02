'use strict';
(()=>{
let installEvent=null,opener=null;
const installed=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const setInstalled=()=>document.documentElement.classList.toggle('is-installed',installed());
setInstalled();
window.addEventListener('appinstalled',()=>{installEvent=null;document.documentElement.classList.add('is-installed')});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event});
document.addEventListener('click',async event=>{
 const button=event.target.closest('[data-action="install-app"]');if(!button)return;
 if(installEvent){const prompt=installEvent;installEvent=null;await prompt.prompt();return}
 const dialog=document.getElementById('info-dialog'),title=document.getElementById('dialog-title'),content=document.getElementById('dialog-content');
 opener=button;title.textContent='AKB на главном экране';
 const secure=location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname);
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 content.replaceChildren();
 const text=document.createElement('p');
 text.textContent=!secure?'Для установки откройте сайт по HTTPS. Из файла на диске приложение установить нельзя. Папка public содержит готовую версию для статического хостинга.':ios?'В Safari нажмите «Поделиться», затем «На экран “Домой”». Оставьте включённым «Открывать как веб-приложение», если этот переключатель есть, и нажмите «Добавить».':'Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный экран». В поддерживаемом браузере может появиться отдельная кнопка установки.';
 const note=document.createElement('p');note.textContent='Значок появится на домашнем экране. После первой полной загрузки сохранённый каталог доступен без интернета. Модификации автомобилей сохраняются после просмотра. Для уточнения цены и наличия нужна связь с магазином.';
 content.append(text,note);dialog.showModal();
});
document.getElementById('info-dialog').addEventListener('close',()=>{opener?.focus();opener=null});
const connection=()=>{const el=document.getElementById('network-status');if(el)el.hidden=navigator.onLine};
window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();
if('serviceWorker' in navigator&&(location.protocol==='https:'||['localhost','127.0.0.1'].includes(location.hostname))){
 navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(registration=>{registration.update().catch(()=>{});return navigator.serviceWorker.ready}).then(()=>{document.documentElement.dataset.offlineReady='true';const label=document.getElementById('offline-ready');if(label)label.textContent='Офлайн-каталог сохранён на устройстве.'}).catch(()=>{const label=document.getElementById('offline-ready');if(label)label.textContent='Офлайн-режим недоступен в этом браузере. Каталог продолжает работать онлайн.'});
}
})();
